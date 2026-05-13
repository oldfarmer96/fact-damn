import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  main() {
    return {
      appName: 'xzc-fact',
      timestamp: new Date().toISOString(),
    };
  }
}
