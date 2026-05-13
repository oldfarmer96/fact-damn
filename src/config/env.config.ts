import * as Joi from 'joi';

export const envSchema = Joi.object({
  DATABASE_URL: Joi.string().required(),
  PORT: Joi.number().port().default(6000),
  NODE_ENV: Joi.string().valid('dev', 'prod').default('dev'),
  CORS_ORIGINS: Joi.string().required(),
  API_PREFIX: Joi.string().required(),
  JWT_SECRET: Joi.string().required(),
});
