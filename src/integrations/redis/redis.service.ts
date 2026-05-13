import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redis: Redis;

  constructor(private readonly configService: ConfigService) {
    this.redis = new Redis({
      host: this.configService.getOrThrow<string>('REDIS_HOST'),
      port: this.configService.getOrThrow<number>('REDIS_PORT'),
      db: this.configService.getOrThrow<number>('REDIS_DB'),
      password: this.configService.get<string>('REDIS_PASSWORD') || undefined,
      maxRetriesPerRequest: 3,
    });
  }

  async onModuleInit() {
    await this.redis.ping();
    this.logger.log('Redis conectado');
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  async ping() {
    return this.redis.ping();
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.redis.set(key, value, 'EX', ttlSeconds);
      return;
    }

    await this.redis.set(key, value);
  }

  async get(key: string) {
    return this.redis.get(key);
  }

  async del(key: string) {
    return this.redis.del(key);
  }

  async sAdd(key: string, member: string) {
    return this.redis.sadd(key, member);
  }

  async sRem(key: string, member: string) {
    return this.redis.srem(key, member);
  }

  async sMembers(key: string) {
    return this.redis.smembers(key);
  }
}
