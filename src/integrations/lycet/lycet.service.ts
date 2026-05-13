import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosService } from '../http-client/axios.service';

@Injectable()
export class LycetService {
  private readonly baseUrl: string;

  constructor(
    private readonly axiosService: AxiosService,
    private readonly configService: ConfigService,
  ) {
    this.baseUrl = this.configService
      .getOrThrow<string>('LYCET_BASE_URL')
      .replace(/\/$/, '');
  }

  async ping() {
    return this.axiosService.get(`${this.baseUrl}`);
  }
}
