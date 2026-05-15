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
import { BoletasService } from './boletas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateBoletaDto } from './dto/create-boleta.dto';
import { UpdateBoletaDto } from './dto/update-boleta.dto';
import { ListBoletasQueryDto } from './dto/list-boletas-query.dto';

@Controller('boletas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class BoletasController {
  constructor(private readonly boletasService: BoletasService) {}

  @Post()
  create(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: CreateBoletaDto,
  ) {
    return this.boletasService.create(currentUser, dto);
  }

  @Get()
  list(
    @CurrentUser() currentUser: CurrentUserI,
    @Query() query: ListBoletasQueryDto,
  ) {
    return this.boletasService.list(currentUser, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.findOne(currentUser, id);
  }

  @Put(':id')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateBoletaDto,
  ) {
    return this.boletasService.update(currentUser, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.remove(currentUser, id);
  }

  @Post(':id/send-sunat')
  sendSunat(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.sendSunat(currentUser, id);
  }

  @Post(':id/check-status')
  checkStatus(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.checkStatus(currentUser, id);
  }

  @Post(':id/generate-pdf')
  generatePdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.generatePdf(currentUser, id);
  }

  @Get(':id/download-xml')
  downloadXml(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.downloadXml(currentUser, id);
  }

  @Get(':id/download-cdr')
  downloadCdr(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.downloadCdr(currentUser, id);
  }

  @Get(':id/download-pdf')
  downloadPdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.boletasService.downloadPdf(currentUser, id);
  }
}
