import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import {
  CreateCorrelativeBatchDto,
  DOCUMENT_KINDS,
} from './dto/create-correlative-batch.dto';
import { UpdateCorrelativeDto } from './dto/update-correlative.dto';

@Injectable()
export class CorrelativesService {
  constructor(private readonly prismaService: PrismaService) {}

  documentTypes() {
    return { success: true, data: [...DOCUMENT_KINDS] };
  }

  async listByBranch(currentUser: CurrentUserI, branchId: string) {
    await this.ensureBranchTenant(currentUser.tenantId, branchId);

    const correlatives = await this.prismaService.correlative.findMany({
      where: { branchId },
      orderBy: [{ documentKind: 'asc' }, { serie: 'asc' }],
    });

    return {
      success: true,
      data: correlatives.map((correlative) => this.mapCorrelative(correlative)),
    };
  }

  async createBatch(
    currentUser: CurrentUserI,
    branchId: string,
    dto: CreateCorrelativeBatchDto,
  ) {
    const branch = await this.ensureBranchTenant(
      currentUser.tenantId,
      branchId,
    );

    const incomingKeys = new Set<string>();
    for (const item of dto.correlatives) {
      const key = `${item.document_kind}|${item.serie}`;
      if (incomingKeys.has(key)) {
        throw new ConflictException('Hay correlativos duplicados en el lote');
      }
      incomingKeys.add(key);
    }

    const created = await this.prismaService.$transaction(async (tx) => {
      const rows: Awaited<ReturnType<typeof tx.correlative.create>>[] = [];

      for (const item of dto.correlatives) {
        const duplicated = await tx.correlative.findFirst({
          where: {
            branchId,
            documentKind: item.document_kind,
            serie: item.serie,
          },
        });

        if (duplicated) {
          throw new ConflictException(
            `Ya existe correlativo para ${item.document_kind} serie ${item.serie}`,
          );
        }

        const row = await tx.correlative.create({
          data: {
            companyId: branch.companyId,
            branchId,
            documentKind: item.document_kind,
            serie: item.serie,
            currentNumber: item.current_number ?? 0,
            padding: item.padding ?? 8,
            isActive: item.active ?? true,
          },
        });

        rows.push(row);
      }

      return rows;
    });

    return {
      success: true,
      message: 'Correlativos creados correctamente',
      data: created.map((correlative) => this.mapCorrelative(correlative)),
    };
  }

  async update(
    currentUser: CurrentUserI,
    branchId: string,
    correlativeId: string,
    dto: UpdateCorrelativeDto,
  ) {
    const existing = await this.ensureCorrelativeTenant(
      currentUser.tenantId,
      branchId,
      correlativeId,
    );

    if (dto.serie && dto.serie !== existing.serie) {
      const duplicated = await this.prismaService.correlative.findFirst({
        where: {
          branchId,
          documentKind: existing.documentKind,
          serie: dto.serie,
          NOT: { id: correlativeId },
        },
      });

      if (duplicated) {
        throw new ConflictException(
          'Ya existe correlativo con ese tipo y serie',
        );
      }
    }

    const updated = await this.prismaService.correlative.update({
      where: { id: correlativeId },
      data: {
        serie: dto.serie,
        currentNumber: dto.current_number,
        padding: dto.padding,
        isActive: dto.active,
      },
    });

    return {
      success: true,
      message: 'Correlativo actualizado correctamente',
      data: this.mapCorrelative(updated),
    };
  }

  async remove(
    currentUser: CurrentUserI,
    branchId: string,
    correlativeId: string,
  ) {
    await this.ensureCorrelativeTenant(
      currentUser.tenantId,
      branchId,
      correlativeId,
    );

    const updated = await this.prismaService.correlative.update({
      where: { id: correlativeId },
      data: { isActive: false },
    });

    return {
      success: true,
      message: 'Correlativo desactivado correctamente',
      data: this.mapCorrelative(updated),
    };
  }

  async increment(
    currentUser: CurrentUserI,
    branchId: string,
    correlativeId: string,
  ) {
    await this.ensureCorrelativeTenant(
      currentUser.tenantId,
      branchId,
      correlativeId,
    );

    const incremented = await this.prismaService.$transaction(async (tx) => {
      return tx.correlative.update({
        where: { id: correlativeId },
        data: { currentNumber: { increment: 1 } },
      });
    });

    return {
      success: true,
      message: 'Correlativo incrementado correctamente',
      data: {
        ...this.mapCorrelative(incremented),
        next_number: incremented.currentNumber,
      },
    };
  }

  private async ensureBranchTenant(tenantId: string, branchId: string) {
    const branch = await this.prismaService.branch.findFirst({
      where: { id: branchId, company: { tenantId } },
    });

    if (!branch) throw new NotFoundException('Sucursal no encontrada');
    return branch;
  }

  private async ensureCorrelativeTenant(
    tenantId: string,
    branchId: string,
    correlativeId: string,
  ) {
    const correlative = await this.prismaService.correlative.findFirst({
      where: {
        id: correlativeId,
        branchId,
        company: { tenantId },
      },
    });

    if (!correlative) throw new NotFoundException('Correlativo no encontrado');
    return correlative;
  }

  private mapCorrelative(correlative: {
    id: string;
    companyId: string;
    branchId: string;
    documentKind: (typeof DOCUMENT_KINDS)[number];
    serie: string;
    currentNumber: number;
    padding: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: correlative.id,
      company_id: correlative.companyId,
      branch_id: correlative.branchId,
      document_kind: correlative.documentKind,
      serie: correlative.serie,
      current_number: correlative.currentNumber,
      padding: correlative.padding,
      active: correlative.isActive,
      created_at: correlative.createdAt,
      updated_at: correlative.updatedAt,
    };
  }
}
