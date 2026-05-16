import { Module } from '@nestjs/common';
import { CorrelativesController } from './correlatives.controller';
import { CorrelativesService } from './correlatives.service';

@Module({
  controllers: [CorrelativesController],
  providers: [CorrelativesService],
})
export class CorrelativesModule {}
