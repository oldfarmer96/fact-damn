import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateCompanyCompleteDto } from './dto/create-company-complete.dto';
import { ToggleProductionDto } from './dto/toggle-production.dto';
import { UpdatePdfInfoDto } from './dto/update-pdf-info.dto';
import { FileFieldsInterceptor } from '@nestjs/platform-express';

interface UploadedFileI {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

interface UploadFilesMap {
  certificado_pem?: UploadedFileI[];
  logo_path?: UploadedFileI[];
}

@Controller('companies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  list(@CurrentUser() currentUser: CurrentUserI) {
    return this.companiesService.list(currentUser);
  }

  @Get(':companyId')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.companiesService.findOne(currentUser, companyId);
  }

  @Post('complete')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'certificado_pem', maxCount: 1 },
      { name: 'logo_path', maxCount: 1 },
    ]),
  )
  createComplete(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: CreateCompanyCompleteDto,
    @UploadedFiles() files: UploadFilesMap,
  ) {
    return this.companiesService.createComplete(currentUser, dto, {
      certFile: this.firstFile(files, 'certificado_pem'),
      logoFile: this.firstFile(files, 'logo_path'),
      certPassword: dto.certificado_password,
    });
  }

  @Post(':companyId/activate')
  activate(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.companiesService.activate(currentUser, companyId);
  }

  @Post(':companyId/toggle-production')
  toggleProduction(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Body() dto: ToggleProductionDto,
  ) {
    return this.companiesService.toggleProduction(currentUser, companyId, dto);
  }

  @Get(':companyId/pdf-info')
  getPdfInfo(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.companiesService.getPdfInfo(currentUser, companyId);
  }

  @Put(':companyId/pdf-info')
  updatePdfInfo(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Body() dto: UpdatePdfInfoDto,
  ) {
    return this.companiesService.updatePdfInfo(currentUser, companyId, dto);
  }

  @Delete(':companyId')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.companiesService.remove(currentUser, companyId);
  }

  private firstFile(files: UploadFilesMap, key: keyof UploadFilesMap) {
    const list = files[key];
    return list && list.length > 0 ? list[0] : undefined;
  }
}
