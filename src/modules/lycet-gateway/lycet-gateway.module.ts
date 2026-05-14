import { Module } from '@nestjs/common';
import { LycetGatewayController } from './lycet-gateway.controller';
import { LycetGatewayService } from './lycet-gateway.service';

@Module({
  controllers: [LycetGatewayController],
  providers: [LycetGatewayService],
})
export class LycetGatewayModule {}
