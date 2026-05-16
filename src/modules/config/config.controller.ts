import { Controller, Get, UseGuards } from '@nestjs/common';
import { ConfigService } from './config.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('config')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class ConfigController {
  constructor(private readonly configService: ConfigService) {}

  @Get('defaults')
  defaults() {
    return this.configService.defaults();
  }
}
