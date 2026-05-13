import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Roles } from '@/common/decorators/roles.decorator';
import { RolesGuard } from '@/common/guards/roles.guard';
import { JwtAuthGuard } from '@/modules/auth/jwt-auth.guard';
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

  @Post('migrate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  migrate() {
    return this.setupSystemService.migrate();
  }

  @Post('seed')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  seed() {
    return this.setupSystemService.seed();
  }
}
