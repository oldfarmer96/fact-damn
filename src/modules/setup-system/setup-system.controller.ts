import { Controller, Get } from '@nestjs/common';
import { SetupSystemService } from './setup-system.service';

@Controller('system')
export class SetupSystemController {
  constructor(private readonly setupSystemService: SetupSystemService) {}

  @Get('status')
  getSetupStatus() {
    return this.setupSystemService.getSystemStatus();
  }

  @Get('info')
  getSystemInfo() {
    return this.setupSystemService.getSystemInfo();
  }

  @Get('ping')
  ping() {
    return this.setupSystemService.ping();
  }

  @Get('health')
  health() {
    return this.setupSystemService.getSystemStatus();
  }
}
