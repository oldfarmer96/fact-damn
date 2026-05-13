import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './db/prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './config/env.config';

@Module({
  imports: [ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validationSchema: envSchema,
    }), PrismaModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
