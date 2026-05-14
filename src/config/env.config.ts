import * as Joi from 'joi';

export const envSchema = Joi.object({
  DATABASE_URL: Joi.string().required(),
  PORT: Joi.number().port().default(6000),
  NODE_ENV: Joi.string().valid('dev', 'prod', 'test').default('dev'),
  API_PREFIX: Joi.string().trim().default('api'),
  CORS_ORIGINS: Joi.string().trim().required(),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),

  BCRYPT_ROUNDS: Joi.number().integer().min(8).max(15).default(12),
  RATE_LIMIT_WINDOW_MS: Joi.number().integer().min(1000).default(600000),
  RATE_LIMIT_MAX: Joi.number().integer().min(1).default(200),

  REDIS_HOST: Joi.string().trim().default('localhost'),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_DB: Joi.number().integer().min(0).default(0),
  REDIS_PASSWORD: Joi.string().allow('').default(''),

  MINIO_ENDPOINT: Joi.string().trim().required(),
  MINIO_PORT: Joi.number().port().default(9000),
  MINIO_USE_SSL: Joi.boolean().default(false),
  MINIO_ACCESS_KEY: Joi.string().trim().required(),
  MINIO_SECRET_KEY: Joi.string().trim().required(),
  MINIO_BUCKET: Joi.string().trim().required(),

  LYCET_BASE_URL: Joi.string().uri().required(),
  LYCET_TIMEOUT_MS: Joi.number().integer().min(1000).default(20000),
  LYCET_RETRY_MAX: Joi.number().integer().min(0).max(5).default(2),
  LYCET_RETRY_DELAY_MS: Joi.number().integer().min(50).default(300),
  LYCET_API_KEY: Joi.string().allow('').default(''),
  APP_ENCRYPTION_KEY: Joi.string().min(16).required(),

  LOG_LEVEL: Joi.string().trim().default('log,debug,warn,error'),
  ENABLE_REQUEST_LOG: Joi.boolean().default(true),
});
