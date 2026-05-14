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
import { CustomersService } from './customers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { SearchCustomersDto } from './dto/search-customers.dto';
import { SearchCustomerByDocumentDto } from './dto/search-customer-by-document.dto';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  findAll(
    @CurrentUser() currentUser: CurrentUserI,
    @Query() query: SearchCustomersDto,
  ) {
    return this.customersService.findAll(currentUser, query);
  }

  @Get(':companyId/companies')
  findByCompany(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Query() query: SearchCustomersDto,
  ) {
    return this.customersService.findByCompany(currentUser, companyId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customersService.findOne(currentUser, id);
  }

  @Post()
  create(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: CreateCustomerDto,
  ) {
    return this.customersService.create(currentUser, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customersService.update(currentUser, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customersService.remove(currentUser, id);
  }

  @Post(':id/activate')
  activate(
    @CurrentUser() currentUser: CurrentUserI,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customersService.activate(currentUser, id);
  }

  @Post('search')
  search(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: SearchCustomersDto,
  ) {
    return this.customersService.findAll(currentUser, dto);
  }

  @Post('search-by-document')
  searchByDocument(
    @CurrentUser() currentUser: CurrentUserI,
    @Body() dto: SearchCustomerByDocumentDto,
  ) {
    return this.customersService.searchByDocument(currentUser, dto);
  }
}
