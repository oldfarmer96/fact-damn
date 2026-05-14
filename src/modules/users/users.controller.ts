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
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(
    @CurrentUser() currentUser: CurrentUserI,
    @Query() query: ListUsersQueryDto,
  ) {
    return this.usersService.findAll(currentUser, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.usersService.findOne(currentUser, id);
  }

  @Post()
  create(@CurrentUser() currentUser: CurrentUserI, @Body() dto: CreateUserDto) {
    return this.usersService.create(currentUser, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(currentUser, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.usersService.remove(currentUser, id);
  }

  @Post(':id/toggle-active')
  toggleActive(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.usersService.toggleActive(currentUser, id);
  }

  @Post(':id/unlock')
  unlock(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.usersService.unlock(currentUser, id);
  }

  @Post(':id/reset-password')
  resetPassword(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.usersService.resetPassword(currentUser, id, dto);
  }
}
