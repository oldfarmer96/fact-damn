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
import { NotasService } from './notas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateNotaDto } from './dto/create-nota.dto';
import { UpdateNotaDto } from './dto/update-nota.dto';
import { ListNotasQueryDto } from './dto/list-notas-query.dto';

@Controller('notas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class NotasController {
  constructor(private readonly notasService: NotasService) {}

  @Post()
  create(@CurrentUser() currentUser: CurrentUserI, @Body() dto: CreateNotaDto) {
    return this.notasService.create(currentUser, dto);
  }

  @Get()
  list(
    @CurrentUser() currentUser: CurrentUserI,
    @Query() query: ListNotasQueryDto,
  ) {
    return this.notasService.list(currentUser, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.findOne(currentUser, id);
  }

  @Put(':id')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateNotaDto,
  ) {
    return this.notasService.update(currentUser, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.remove(currentUser, id);
  }

  @Post(':id/send-sunat')
  sendSunat(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.sendSunat(currentUser, id);
  }

  @Post(':id/check-status')
  checkStatus(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.checkStatus(currentUser, id);
  }

  @Post(':id/generate-pdf')
  generatePdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.generatePdf(currentUser, id);
  }

  @Get(':id/download-pdf')
  downloadPdf(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.downloadPdf(currentUser, id);
  }

  @Get(':id/download-xml')
  downloadXml(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.downloadXml(currentUser, id);
  }

  @Get(':id/download-cdr')
  downloadCdr(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notasService.downloadCdr(currentUser, id);
  }
}
