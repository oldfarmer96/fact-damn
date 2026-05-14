import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import type { Prisma } from '../../generated/prisma/client';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { SearchCustomersDto } from './dto/search-customers.dto';
import { SearchCustomerByDocumentDto } from './dto/search-customer-by-document.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prismaService: PrismaService) {}

  async findAll(currentUser: CurrentUserI, query: SearchCustomersDto) {
    return this.list(currentUser, query, query.company_id);
  }

  async findByCompany(
    currentUser: CurrentUserI,
    companyId: string,
    query: SearchCustomersDto,
  ) {
    await this.ensureCompanyTenant(currentUser.tenantId, companyId);
    return this.list(currentUser, query, companyId);
  }

  async findOne(currentUser: CurrentUserI, id: string) {
    const customer = await this.prismaService.customer.findFirst({
      where: {
        id,
        company: { tenantId: currentUser.tenantId },
      },
    });

    if (!customer) throw new NotFoundException('Cliente no encontrado');

    return { success: true, data: this.mapCustomer(customer) };
  }

  async create(currentUser: CurrentUserI, dto: CreateCustomerDto) {
    await this.ensureCompanyTenant(currentUser.tenantId, dto.company_id);

    await this.validateDuplicate(
      dto.company_id,
      dto.document_type,
      dto.document_number,
    );

    const customer = await this.prismaService.customer.create({
      data: {
        companyId: dto.company_id,
        customerType: dto.customer_type,
        documentType: dto.document_type,
        documentNumber: dto.document_number,
        legalName: dto.legal_name,
        tradeName: dto.trade_name,
        address: dto.address,
        ubigeo: dto.ubigeo,
        email: dto.email,
        phone: dto.phone,
        isActive: dto.active ?? true,
      },
    });

    return {
      success: true,
      message: 'Cliente creado correctamente',
      data: this.mapCustomer(customer),
    };
  }

  async update(currentUser: CurrentUserI, id: string, dto: UpdateCustomerDto) {
    const existing = await this.prismaService.customer.findFirst({
      where: { id, company: { tenantId: currentUser.tenantId } },
    });

    if (!existing) throw new NotFoundException('Cliente no encontrado');

    const nextDocumentType = dto.document_type ?? existing.documentType;
    const nextDocumentNumber = dto.document_number ?? existing.documentNumber;

    if (
      nextDocumentType !== existing.documentType ||
      nextDocumentNumber !== existing.documentNumber
    ) {
      await this.validateDuplicate(
        existing.companyId,
        nextDocumentType,
        nextDocumentNumber,
        id,
      );
    }

    const customer = await this.prismaService.customer.update({
      where: { id },
      data: {
        customerType: dto.customer_type,
        documentType: dto.document_type,
        documentNumber: dto.document_number,
        legalName: dto.legal_name,
        tradeName: dto.trade_name,
        address: dto.address,
        ubigeo: dto.ubigeo,
        email: dto.email,
        phone: dto.phone,
        isActive: dto.active,
      },
    });

    return {
      success: true,
      message: 'Cliente actualizado correctamente',
      data: this.mapCustomer(customer),
    };
  }

  async remove(currentUser: CurrentUserI, id: string) {
    const existing = await this.prismaService.customer.findFirst({
      where: { id, company: { tenantId: currentUser.tenantId } },
    });

    if (!existing) throw new NotFoundException('Cliente no encontrado');

    const customer = await this.prismaService.customer.update({
      where: { id },
      data: { isActive: false },
    });

    return {
      success: true,
      message: 'Cliente desactivado correctamente',
      data: this.mapCustomer(customer),
    };
  }

  async activate(currentUser: CurrentUserI, id: string) {
    const existing = await this.prismaService.customer.findFirst({
      where: { id, company: { tenantId: currentUser.tenantId } },
    });

    if (!existing) throw new NotFoundException('Cliente no encontrado');

    const customer = await this.prismaService.customer.update({
      where: { id },
      data: { isActive: true },
    });

    return {
      success: true,
      message: 'Cliente activado correctamente',
      data: this.mapCustomer(customer),
    };
  }

  async searchByDocument(
    currentUser: CurrentUserI,
    dto: SearchCustomerByDocumentDto,
  ) {
    const customer = await this.prismaService.customer.findFirst({
      where: {
        company: { tenantId: currentUser.tenantId },
        documentType: dto.document_type,
        documentNumber: dto.document_number,
      },
    });

    if (!customer) throw new NotFoundException('Cliente no encontrado');

    return {
      success: true,
      data: this.mapCustomer(customer),
    };
  }

  private async list(
    currentUser: CurrentUserI,
    query: SearchCustomersDto,
    forcedCompanyId?: string,
  ) {
    const page = query.page ?? 1;
    const perPage = query.per_page ?? 15;
    const skip = (page - 1) * perPage;

    const activeFilter =
      query.active === undefined ? undefined : query.active === 'true';

    const where: Prisma.CustomerWhereInput = {
      company: { tenantId: currentUser.tenantId },
      ...(forcedCompanyId ? { companyId: forcedCompanyId } : {}),
      ...(query.customer_type ? { customerType: query.customer_type } : {}),
      ...(query.document_type ? { documentType: query.document_type } : {}),
      ...(activeFilter === undefined ? {} : { isActive: activeFilter }),
      ...(query.search
        ? {
            OR: [
              {
                legalName: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                tradeName: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                documentNumber: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, customers] = await Promise.all([
      this.prismaService.customer.count({ where }),
      this.prismaService.customer.findMany({
        where,
        skip,
        take: perPage,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      success: true,
      data: customers.map((customer) => this.mapCustomer(customer)),
      meta: {
        total,
        page,
        per_page: perPage,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  private async ensureCompanyTenant(tenantId: string, companyId: string) {
    const company = await this.prismaService.company.findFirst({
      where: { id: companyId, tenantId },
    });
    if (!company) throw new NotFoundException('Empresa no encontrada');
  }

  private async validateDuplicate(
    companyId: string,
    documentType: string,
    documentNumber: string,
    excludedId?: string,
  ) {
    const duplicated = await this.prismaService.customer.findFirst({
      where: {
        companyId,
        documentType,
        documentNumber,
        ...(excludedId ? { NOT: { id: excludedId } } : {}),
      },
    });

    if (duplicated) {
      throw new ConflictException(
        'Ya existe un cliente con ese tipo y número de documento',
      );
    }
  }

  private mapCustomer(customer: {
    id: string;
    companyId: string;
    customerType: string;
    documentType: string;
    documentNumber: string;
    legalName: string;
    tradeName: string | null;
    address: string | null;
    ubigeo: string | null;
    email: string | null;
    phone: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: customer.id,
      company_id: customer.companyId,
      customer_type: customer.customerType,
      document_type: customer.documentType,
      document_number: customer.documentNumber,
      legal_name: customer.legalName,
      trade_name: customer.tradeName,
      address: customer.address,
      ubigeo: customer.ubigeo,
      email: customer.email,
      phone: customer.phone,
      active: customer.isActive,
      created_at: customer.createdAt,
      updated_at: customer.updatedAt,
    };
  }
}
