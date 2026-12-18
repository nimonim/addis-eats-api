import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL_SECONDS: Joi.number().integer().min(60).default(3600),
  JWT_REFRESH_TTL_SECONDS: Joi.number().integer().min(300).default(604800),
  WEB_ORIGIN: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  CORS_ORIGINS: Joi.string().optional().allow(''),
  APP_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .optional(),
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .required(),
  UPLOAD_DIR: Joi.string().min(1).default('./uploads'),
  SEED_STATE_PATH: Joi.string().min(1).default('./tmp/seed-state.json'),
  SMTP_HOST: Joi.string().min(1).default('smtp.addiseats.local'),
  SMTP_PORT: Joi.number().integer().min(1).max(65535).default(587),
  SMTP_FROM: Joi.string().email().default('noreply@addiseats.et'),
  EXPORT_OPENAPI: Joi.string().valid('0', '1').default('0'),
  REQUEST_TIMEOUT_MS: Joi.number().integer().min(500).default(10000),
  THROTTLE_TTL_MS: Joi.number().integer().min(1000).default(60000),
  THROTTLE_LIMIT: Joi.number().integer().min(1).default(1000),
});
