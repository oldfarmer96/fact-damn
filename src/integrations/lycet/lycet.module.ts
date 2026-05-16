import { Global, Module } from '@nestjs/common';
import { HttpClientModule } from '../http-client/http-client.module';
import { LycetService } from './lycet.service';

@Global()
@Module({
  imports: [HttpClientModule],
  providers: [LycetService],
  exports: [LycetService],
})
export class LycetModule {}
