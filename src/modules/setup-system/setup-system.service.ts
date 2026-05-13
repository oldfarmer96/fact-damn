import { PrismaService } from '@/database/prisma/prisma.service';
import { LycetService } from '@/integrations/lycet/lycet.service';
import { RedisService } from '@/integrations/redis/redis.service';
import { MinioService } from '@/integrations/storage/minio.service';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SetupSystemService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
    private readonly redisService: RedisService,
    private readonly minioService: MinioService,
    private readonly lycetService: LycetService,
  ) {}

  async getSystemStatus() {
    const resultQryRaw = await this.prismaService.$queryRaw`SELECT 1`;
    console.log('Resultado de bd: ', resultQryRaw);

    const checks = await Promise.allSettled([
      this.prismaService.$queryRaw`SELECT 1`,
      this.redisService.ping(),
      this.minioService.ping(),
      this.lycetService.ping(),
    ]);

    return {
      ok: checks.every((check) => check.status === 'fulfilled'),
      timestamp: new Date().toISOString(),
      services: {
        database: checks[0].status === 'fulfilled',
        redis: checks[1].status === 'fulfilled',
        minio: checks[2].status === 'fulfilled',
        lycet: checks[3].status === 'fulfilled',
      },
    };
  }

  getSystemInfo() {
    return {
      app: 'xzc-fact',
      env: this.configService.getOrThrow<string>('NODE_ENV'),
      apiPrefix: this.configService.getOrThrow<string>('API_PREFIX'),
      timestamp: new Date().toISOString(),
    };
  }

  ping() {
    return {
      ok: true,
      timestamp: new Date().toISOString(),
      message: 'pong',
    };
  }
}
