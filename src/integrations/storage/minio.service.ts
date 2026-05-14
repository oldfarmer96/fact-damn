import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'minio';
import { Readable } from 'stream';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly bucketName: string;
  private readonly client: Client;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.getOrThrow<string>('MINIO_BUCKET');
    this.client = new Client({
      endPoint: this.configService.getOrThrow<string>('MINIO_ENDPOINT'),
      port: this.configService.getOrThrow<number>('MINIO_PORT'),
      useSSL: this.configService.getOrThrow<boolean>('MINIO_USE_SSL'),
      accessKey: this.configService.getOrThrow<string>('MINIO_ACCESS_KEY'),
      secretKey: this.configService.getOrThrow<string>('MINIO_SECRET_KEY'),
    });
  }

  async onModuleInit() {
    await this.ensureBucket();
    this.logger.log(`MinIO conectado. Bucket: ${this.bucketName}`);
  }

  async ensureBucket() {
    const exists = await this.client.bucketExists(this.bucketName);
    if (!exists) {
      await this.client.makeBucket(this.bucketName, 'us-east-1');
      this.logger.warn(`Bucket creado automaticamente: ${this.bucketName}`);
    }
  }

  async ping() {
    try {
      await this.client.listBuckets();
      return true;
    } catch {
      throw new ServiceUnavailableException('MinIO no disponible');
    }
  }

  async uploadObject(
    objectKey: string,
    buffer: Buffer,
    mimeType: string,
    metadata?: Record<string, string>,
  ) {
    if (!buffer.length) {
      throw new BadRequestException('Archivo vacío');
    }

    await this.client.putObject(
      this.bucketName,
      objectKey,
      buffer,
      buffer.length,
      {
        'Content-Type': mimeType,
        ...(metadata || {}),
      },
    );

    return {
      bucket: this.bucketName,
      objectKey,
      size: buffer.length,
      mimeType,
    };
  }

  async getObjectBuffer(objectKey: string) {
    const stream = await this.client.getObject(this.bucketName, objectKey);
    return this.streamToBuffer(stream);
  }

  async removeObject(objectKey: string) {
    await this.client.removeObject(this.bucketName, objectKey);
  }

  getBucketName() {
    return this.bucketName;
  }

  private async streamToBuffer(stream: Readable) {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(
        Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(chunk as Uint8Array | string),
      );
    }
    return Buffer.concat(chunks);
  }
}
