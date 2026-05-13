import { PrismaService } from '@/database/prisma/prisma.service';
import { LycetService } from '@/integrations/lycet/lycet.service';
import { RedisService } from '@/integrations/redis/redis.service';
import { MinioService } from '@/integrations/storage/minio.service';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec as execCb } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(execCb);

@Injectable()
export class SetupSystemService {
  private readonly logger = new Logger(SetupSystemService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
    private readonly redisService: RedisService,
    private readonly minioService: MinioService,
    private readonly lycetService: LycetService,
  ) {}

  async getSystemStatus() {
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
        database: {
          ok: checks[0].status === 'fulfilled',
          error:
            checks[0].status === 'rejected'
              ? this.formatReason(checks[0].reason)
              : null,
        },
        redis: {
          ok: checks[1].status === 'fulfilled',
          error:
            checks[1].status === 'rejected'
              ? this.formatReason(checks[1].reason)
              : null,
        },
        minio: {
          ok: checks[2].status === 'fulfilled',
          error:
            checks[2].status === 'rejected'
              ? this.formatReason(checks[2].reason)
              : null,
        },
        lycet: {
          ok: checks[3].status === 'fulfilled',
          error:
            checks[3].status === 'rejected'
              ? this.formatReason(checks[3].reason)
              : null,
        },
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

  async migrate() {
    try {
      const { stdout, stderr } = await execAsync('npx prisma migrate deploy', {
        windowsHide: true,
      });

      return {
        success: true,
        message: 'Migraciones ejecutadas correctamente',
        output: stdout || stderr || null,
      };
    } catch (error) {
      this.logger.error('Error ejecutando migraciones', error as Error);
      throw new InternalServerErrorException({
        success: false,
        message: 'No se pudieron ejecutar las migraciones',
        error: this.formatReason(error),
      });
    }
  }

  async seed() {
    try {
      const { stdout, stderr } = await execAsync('npx tsx prisma/seed.ts', {
        windowsHide: true,
      });

      return {
        success: true,
        message: 'Seeders ejecutados correctamente',
        output: stdout || stderr || null,
      };
    } catch (error) {
      this.logger.error('Error ejecutando seeders', error as Error);
      throw new InternalServerErrorException({
        success: false,
        message: 'No se pudieron ejecutar los seeders',
        error: this.formatReason(error),
      });
    }
  }

  private formatReason(reason: unknown) {
    if (reason instanceof Error) {
      return reason.message;
    }

    if (typeof reason === 'object' && reason !== null && 'message' in reason) {
      return String(reason.message);
    }

    return String(reason);
  }
}
