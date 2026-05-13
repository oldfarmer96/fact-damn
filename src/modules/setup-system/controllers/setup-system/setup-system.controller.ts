import { Controller, Get } from '@nestjs/common';
import { SetupSystemService } from '../../services/setup-system/setup-system.service';

@Controller()
export class SetupSystemController {
  constructor(private readonly setupSystemService: SetupSystemService) {}

  @Get('api/setup/status')
  getSetupStatus() {
    return this.setupSystemService.getSystemStatus();
  }

  @Get('api/system/info')
  getSystemInfo() {
    return this.setupSystemService.getSystemInfo();
  }

  @Get('api/ping')
  ping() {
    return this.setupSystemService.ping();
  }

  @Get('health')
  health() {
    return this.setupSystemService.getSystemStatus();
  }
}
