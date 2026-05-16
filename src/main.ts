import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import favicon from 'serve-favicon';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['debug', 'error', 'warn', 'log', 'fatal', 'verbose'],
  });

  app.set('trust proxy', 1);

  const logger = new Logger('bootstrap');
  const configService = app.get(ConfigService);

  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  app.use(
    favicon(join(__dirname, '..', 'public', 'favicon.ico')),
    compression(),
    helmet(),
    rateLimit({
      windowMs: configService.getOrThrow<number>('RATE_LIMIT_WINDOW_MS'),
      limit: configService.getOrThrow<number>('RATE_LIMIT_MAX'),
      handler: (_, res) => {
        res.status(429).json({
          statusCode: 429,
          error: 'Demasiadas peticiones',
          message:
            'Has excedido el límite de solicitudes. Intenta de nuevo en 15 minutos.',
        });
      },
    }),
  );

  const isProd = configService.get('NODE_ENV') === 'prod';
  const corsOrigins = configService
    .get<string>('CORS_ORIGINS', '')
    .split(',')
    .map((origin) => origin.trim());

  app.enableCors({
    origin: isProd ? corsOrigins : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const apiPrefix = configService.getOrThrow<string>('API_PREFIX');

  app.setGlobalPrefix(apiPrefix, {
    exclude: ['health', '/'],
  });

  app.enableShutdownHooks();

  const port = configService.getOrThrow<number>('PORT');
  const nodeEnv = configService.getOrThrow<string>('NODE_ENV');

  await app.listen(port, '0.0.0.0');

  logger.log(
    `Application is running on: ${await app.getUrl()}, NODE_ENV: ${nodeEnv},`,
  );
}

void bootstrap();
