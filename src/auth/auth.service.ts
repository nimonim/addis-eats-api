import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  LoginRateLimitExceededError,
} from '../common/errors/domain.errors';
import { maskEmail } from '../mail/mail.types';
import {
  AuthenticatedUser,
  toAuthenticatedUser,
  User,
} from '../users/user.types';
import {
  hashPassword,
  USER_REPOSITORY,
  UserRepository,
  verifyPassword,
} from '../users/users.repository';
import { signJwt } from './auth.types';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginRateLimiterService } from './login-rate-limiter.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectPinoLogger(AuthService.name)
    private readonly logger: PinoLogger,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    private readonly rateLimiter: LoginRateLimiterService,
    private readonly configService: ConfigService,
  ) {}

  register(dto: RegisterDto): AuthenticatedUser {
    const existing = this.userRepository.byEmail(dto.email);
    if (existing) {
      throw new EmailAlreadyRegisteredError();
    }

    const users = this.userRepository.all();
    const nextId =
      users.length === 0 ? 1 : Math.max(...users.map((user) => user.id)) + 1;

    const user: User = {
      id: nextId,
      name: dto.name,
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone,
      role: 'customer',
      passwordHash: hashPassword(dto.password),
      refreshTokenHash: null,
    };

    const saved = this.userRepository.save(user);
    this.logger.info(
      { userId: saved.id, email: maskEmail(saved.email), role: saved.role },
      'Registered customer account',
    );
    return toAuthenticatedUser(saved);
  }

  async login(
    dto: LoginDto,
    clientIp: string,
    onRateLimited: (retryAfterSeconds: number) => void,
  ): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const limitKey = `${clientIp}:${normalizedEmail}`;

    const retryAfter = this.rateLimiter.getRetryAfterSeconds(limitKey);
    if (retryAfter !== null) {
      onRateLimited(retryAfter);
      this.logger.warn(
        { email: maskEmail(normalizedEmail), retryAfter },
        'Login throttled due to excessive failures',
      );
      throw new LoginRateLimitExceededError();
    }

    const user = this.userRepository.byEmail(normalizedEmail);
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      this.rateLimiter.recordFailure(limitKey);
      this.logger.warn(
        { email: maskEmail(normalizedEmail) },
        'Invalid login credentials',
      );
      throw new InvalidCredentialsError();
    }

    this.rateLimiter.clear(limitKey);
    const authUser = toAuthenticatedUser(user);

    const jwtSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const accessTtl = this.configService.get<number>(
      'JWT_ACCESS_TTL_SECONDS',
      3600,
    );
    const refreshTtl = this.configService.get<number>(
      'JWT_REFRESH_TTL_SECONDS',
      604800,
    );

    const accessToken = signJwt(
      {
        sub: authUser.id,
        email: authUser.email,
        name: authUser.name,
        phone: authUser.phone,
        role: authUser.role,
        ...(authUser.restaurantId !== undefined
          ? { restaurantId: authUser.restaurantId }
          : {}),
        type: 'access',
      },
      accessTtl,
      jwtSecret,
    );

    const refreshToken = signJwt(
      {
        sub: authUser.id,
        email: authUser.email,
        name: authUser.name,
        phone: authUser.phone,
        role: authUser.role,
        ...(authUser.restaurantId !== undefined
          ? { restaurantId: authUser.restaurantId }
          : {}),
        type: 'refresh',
      },
      refreshTtl,
      jwtSecret,
    );

    const refreshHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');
    await this.userRepository.setRefreshHash(user.id, refreshHash);

    this.logger.info(
      { userId: authUser.id, role: authUser.role },
      'User authenticated',
    );

    return {
      accessToken,
      refreshToken,
      user: authUser,
    };
  }

  async logout(userId: number): Promise<void> {
    await this.userRepository.setRefreshHash(userId, null);
    this.logger.info({ userId }, 'Revoked user refresh token hash');
  }
}
