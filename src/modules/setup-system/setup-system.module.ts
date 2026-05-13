import { Module } from '@nestjs/common';
import { SetupSystemController } from './setup-system.controller';
import { SetupSystemService } from './setup-system.service';
import { RedisModule } from '../../integrations/redis/redis.module';
import { StorageModule } from '../../integrations/storage/storage.module';
import { LycetModule } from '../../integrations/lycet/lycet.module';

@Module({
  imports: [RedisModule, StorageModule, LycetModule],
  controllers: [SetupSystemController],
  providers: [SetupSystemService],
})
export class SetupSystemModule {}
