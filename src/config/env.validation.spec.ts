import { envValidationSchema } from './env.validation';

describe('envValidationSchema', () => {
  const validEnv = {
    JWT_ACCESS_SECRET: 'a-very-secure-secret-with-at-least-32-chars',
    WEB_ORIGIN: 'http://localhost:3000',
    REDIS_URL: 'redis://localhost:6379',
  };

  it('validates a complete configuration and applies defaults', () => {
    const result = envValidationSchema.validate(validEnv);
    expect(result.error).toBeUndefined();
    expect(result.value).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      UPLOAD_DIR: './uploads',
      REQUEST_TIMEOUT_MS: 10000,
    });
  });

  it('rejects JWT_ACCESS_SECRET shorter than 32 characters', () => {
    const result = envValidationSchema.validate({
      ...validEnv,
      JWT_ACCESS_SECRET: 'too-short',
    });
    expect(result.error).toBeDefined();
  });

  it('rejects wildcard WEB_ORIGIN', () => {
    const result = envValidationSchema.validate({
      ...validEnv,
      WEB_ORIGIN: '*',
    });
    expect(result.error).toBeDefined();
  });

  it('requires REDIS_URL to be a valid redis URI', () => {
    const result = envValidationSchema.validate({
      ...validEnv,
      REDIS_URL: 'not-a-uri',
    });
    expect(result.error).toBeDefined();
  });
});
