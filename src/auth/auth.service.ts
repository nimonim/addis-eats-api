import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { maskEmail } from '../mail/mail.types';
import { AuthenticatedUser, toAuthenticatedUser, User } from '../users/user.types';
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

const ACCESS_TTL_SECONDS = 3600;
const REFRESH_TTL_SECONDS = 86_400 * 7;

export interface LoginResult {
  readonly response: AuthResponseDto;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectPinoLogger(AuthService.name)
    private readonly logger: PinoLogger,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    private readonly rateLimiter: LoginRateLimiterService,
  ) {}

  register(dto: RegisterDto): AuthenticatedUser {
    const existing = this.userRepository.byEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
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
    };

    const saved = this.userRepository.save(user);
    this.logger.info(
      { userId: saved.id, email: maskEmail(saved.email), role: saved.role },
      'Registered customer account',
    );
    return toAuthenticatedUser(saved);
  }

  login(
    dto: LoginDto,
    clientIp: string,
    onRateLimited: (retryAfterSeconds: number) => void,
  ): AuthResponseDto {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const limitKey = `${clientIp}:${normalizedEmail}`;

    const retryAfter = this.rateLimiter.getRetryAfterSeconds(limitKey);
    if (retryAfter !== null) {
      onRateLimited(retryAfter);
      this.logger.warn(
        { email: maskEmail(normalizedEmail), retryAfter },
        'Login throttled due to excessive failures',
      );
      throw new HttpException(
        'Too many failed login attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = this.userRepository.byEmail(normalizedEmail);
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      this.rateLimiter.recordFailure(limitKey);
      this.logger.warn(
        { email: maskEmail(normalizedEmail) },
        'Invalid login credentials',
      );
      throw new UnauthorizedException('Invalid email or password');
    }

    this.rateLimiter.clear(limitKey);
    const authUser = toAuthenticatedUser(user);

    const accessToken = signJwt(
      {
        sub: authUser.id,
        email: authUser.email,
        name: authUser.name,
        phone: authUser.phone,
        role: authUser.role,
        type: 'access',
      },
      ACCESS_TTL_SECONDS,
    );

    const refreshToken = signJwt(
      {
        sub: authUser.id,
        email: authUser.email,
        name: authUser.name,
        phone: authUser.phone,
        role: authUser.role,
        type: 'refresh',
      },
      REFRESH_TTL_SECONDS,
    );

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
}
