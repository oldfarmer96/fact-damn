import { Module } from '@nestjs/common';
import { SetupSystemController } from './controllers/setup-system/setup-system.controller';
import { SetupSystemService } from './services/setup-system/setup-system.service';

@Module({
  controllers: [SetupSystemController],
  providers: [SetupSystemService],
})
export class SetupSystemModule {}
