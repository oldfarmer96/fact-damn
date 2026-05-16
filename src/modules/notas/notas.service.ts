import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateNotaDto, CreateNotaItemDto } from './dto/create-nota.dto';
import { UpdateNotaDto } from './dto/update-nota.dto';
import { ListNotasQueryDto } from './dto/list-notas-query.dto';
import type { Prisma } from '../../generated/prisma/client';
import { LycetService } from '../../integrations/lycet/lycet.service';
import { MinioService } from '../../integrations/storage/minio.service';

@Injectable()
export class NotasService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly lycetService: LycetService,
    private readonly minioService: MinioService,
  ) {}

  async create(currentUser: CurrentUserI, dto: CreateNotaDto) {
    await this.ensureBranchAndCompanyTenant(
      currentUser.tenantId,
      dto.company_id,
      dto.branch_id,
    );

    if (dto.customer_id) {
      await this.ensureCustomerTenant(
        currentUser.tenantId,
        dto.customer_id,
        dto.company_id,
      );
    }

    const affected = await this.prismaService.electronicDocument.findFirst({
      where: {
        id: dto.affected_document_id,
        companyId: dto.company_id,
        company: { tenantId: currentUser.tenantId },
      },
    });

    if (!affected)
      throw new NotFoundException('Documento afectado no encontrado');

    const correlative = await this.prismaService.correlative.findFirst({
      where: {
        companyId: dto.company_id,
        branchId: dto.branch_id,
        documentKind: dto.note_type === '07' ? 'CREDIT_NOTE' : 'DEBIT_NOTE',
        isActive: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (!correlative) {
      throw new NotFoundException(
        'No hay correlativo activo para notas en la sucursal',
      );
    }

    const correlativo = String(correlative.currentNumber + 1).padStart(
      correlative.padding,
      '0',
    );

    const row = await this.prismaService.electronicDocument.create({
      data: {
        companyId: dto.company_id,
        branchId: dto.branch_id,
        customerId: dto.customer_id,
        createdById: currentUser.id,
        updatedById: currentUser.id,
        kind: dto.note_type === '07' ? 'CREDIT_NOTE' : 'DEBIT_NOTE',
        status: 'READY',
        sunatStatus: 'NOT_SENT',
        documentTypeCode: dto.note_type,
        serie: correlative.serie,
        correlativo,
        issueDate: dto.issue_date ? new Date(dto.issue_date) : new Date(),
        currency: dto.currency ?? 'PEN',
        mtoOperGravadas: dto.mto_oper_gravadas,
        mtoIgv: dto.mto_igv,
        valorVenta: dto.valor_venta,
        subTotal: dto.sub_total,
        total: dto.total,
        totalImpuestos: dto.mto_igv,
        observations: dto.observations,
        note: dto.des_motivo,
        payloadSnapshot: this.toJson({ draft_payload: dto }),
        items: {
          create: dto.items.map((item, index) =>
            this.mapItemForCreate(item, index + 1),
          ),
        },
        references: {
          create: {
            refTypeCode: '01',
            refDocTypeCode: dto.tip_doc_afectado,
            refSerie: dto.num_doc_afectado.split('-')[0] ?? null,
            refCorrelativo: dto.num_doc_afectado.split('-')[1] ?? null,
            description: dto.des_motivo,
          },
        },
      },
      include: { company: true, items: true, references: true, customer: true },
    });

    return {
      success: true,
      message: 'Nota creada correctamente',
      data: this.mapDocument(row),
    };
  }

  async list(currentUser: CurrentUserI, query: ListNotasQueryDto) {
    const page = query.page ?? 1;
    const perPage = query.per_page ?? 15;
    const skip = (page - 1) * perPage;

    const where: Prisma.ElectronicDocumentWhereInput = {
      kind: { in: ['CREDIT_NOTE', 'DEBIT_NOTE'] },
      company: { tenantId: currentUser.tenantId },
      ...(query.company_id ? { companyId: query.company_id } : {}),
      ...(query.branch_id ? { branchId: query.branch_id } : {}),
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.sunat_status
        ? { sunatStatus: query.sunat_status as never }
        : {}),
      ...(query.search
        ? {
            OR: [
              {
                serie: { contains: query.search, mode: 'insensitive' as const },
              },
              {
                correlativo: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prismaService.electronicDocument.count({ where }),
      this.prismaService.electronicDocument.findMany({
        where,
        skip,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: true,
          items: true,
          references: true,
          company: true,
        },
      }),
    ]);

    return {
      success: true,
      data: rows.map((row) => this.mapDocument(row)),
      meta: {
        total,
        page,
        per_page: perPage,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async findOne(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    return { success: true, data: this.mapDocument(row) };
  }

  async update(currentUser: CurrentUserI, id: string, dto: UpdateNotaDto) {
    const existing = await this.getNotaByTenant(currentUser.tenantId, id);
    if (!['DRAFT', 'READY', 'ERROR'].includes(existing.status)) {
      throw new BadRequestException(
        'Solo se puede editar notas en borrador/lista/error',
      );
    }

    const updated = await this.prismaService.$transaction(async (tx) => {
      if (dto.items) {
        await tx.electronicDocumentItem.deleteMany({
          where: { documentId: id },
        });
      }

      if (dto.num_doc_afectado || dto.tip_doc_afectado || dto.des_motivo) {
        await tx.electronicDocumentReference.deleteMany({
          where: { documentId: id },
        });
      }

      return tx.electronicDocument.update({
        where: { id },
        data: {
          customerId: dto.customer_id,
          issueDate: dto.issue_date ? new Date(dto.issue_date) : undefined,
          currency: dto.currency,
          mtoOperGravadas: dto.mto_oper_gravadas,
          mtoIgv: dto.mto_igv,
          valorVenta: dto.valor_venta,
          subTotal: dto.sub_total,
          total: dto.total,
          totalImpuestos: dto.mto_igv,
          note: dto.des_motivo,
          observations: dto.observations,
          payloadSnapshot: this.toJson(dto),
          items: dto.items
            ? {
                create: dto.items.map((item, index) =>
                  this.mapItemForCreate(item, index + 1),
                ),
              }
            : undefined,
          references:
            dto.num_doc_afectado || dto.tip_doc_afectado || dto.des_motivo
              ? {
                  create: {
                    refTypeCode: '01',
                    refDocTypeCode: dto.tip_doc_afectado ?? undefined,
                    refSerie: dto.num_doc_afectado?.split('-')[0] ?? undefined,
                    refCorrelativo:
                      dto.num_doc_afectado?.split('-')[1] ?? undefined,
                    description: dto.des_motivo ?? undefined,
                  },
                }
              : undefined,
          updatedById: currentUser.id,
        },
        include: {
          company: true,
          customer: true,
          items: true,
          references: true,
        },
      });
    });

    return {
      success: true,
      message: 'Nota actualizada correctamente',
      data: this.mapDocument(updated),
    };
  }

  async remove(currentUser: CurrentUserI, id: string) {
    const existing = await this.getNotaByTenant(currentUser.tenantId, id);
    if (['SENT', 'ACCEPTED'].includes(existing.status)) {
      throw new ConflictException('No se puede eliminar notas ya enviadas');
    }

    const row = await this.prismaService.electronicDocument.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        sunatStatus: 'NOT_SENT',
        updatedById: currentUser.id,
      },
      include: { company: true, customer: true, items: true, references: true },
    });

    return {
      success: true,
      message: 'Nota anulada correctamente',
      data: this.mapDocument(row),
    };
  }

  async sendSunat(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    const noteType = row.documentTypeCode as '07' | '08';
    const reference = row.references[0];
    if (!reference)
      throw new BadRequestException('La nota no tiene documento afectado');

    const customer = row.customerId
      ? await this.prismaService.customer.findUnique({
          where: { id: row.customerId },
        })
      : null;
    const payload = this.buildLycetNotePayload(
      row,
      customer,
      noteType,
      reference,
    );
    const result = await this.lycetService.sendNote(payload);
    const resultData = this.asRecord(result.data);
    const sunatResponse = this.asRecord(resultData.sunatResponse);
    const cdrResponse = this.asRecord(sunatResponse.cdrResponse);
    const cdrCode = this.asString(cdrResponse.code);
    const cdrDescription = this.asString(cdrResponse.description);
    const isAccepted = sunatResponse.success === true && cdrCode === '0';

    const xml = this.asString(resultData.xml) ?? '';
    const cdrZip = this.asString(sunatResponse.cdrZip) ?? '';
    const objectPrefix = `documents/${row.companyId}/${row.id}`;
    let xmlObjectKey: string | undefined;
    let cdrObjectKey: string | undefined;

    if (xml) {
      xmlObjectKey = `${objectPrefix}/nota-${row.serie}-${row.correlativo}.xml`;
      await this.minioService.uploadObject(
        xmlObjectKey,
        Buffer.from(xml, 'utf8'),
        'application/xml',
      );
    }

    if (cdrZip) {
      cdrObjectKey = `${objectPrefix}/cdr-${row.serie}-${row.correlativo}.zip`;
      await this.minioService.uploadObject(
        cdrObjectKey,
        Buffer.from(cdrZip, 'base64'),
        'application/zip',
      );
    }

    await this.prismaService.electronicDocument.update({
      where: { id: row.id },
      data: {
        status: isAccepted ? 'ACCEPTED' : 'ERROR',
        sunatStatus: isAccepted ? 'ACCEPTED' : 'ERROR',
        sunatCode: cdrCode,
        sunatMessage:
          cdrDescription ?? JSON.stringify(sunatResponse.error ?? null),
        hash: this.asString(resultData.hash),
        xmlObjectKey,
        cdrObjectKey,
        payloadSnapshot: this.toJson({
          sent_payload: payload,
          lycet_response: resultData,
        }),
        updatedById: currentUser.id,
      },
    });

    const refreshed = await this.getNotaByTenant(currentUser.tenantId, id);
    return {
      success: true,
      message: isAccepted
        ? 'Nota enviada y aceptada por SUNAT'
        : 'Nota enviada con observaciones/error de SUNAT',
      data: this.mapDocument(refreshed),
      lycet: result,
    };
  }

  async checkStatus(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    const result = await this.lycetService.getInvoiceStatus({
      tipo: row.documentTypeCode,
      serie: row.serie,
      numero: row.correlativo,
      ruc: row.company.ruc,
    });

    const data = this.asRecord(result.data);
    const cdrResponse = this.asRecord(data.cdrResponse);
    const cdrCode = this.asString(cdrResponse.code);
    const cdrDescription = this.asString(cdrResponse.description);
    const accepted = cdrCode === '0';

    await this.prismaService.electronicDocument.update({
      where: { id: row.id },
      data: {
        status: accepted ? 'ACCEPTED' : 'ERROR',
        sunatStatus: accepted ? 'ACCEPTED' : 'ERROR',
        sunatCode: cdrCode,
        sunatMessage: cdrDescription ?? JSON.stringify(data.error ?? null),
        updatedById: currentUser.id,
      },
    });

    const refreshed = await this.getNotaByTenant(currentUser.tenantId, id);
    return {
      success: true,
      message: 'Estado de SUNAT consultado correctamente',
      data: this.mapDocument(refreshed),
      lycet: result,
    };
  }

  async generatePdf(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    const customer = row.customerId
      ? await this.prismaService.customer.findUnique({
          where: { id: row.customerId },
        })
      : null;
    const noteType = row.documentTypeCode as '07' | '08';
    const reference = row.references[0];
    if (!reference)
      throw new BadRequestException('La nota no tiene documento afectado');

    const payload = this.buildLycetNotePayload(
      row,
      customer,
      noteType,
      reference,
    );
    const pdfResult = await this.lycetService.generateNotePdf(payload);
    const pdfBase64 = this.asString(pdfResult.data_base64);
    if (!pdfBase64)
      throw new BadRequestException('Lycet no retornó un PDF válido');

    const objectKey = `documents/${row.companyId}/${row.id}/nota-${row.serie}-${row.correlativo}.pdf`;
    await this.minioService.uploadObject(
      objectKey,
      Buffer.from(pdfBase64, 'base64'),
      'application/pdf',
    );

    await this.prismaService.electronicDocument.update({
      where: { id: row.id },
      data: { pdfObjectKey: objectKey, updatedById: currentUser.id },
    });

    const refreshed = await this.getNotaByTenant(currentUser.tenantId, id);
    return {
      success: true,
      message: 'PDF generado y almacenado correctamente',
      data: this.mapDocument(refreshed),
      lycet: pdfResult,
    };
  }

  async downloadPdf(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    if (!row.pdfObjectKey)
      throw new NotFoundException('La nota no tiene PDF almacenado');
    const buffer = await this.minioService.getObjectBuffer(row.pdfObjectKey);
    return {
      success: true,
      data: {
        file_name: `nota-${row.serie}-${row.correlativo}.pdf`,
        mime_type: 'application/pdf',
        base64: buffer.toString('base64'),
      },
    };
  }

  async downloadXml(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    if (!row.xmlObjectKey)
      throw new NotFoundException('La nota no tiene XML almacenado');
    const buffer = await this.minioService.getObjectBuffer(row.xmlObjectKey);
    return {
      success: true,
      data: {
        file_name: `nota-${row.serie}-${row.correlativo}.xml`,
        mime_type: 'application/xml',
        base64: buffer.toString('base64'),
      },
    };
  }

  async downloadCdr(currentUser: CurrentUserI, id: string) {
    const row = await this.getNotaByTenant(currentUser.tenantId, id);
    if (!row.cdrObjectKey)
      throw new NotFoundException('La nota no tiene CDR almacenado');
    const buffer = await this.minioService.getObjectBuffer(row.cdrObjectKey);
    return {
      success: true,
      data: {
        file_name: `cdr-${row.serie}-${row.correlativo}.zip`,
        mime_type: 'application/zip',
        base64: buffer.toString('base64'),
      },
    };
  }

  private async getNotaByTenant(tenantId: string, id: string) {
    const row = await this.prismaService.electronicDocument.findFirst({
      where: {
        id,
        kind: { in: ['CREDIT_NOTE', 'DEBIT_NOTE'] },
        company: { tenantId },
      },
      include: { company: true, customer: true, items: true, references: true },
    });
    if (!row) throw new NotFoundException('Nota no encontrada');
    return row;
  }

  private async ensureBranchAndCompanyTenant(
    tenantId: string,
    companyId: string,
    branchId: string,
  ) {
    const branch = await this.prismaService.branch.findFirst({
      where: { id: branchId, companyId, company: { tenantId } },
    });
    if (!branch)
      throw new NotFoundException('Sucursal no encontrada para la empresa');
  }

  private async ensureCustomerTenant(
    tenantId: string,
    customerId: string,
    companyId: string,
  ) {
    const customer = await this.prismaService.customer.findFirst({
      where: { id: customerId, companyId, company: { tenantId } },
    });
    if (!customer)
      throw new NotFoundException('Cliente no encontrado para la empresa');
  }

  private mapItemForCreate(item: CreateNotaItemDto, lineNumber: number) {
    return {
      lineNumber,
      description: item.descripcion,
      unitCode: item.unidad,
      quantity: item.cantidad,
      unitValue: item.mto_valor_unitario,
      unitPrice: item.mto_precio_unitario,
      taxAffectationCode: item.tip_afe_igv,
      taxBase: item.mto_valor_venta,
      igvAmount: item.igv,
      totalTaxes: item.total_impuestos,
      totalValue: item.mto_valor_venta,
      totalAmount: item.mto_valor_venta + item.total_impuestos,
    };
  }

  private buildLycetNotePayload(
    row: Awaited<ReturnType<NotasService['getNotaByTenant']>>,
    customer: {
      documentType: string;
      documentNumber: string;
      legalName: string;
    } | null,
    noteType: '07' | '08',
    reference: {
      refDocTypeCode: string | null;
      refSerie: string | null;
      refCorrelativo: string | null;
      description: string | null;
    },
  ) {
    return {
      tipoDoc: noteType,
      ublVersion: '2.1',
      tipoOperacion: '0101',
      serie: row.serie,
      correlativo: row.correlativo,
      codMotivo:
        row.payloadSnapshot &&
        typeof row.payloadSnapshot === 'object' &&
        row.payloadSnapshot !== null &&
        'cod_motivo' in row.payloadSnapshot
          ? String((row.payloadSnapshot as Record<string, unknown>).cod_motivo)
          : '01',
      desMotivo: reference.description ?? row.note ?? 'AJUSTE',
      tipDocAfectado: reference.refDocTypeCode ?? '01',
      numDocfectado: `${reference.refSerie ?? ''}-${reference.refCorrelativo ?? ''}`,
      fechaEmision: this.formatDateForLycet(row.issueDate),
      tipoMoneda: row.currency,
      client: customer
        ? {
            tipoDoc: customer.documentType,
            numDoc: customer.documentNumber,
            rznSocial: customer.legalName,
          }
        : {
            tipoDoc: '0',
            numDoc: '00000000',
            rznSocial: 'CLIENTE VARIOS',
          },
      company: {
        ruc: row.company.ruc,
        razonSocial: row.company.legalName,
        nombreComercial: row.company.tradeName ?? undefined,
        address: {
          direccion: row.company.fiscalAddress,
          distrito: row.company.district ?? undefined,
          provincia: row.company.province ?? undefined,
          departamento: row.company.department ?? undefined,
          ubigueo: row.company.ubigeo,
        },
      },
      mtoOperGravadas: Number(row.mtoOperGravadas),
      mtoIGV: Number(row.mtoIgv),
      valorVenta: Number(row.valorVenta),
      subTotal: Number(row.subTotal),
      mtoImpVenta: Number(row.total),
      details: row.items.map((item) => ({
        descripcion: item.description,
        cantidad: Number(item.quantity),
        unidad: item.unitCode,
        mtoValorUnitario: Number(item.unitValue),
        mtoValorVenta: Number(item.totalValue),
        mtoPrecioUnitario: Number(item.unitPrice),
        igv: Number(item.igvAmount),
        tipAfeIgv: item.taxAffectationCode,
        totalImpuestos: Number(item.totalTaxes),
        mtoBaseIgv: Number(item.taxBase),
        porcentajeIgv: 18,
      })),
      legends: [{ code: '1000', value: 'CIENTO DIECIOCHO CON 00/100 SOLES' }],
    };
  }

  private mapDocument(
    document: Awaited<ReturnType<NotasService['getNotaByTenant']>>,
  ) {
    return {
      id: document.id,
      company_id: document.companyId,
      branch_id: document.branchId,
      customer_id: document.customerId,
      kind: document.kind,
      note_type: document.documentTypeCode,
      status: document.status,
      sunat_status: document.sunatStatus,
      serie: document.serie,
      correlativo: document.correlativo,
      full_number: `${document.serie}-${document.correlativo}`,
      issue_date: document.issueDate,
      currency: document.currency,
      mto_oper_gravadas: Number(document.mtoOperGravadas),
      mto_igv: Number(document.mtoIgv),
      valor_venta: Number(document.valorVenta),
      sub_total: Number(document.subTotal),
      total: Number(document.total),
      sunat_code: document.sunatCode,
      sunat_message: document.sunatMessage,
      hash: document.hash,
      xml_object_key: document.xmlObjectKey,
      pdf_object_key: document.pdfObjectKey,
      cdr_object_key: document.cdrObjectKey,
      reference: document.references[0]
        ? {
            ref_doc_type_code: document.references[0].refDocTypeCode,
            ref_serie: document.references[0].refSerie,
            ref_correlativo: document.references[0].refCorrelativo,
            description: document.references[0].description,
          }
        : null,
      customer: document.customer
        ? {
            id: document.customer.id,
            legal_name: document.customer.legalName,
            document_type: document.customer.documentType,
            document_number: document.customer.documentNumber,
          }
        : null,
      items: document.items.map((item) => ({
        id: item.id,
        line_number: item.lineNumber,
        description: item.description,
        quantity: Number(item.quantity),
        unit_code: item.unitCode,
        unit_value: Number(item.unitValue),
        unit_price: Number(item.unitPrice),
        igv: Number(item.igvAmount),
        total_taxes: Number(item.totalTaxes),
        total_amount: Number(item.totalAmount),
      })),
      created_at: document.createdAt,
      updated_at: document.updatedAt,
    };
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (typeof value === 'object' && value !== null)
      return value as Record<string, unknown>;
    return {};
  }

  private asString(value: unknown): string | null {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean')
      return String(value);
    return null;
  }

  private formatDateForLycet(date: Date) {
    const peruOffsetMs = 5 * 60 * 60 * 1000;
    const peruDate = new Date(date.getTime() - peruOffsetMs);
    const iso = peruDate.toISOString().replace(/\.\d{3}Z$/, '');
    return `${iso}-05:00`;
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }
}
