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
import { BranchesService } from './branches.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Get('companies/:companyId/branches')
  listByCompany(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.branchesService.listByCompany(currentUser, companyId);
  }

  @Get('branches/:branchId')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
  ) {
    return this.branchesService.findOne(currentUser, branchId);
  }

  @Post('branches')
  create(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: CreateBranchDto,
  ) {
    return this.branchesService.create(currentUser, dto);
  }

  @Put('branches/:branchId')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.branchesService.update(currentUser, branchId, dto);
  }

  @Post('branches/:branchId/activate')
  activate(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
  ) {
    return this.branchesService.activate(currentUser, branchId);
  }

  @Delete('branches/:branchId')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('branchId', new ParseUUIDPipe()) branchId: string,
  ) {
    return this.branchesService.remove(currentUser, branchId);
  }
}
