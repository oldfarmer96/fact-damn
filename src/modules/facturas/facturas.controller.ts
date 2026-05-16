import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FacturasService } from './facturas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateFacturaDto } from './dto/create-factura.dto';
import { UpdateFacturaDto } from './dto/update-factura.dto';
import { ListFacturasQueryDto } from './dto/list-facturas-query.dto';

@Controller('facturas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class FacturasController {
  constructor(private readonly facturasService: FacturasService) {}

  @Post()
  create(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: CreateFacturaDto,
  ) {
    return this.facturasService.create(currentUser, dto);
  }

  @Get()
  list(
    @CurrentUser() currentUser: CurrentUserI,
    @Query() query: ListFacturasQueryDto,
  ) {
    return this.facturasService.list(currentUser, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.findOne(currentUser, id);
  }

  @Put(':id')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateFacturaDto,
  ) {
    return this.facturasService.update(currentUser, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.remove(currentUser, id);
  }

  @Post(':id/send-sunat')
  sendSunat(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.sendSunat(currentUser, id);
  }

  @Post(':id/check-status')
  checkStatus(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.checkStatus(currentUser, id);
  }

  @Post(':id/generate-pdf')
  generatePdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.generatePdf(currentUser, id);
  }

  @Get(':id/download-pdf')
  downloadPdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.downloadPdf(currentUser, id);
  }

  @Get(':id/download-xml')
  downloadXml(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.downloadXml(currentUser, id);
  }

  @Get(':id/download-cdr')
  downloadCdr(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.facturasService.downloadCdr(currentUser, id);
  }
}
