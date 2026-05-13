import { Module } from '@nestjs/common';
import { LycetClientService } from './lycet-client/lycet-client.service';
import { HttpClientModule } from '../http-client/http-client.module';

@Module({
  imports: [HttpClientModule],
  providers: [LycetClientService],
  exports: [LycetClientService],
})
export class LycetModule {}
