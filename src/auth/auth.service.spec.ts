import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { hashPassword, InMemoryUserRepository } from '../users/users.repository';
import { AuthService } from './auth.service';
import { LoginRateLimiterService } from './login-rate-limiter.service';

function createLoggerStub(): PinoLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  } as unknown as PinoLogger;
}

describe('AuthService.logout', () => {
  it('sets refreshTokenHash on login and clears it to null on logout', async () => {
    const config = new ConfigService({
      SEED_STATE_PATH: './tmp/nonexistent-auth-spec.json',
      JWT_ACCESS_SECRET: 'addis-eats-local-dev-jwt-secret-key-2026-min32',
    });
    const repo = new InMemoryUserRepository(config);
    repo.save({
      id: 1,
      name: 'Almaz',
      email: 'almaz@example.et',
      phone: '+251911223344',
      role: 'customer',
      passwordHash: hashPassword('CustomerPass123!'),
    });

    const authService = new AuthService(
      createLoggerStub(),
      repo,
      new LoginRateLimiterService(),
      config,
    );

    await authService.login(
      { email: 'almaz@example.et', password: 'CustomerPass123!' },
      '127.0.0.1',
      () => undefined,
    );
    expect(typeof repo.byId(1)?.refreshTokenHash).toBe('string');

    await authService.logout(1);
    expect(repo.byId(1)?.refreshTokenHash).toBeNull();
  });
});
