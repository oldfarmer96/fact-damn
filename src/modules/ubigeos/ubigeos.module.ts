import { Module } from '@nestjs/common';
import { UbigeosController } from './ubigeos.controller';
import { UbigeosService } from './ubigeos.service';

@Module({
  controllers: [UbigeosController],
  providers: [UbigeosService],
})
export class UbigeosModule {}
