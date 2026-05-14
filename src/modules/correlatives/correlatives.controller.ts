import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CorrelativesService } from './correlatives.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateCorrelativeBatchDto } from './dto/create-correlative-batch.dto';
import { UpdateCorrelativeDto } from './dto/update-correlative.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class CorrelativesController {
  constructor(private readonly correlativesService: CorrelativesService) {}

  @Get('correlatives/document-types')
  documentTypes() {
    return this.correlativesService.documentTypes();
  }

  @Get('branches/:branchId/correlatives')
  listByBranch(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
  ) {
    return this.correlativesService.listByBranch(currentUser, branchId);
  }

  @Post('branches/:branchId/correlatives/batch')
  createBatch(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
    @Body() dto: CreateCorrelativeBatchDto,
  ) {
    return this.correlativesService.createBatch(currentUser, branchId, dto);
  }

  @Put('branches/:branchId/correlatives/:correlativeId')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
    @Param('correlativeId', new ParseUUIDPipe()) correlativeId: string,
    @Body() dto: UpdateCorrelativeDto,
  ) {
    return this.correlativesService.update(
      currentUser,
      branchId,
      correlativeId,
      dto,
    );
  }

  @Delete('branches/:branchId/correlatives/:correlativeId')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
    @Param('correlativeId', new ParseUUIDPipe()) correlativeId: string,
  ) {
    return this.correlativesService.remove(
      currentUser,
      branchId,
      correlativeId,
    );
  }

  @Post('branches/:branchId/correlatives/:correlativeId/increment')
  increment(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
    @Param('correlativeId', new ParseUUIDPipe()) correlativeId: string,
  ) {
    return this.correlativesService.increment(
      currentUser,
      branchId,
      correlativeId,
    );
  }
}
