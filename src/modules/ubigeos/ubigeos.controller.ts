import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { UbigeosService } from './ubigeos.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  UbigeoDistrictQueryDto,
  UbigeoProvinceQueryDto,
  UbigeoSearchQueryDto,
} from './dto/ubigeo-query.dto';

@Controller('ubigeos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class UbigeosController {
  constructor(private readonly ubigeosService: UbigeosService) {}

  @Get('regiones')
  regions() {
    return this.ubigeosService.regions();
  }

  @Get('provincias')
  provinces(@Query() query: UbigeoProvinceQueryDto) {
    return this.ubigeosService.provinces(query);
  }

  @Get('distritos')
  districts(@Query() query: UbigeoDistrictQueryDto) {
    return this.ubigeosService.districts(query);
  }

  @Get('search')
  search(@Query() query: UbigeoSearchQueryDto) {
    return this.ubigeosService.search(query);
  }

  @Get(':code')
  findOne(@Param('code') code: string) {
    return this.ubigeosService.findOne(code);
  }
}
