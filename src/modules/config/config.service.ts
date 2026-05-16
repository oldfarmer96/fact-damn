import { Injectable } from '@nestjs/common';

@Injectable()
export class ConfigService {
  defaults() {
    return {
      success: true,
      data: {
        currency: 'PEN',
        igv_percent: 18,
        payment_method: 'CASH',
        operation_type: '0101',
        country_code: 'PE',
        timezone: 'America/Lima',
      },
    };
  }
}
