import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(private readonly prismaService: PrismaService) {}

  async listByCompany(currentUser: CurrentUserI, companyId: string) {
    await this.ensureCompanyTenant(currentUser.tenantId, companyId);

    const branches = await this.prismaService.branch.findMany({
      where: { companyId },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      success: true,
      data: branches.map((branch) => this.mapBranch(branch)),
    };
  }

  async findOne(currentUser: CurrentUserI, branchId: string) {
    const branch = await this.prismaService.branch.findFirst({
      where: {
        id: branchId,
        company: { tenantId: currentUser.tenantId },
      },
    });

    if (!branch) throw new NotFoundException('Sucursal no encontrada');

    return { success: true, data: this.mapBranch(branch) };
  }

  async create(currentUser: CurrentUserI, dto: CreateBranchDto) {
    await this.ensureCompanyTenant(currentUser.tenantId, dto.company_id);

    const duplicated = await this.prismaService.branch.findFirst({
      where: { companyId: dto.company_id, code: dto.code },
    });
    if (duplicated) {
      throw new ConflictException('Ya existe una sucursal con ese código');
    }

    const branch = await this.prismaService.$transaction(async (tx) => {
      if (dto.is_main) {
        await tx.branch.updateMany({
          where: { companyId: dto.company_id },
          data: { isMain: false },
        });
      }

      return tx.branch.create({
        data: {
          companyId: dto.company_id,
          code: dto.code,
          name: dto.name,
          address: dto.address,
          ubigeo: dto.ubigeo,
          district: dto.district,
          province: dto.province,
          department: dto.department,
          isMain: dto.is_main ?? false,
          isActive: dto.active ?? true,
        },
      });
    });

    return {
      success: true,
      message: 'Sucursal creada correctamente',
      data: this.mapBranch(branch),
    };
  }

  async update(
    currentUser: CurrentUserI,
    branchId: string,
    dto: UpdateBranchDto,
  ) {
    const existing = await this.prismaService.branch.findFirst({
      where: { id: branchId, company: { tenantId: currentUser.tenantId } },
    });
    if (!existing) throw new NotFoundException('Sucursal no encontrada');

    if (dto.code && dto.code !== existing.code) {
      const duplicated = await this.prismaService.branch.findFirst({
        where: {
          companyId: existing.companyId,
          code: dto.code,
          NOT: { id: branchId },
        },
      });
      if (duplicated)
        throw new ConflictException('Ya existe una sucursal con ese código');
    }

    const branch = await this.prismaService.$transaction(async (tx) => {
      if (dto.is_main) {
        await tx.branch.updateMany({
          where: { companyId: existing.companyId },
          data: { isMain: false },
        });
      }

      return tx.branch.update({
        where: { id: branchId },
        data: {
          code: dto.code,
          name: dto.name,
          address: dto.address,
          ubigeo: dto.ubigeo,
          district: dto.district,
          province: dto.province,
          department: dto.department,
          isMain: dto.is_main,
          isActive: dto.active,
        },
      });
    });

    return {
      success: true,
      message: 'Sucursal actualizada correctamente',
      data: this.mapBranch(branch),
    };
  }

  async activate(currentUser: CurrentUserI, branchId: string) {
    const existing = await this.prismaService.branch.findFirst({
      where: { id: branchId, company: { tenantId: currentUser.tenantId } },
    });
    if (!existing) throw new NotFoundException('Sucursal no encontrada');

    const branch = await this.prismaService.branch.update({
      where: { id: branchId },
      data: { isActive: true },
    });

    return {
      success: true,
      message: 'Sucursal activada correctamente',
      data: this.mapBranch(branch),
    };
  }

  async remove(currentUser: CurrentUserI, branchId: string) {
    const existing = await this.prismaService.branch.findFirst({
      where: { id: branchId, company: { tenantId: currentUser.tenantId } },
    });
    if (!existing) throw new NotFoundException('Sucursal no encontrada');

    if (existing.isMain) {
      throw new BadRequestException(
        'No se puede desactivar la sucursal principal',
      );
    }

    const branch = await this.prismaService.branch.update({
      where: { id: branchId },
      data: { isActive: false },
    });

    return {
      success: true,
      message: 'Sucursal desactivada correctamente',
      data: this.mapBranch(branch),
    };
  }

  private async ensureCompanyTenant(tenantId: string, companyId: string) {
    const company = await this.prismaService.company.findFirst({
      where: { id: companyId, tenantId },
    });
    if (!company) throw new NotFoundException('Empresa no encontrada');
  }

  private mapBranch(branch: {
    id: string;
    companyId: string;
    code: string;
    name: string;
    address: string;
    ubigeo: string;
    district: string | null;
    province: string | null;
    department: string | null;
    isMain: boolean;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: branch.id,
      company_id: branch.companyId,
      code: branch.code,
      name: branch.name,
      address: branch.address,
      ubigeo: branch.ubigeo,
      distrito: branch.district,
      provincia: branch.province,
      departamento: branch.department,
      is_main: branch.isMain,
      active: branch.isActive,
      created_at: branch.createdAt,
      updated_at: branch.updatedAt,
    };
  }
}
