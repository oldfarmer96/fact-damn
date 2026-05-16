import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateBoletaDto, CreateBoletaItemDto } from './dto/create-boleta.dto';
import { UpdateBoletaDto } from './dto/update-boleta.dto';
import { ListBoletasQueryDto } from './dto/list-boletas-query.dto';
import type { Prisma } from '../../generated/prisma/client';
import { LycetService } from '../../integrations/lycet/lycet.service';
import { MinioService } from '../../integrations/storage/minio.service';

@Injectable()
export class BoletasService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly lycetService: LycetService,
    private readonly minioService: MinioService,
  ) {}

  async create(currentUser: CurrentUserI, dto: CreateBoletaDto) {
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

    const correlative = await this.prismaService.correlative.findFirst({
      where: {
        companyId: dto.company_id,
        branchId: dto.branch_id,
        documentKind: 'RECEIPT',
        isActive: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (!correlative) {
      throw new NotFoundException(
        'No hay correlativo activo para boletas en la sucursal',
      );
    }

    const nextNumber = correlative.currentNumber + 1;
    const correlativo = String(nextNumber).padStart(correlative.padding, '0');

    const document = await this.prismaService.electronicDocument.create({
      data: {
        companyId: dto.company_id,
        branchId: dto.branch_id,
        customerId: dto.customer_id,
        createdById: currentUser.id,
        updatedById: currentUser.id,
        kind: 'RECEIPT',
        status: 'READY',
        sunatStatus: 'NOT_SENT',
        documentTypeCode: '03',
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
        payloadSnapshot: this.toJson({ draft_payload: dto }),
        items: {
          create: dto.items.map((item, index) =>
            this.mapItemForCreate(item, index + 1),
          ),
        },
      },
      include: {
        items: true,
      },
    });

    return {
      success: true,
      message: 'Boleta creada correctamente',
      data: this.mapDocument(document),
    };
  }

  async list(currentUser: CurrentUserI, query: ListBoletasQueryDto) {
    const page = query.page ?? 1;
    const perPage = query.per_page ?? 15;
    const skip = (page - 1) * perPage;

    const where: Prisma.ElectronicDocumentWhereInput = {
      kind: 'RECEIPT',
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
        include: { customer: true, items: true },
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
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);
    return { success: true, data: this.mapDocument(row) };
  }

  async update(currentUser: CurrentUserI, id: string, dto: UpdateBoletaDto) {
    const existing = await this.getBoletaByTenant(currentUser.tenantId, id);
    if (!['DRAFT', 'READY', 'ERROR'].includes(existing.status)) {
      throw new BadRequestException(
        'Solo se puede editar boletas en borrador/lista/error',
      );
    }

    if (dto.customer_id) {
      await this.ensureCustomerTenant(
        currentUser.tenantId,
        dto.customer_id,
        existing.companyId,
      );
    }

    const updated = await this.prismaService.$transaction(async (tx) => {
      await tx.electronicDocumentItem.deleteMany({ where: { documentId: id } });

      return tx.electronicDocument.update({
        where: { id },
        data: {
          customerId: dto.customer_id,
          updatedById: currentUser.id,
          issueDate: dto.issue_date ? new Date(dto.issue_date) : undefined,
          currency: dto.currency,
          mtoOperGravadas: dto.mto_oper_gravadas,
          mtoIgv: dto.mto_igv,
          valorVenta: dto.valor_venta,
          subTotal: dto.sub_total,
          total: dto.total,
          totalImpuestos: dto.mto_igv,
          observations: dto.observations,
          payloadSnapshot: this.toJson(dto),
          items: dto.items
            ? {
                create: dto.items.map((item, index) =>
                  this.mapItemForCreate(item, index + 1),
                ),
              }
            : undefined,
        },
        include: { items: true, customer: true },
      });
    });

    return {
      success: true,
      message: 'Boleta actualizada correctamente',
      data: this.mapDocument(updated),
    };
  }

  async remove(currentUser: CurrentUserI, id: string) {
    const existing = await this.getBoletaByTenant(currentUser.tenantId, id);
    if (['SENT', 'ACCEPTED'].includes(existing.status)) {
      throw new ConflictException('No se puede eliminar boletas ya enviadas');
    }

    const updated = await this.prismaService.electronicDocument.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        sunatStatus: 'NOT_SENT',
        updatedById: currentUser.id,
      },
      include: { items: true, customer: true },
    });

    return {
      success: true,
      message: 'Boleta anulada correctamente',
      data: this.mapDocument(updated),
    };
  }

  async sendSunat(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);
    if (!['READY', 'ERROR'].includes(row.status)) {
      throw new BadRequestException('La boleta no está lista para envío');
    }

    const [companyCredential, customer] = await Promise.all([
      this.prismaService.companyCredential.findUnique({
        where: { companyId: row.companyId },
      }),
      row.customerId
        ? this.prismaService.customer.findUnique({
            where: { id: row.customerId },
          })
        : Promise.resolve(null),
    ]);

    if (!companyCredential) {
      throw new BadRequestException(
        'No hay credenciales de empresa para emitir',
      );
    }

    const items =
      row.items.length > 0
        ? row.items
        : await this.prismaService.electronicDocumentItem.findMany({
            where: { documentId: row.id },
            orderBy: { lineNumber: 'asc' },
          });

    if (items.length === 0) {
      throw new BadRequestException(
        'La boleta no tiene items para enviar a SUNAT',
      );
    }

    const payload = {
      tipoDoc: '03',
      ublVersion: '2.1',
      tipoOperacion: '0101',
      serie: row.serie,
      correlativo: row.correlativo,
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
      details: items.map((item) => ({
        codProducto: item.sku ?? undefined,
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
      legends: [
        {
          code: '1000',
          value: 'CIENTO DIECIOCHO CON 00/100 SOLES',
        },
      ],
    };

    const result = await this.lycetService.sendInvoice(payload);
    const resultData = this.asRecord(result.data);
    const sunatResponse = this.asRecord(resultData.sunatResponse);
    const cdrResponse = this.asRecord(sunatResponse.cdrResponse);
    const cdrCode = this.asString(cdrResponse.code);
    const cdrDescription = this.asString(cdrResponse.description);
    const lycetHash = this.asString(resultData.hash);
    const isAccepted =
      sunatResponse.success === true && cdrCode !== null && cdrCode === '0';

    const xml = this.asString(resultData.xml) ?? '';
    const cdrZip =
      typeof sunatResponse.cdrZip === 'string' ? sunatResponse.cdrZip : '';

    const objectPrefix = `documents/${row.companyId}/${row.id}`;
    let xmlObjectKey: string | undefined;
    let cdrObjectKey: string | undefined;

    if (xml) {
      xmlObjectKey = `${objectPrefix}/boleta-${row.serie}-${row.correlativo}.xml`;
      const xmlBuffer = Buffer.from(xml, 'utf8');
      await this.minioService.uploadObject(
        xmlObjectKey,
        xmlBuffer,
        'application/xml',
      );
      await this.prismaService.storageObject.create({
        data: {
          companyId: row.companyId,
          documentId: row.id,
          bucket: this.minioService.getBucketName(),
          objectKey: xmlObjectKey,
          fileName: `boleta-${row.serie}-${row.correlativo}.xml`,
          mimeType: 'application/xml',
          sizeBytes: BigInt(xmlBuffer.length),
          tag: 'document_xml',
        },
      });
    }

    if (cdrZip) {
      cdrObjectKey = `${objectPrefix}/cdr-${row.serie}-${row.correlativo}.zip`;
      const cdrBuffer = Buffer.from(cdrZip, 'base64');
      await this.minioService.uploadObject(
        cdrObjectKey,
        cdrBuffer,
        'application/zip',
      );
      await this.prismaService.storageObject.create({
        data: {
          companyId: row.companyId,
          documentId: row.id,
          bucket: this.minioService.getBucketName(),
          objectKey: cdrObjectKey,
          fileName: `cdr-${row.serie}-${row.correlativo}.zip`,
          mimeType: 'application/zip',
          sizeBytes: BigInt(cdrBuffer.length),
          tag: 'document_cdr',
        },
      });
    }

    await this.prismaService.$transaction(async (tx) => {
      await tx.correlative.updateMany({
        where: {
          companyId: row.companyId,
          branchId: row.branchId,
          documentKind: 'RECEIPT',
          serie: row.serie,
          currentNumber: { lt: Number(row.correlativo) },
        },
        data: { currentNumber: Number(row.correlativo) },
      });

      await tx.sunatSubmission.create({
        data: {
          documentId: row.id,
          channel: 'SUNAT',
          status: isAccepted ? 'ACCEPTED' : 'ERROR',
          cdrCode,
          cdrDescription,
          rawRequest: this.toJson(payload),
          rawResponse: this.toJson(resultData),
          submittedAt: new Date(),
          resolvedAt: new Date(),
        },
      });

      await tx.electronicDocument.update({
        where: { id: row.id },
        data: {
          status: isAccepted ? 'ACCEPTED' : 'ERROR',
          sunatStatus: isAccepted ? 'ACCEPTED' : 'ERROR',
          sunatCode: cdrCode,
          sunatMessage:
            cdrDescription ?? JSON.stringify(sunatResponse.error ?? null),
          hash: lycetHash,
          xmlObjectKey,
          cdrObjectKey,
          payloadSnapshot: this.toJson({
            sent_payload: payload,
            lycet_response: resultData,
          }),
          updatedById: currentUser.id,
        },
      });
    });

    const refreshed = await this.getBoletaByTenant(currentUser.tenantId, id);
    return {
      success: true,
      message: isAccepted
        ? 'Boleta enviada y aceptada por SUNAT'
        : 'Boleta enviada con observaciones/error de SUNAT',
      data: this.mapDocument(refreshed),
      lycet: result,
    };
  }

  async checkStatus(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);

    try {
      const result = await this.lycetService.getInvoiceStatus({
        tipo: '03',
        serie: row.serie,
        numero: row.correlativo,
        ruc: row.company.ruc,
      });

      const data = this.asRecord(result.data);
      const cdrResponse = this.asRecord(data.cdrResponse);
      const cdrCode = this.asString(cdrResponse.code);
      const cdrDescription = this.asString(cdrResponse.description);
      const accepted = cdrCode !== null && cdrCode === '0';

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

      const refreshed = await this.getBoletaByTenant(currentUser.tenantId, id);
      return {
        success: true,
        message: 'Estado de SUNAT consultado correctamente',
        data: this.mapDocument(refreshed),
        lycet: result,
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      await this.prismaService.electronicDocument.update({
        where: { id: row.id },
        data: {
          status: 'PENDING_SEND',
          sunatStatus: 'PENDING',
          sunatMessage: `Consulta pendiente en beta: ${detail}`,
          updatedById: currentUser.id,
        },
      });

      const refreshed = await this.getBoletaByTenant(currentUser.tenantId, id);
      return {
        success: true,
        message: 'Consulta de estado no concluyente en entorno beta',
        data: this.mapDocument(refreshed),
      };
    }
  }

  async generatePdf(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);

    const [companyCredential, customer] = await Promise.all([
      this.prismaService.companyCredential.findUnique({
        where: { companyId: row.companyId },
      }),
      row.customerId
        ? this.prismaService.customer.findUnique({
            where: { id: row.customerId },
          })
        : Promise.resolve(null),
    ]);

    if (!companyCredential) {
      throw new BadRequestException(
        'No hay credenciales de empresa para generar PDF',
      );
    }

    const items =
      row.items.length > 0
        ? row.items
        : await this.prismaService.electronicDocumentItem.findMany({
            where: { documentId: row.id },
            orderBy: { lineNumber: 'asc' },
          });

    if (items.length === 0) {
      throw new BadRequestException(
        'La boleta no tiene items para generar PDF',
      );
    }

    const payload = this.buildLycetInvoicePayload(row, customer, items);
    const pdfResult = await this.lycetService.generateInvoicePdf(payload);

    const pdfBase64 = this.asString(pdfResult.data_base64);
    if (!pdfBase64) {
      throw new BadRequestException('Lycet no retornó un PDF válido');
    }

    const objectKey = `documents/${row.companyId}/${row.id}/boleta-${row.serie}-${row.correlativo}.pdf`;
    const fileName = `boleta-${row.serie}-${row.correlativo}.pdf`;
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    await this.minioService.uploadObject(
      objectKey,
      pdfBuffer,
      'application/pdf',
    );

    const existing = await this.prismaService.storageObject.findFirst({
      where: {
        bucket: this.minioService.getBucketName(),
        objectKey,
      },
    });

    if (existing) {
      await this.prismaService.storageObject.update({
        where: { id: existing.id },
        data: {
          fileName,
          mimeType: 'application/pdf',
          sizeBytes: BigInt(pdfBuffer.length),
          tag: 'document_pdf',
        },
      });
    } else {
      await this.prismaService.storageObject.create({
        data: {
          companyId: row.companyId,
          documentId: row.id,
          bucket: this.minioService.getBucketName(),
          objectKey,
          fileName,
          mimeType: 'application/pdf',
          sizeBytes: BigInt(pdfBuffer.length),
          tag: 'document_pdf',
        },
      });
    }

    await this.prismaService.electronicDocument.update({
      where: { id: row.id },
      data: {
        pdfObjectKey: objectKey,
        updatedById: currentUser.id,
      },
    });

    const refreshed = await this.getBoletaByTenant(currentUser.tenantId, id);
    return {
      success: true,
      message: 'PDF generado y almacenado correctamente',
      data: this.mapDocument(refreshed),
      lycet: pdfResult,
    };
  }

  async downloadPdf(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);

    if (!row.pdfObjectKey) {
      throw new NotFoundException('La boleta no tiene PDF almacenado');
    }

    const buffer = await this.minioService.getObjectBuffer(row.pdfObjectKey);
    return {
      success: true,
      data: {
        file_name: `boleta-${row.serie}-${row.correlativo}.pdf`,
        mime_type: 'application/pdf',
        base64: buffer.toString('base64'),
      },
    };
  }

  async downloadXml(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);

    if (!row.xmlObjectKey) {
      throw new NotFoundException('La boleta no tiene XML almacenado');
    }

    const buffer = await this.minioService.getObjectBuffer(row.xmlObjectKey);
    return {
      success: true,
      data: {
        file_name: `boleta-${row.serie}-${row.correlativo}.xml`,
        mime_type: 'application/xml',
        base64: buffer.toString('base64'),
      },
    };
  }

  async downloadCdr(currentUser: CurrentUserI, id: string) {
    const row = await this.getBoletaByTenant(currentUser.tenantId, id);

    if (!row.cdrObjectKey) {
      throw new NotFoundException('La boleta no tiene CDR almacenado');
    }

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

  private mapItemForCreate(item: CreateBoletaItemDto, lineNumber: number) {
    return {
      lineNumber,
      sku: item.cod_producto,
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

  private async getBoletaByTenant(tenantId: string, id: string) {
    const row = await this.prismaService.electronicDocument.findFirst({
      where: {
        id,
        kind: 'RECEIPT',
        company: { tenantId },
      },
      include: {
        company: true,
        customer: true,
        items: true,
      },
    });

    if (!row) {
      throw new NotFoundException('Boleta no encontrada');
    }

    return row;
  }

  private async ensureBranchAndCompanyTenant(
    tenantId: string,
    companyId: string,
    branchId: string,
  ) {
    const branch = await this.prismaService.branch.findFirst({
      where: {
        id: branchId,
        companyId,
        company: { tenantId },
      },
    });

    if (!branch) {
      throw new NotFoundException('Sucursal no encontrada para la empresa');
    }
  }

  private async ensureCustomerTenant(
    tenantId: string,
    customerId: string,
    companyId: string,
  ) {
    const customer = await this.prismaService.customer.findFirst({
      where: { id: customerId, companyId, company: { tenantId } },
    });

    if (!customer) {
      throw new NotFoundException('Cliente no encontrado para la empresa');
    }
  }

  private mapDocument(document: {
    id: string;
    companyId: string;
    branchId: string;
    customerId: string | null;
    status: string;
    sunatStatus: string;
    serie: string;
    correlativo: string;
    issueDate: Date;
    currency: string;
    mtoOperGravadas: Prisma.Decimal;
    mtoIgv: Prisma.Decimal;
    valorVenta: Prisma.Decimal;
    subTotal: Prisma.Decimal;
    total: Prisma.Decimal;
    sunatCode: string | null;
    sunatMessage: string | null;
    hash: string | null;
    xmlObjectKey: string | null;
    pdfObjectKey: string | null;
    cdrObjectKey: string | null;
    createdAt: Date;
    updatedAt: Date;
    items?: Array<{
      id: string;
      lineNumber: number;
      description: string;
      quantity: Prisma.Decimal;
      unitCode: string;
      unitValue: Prisma.Decimal;
      unitPrice: Prisma.Decimal;
      igvAmount: Prisma.Decimal;
      totalTaxes: Prisma.Decimal;
      totalAmount: Prisma.Decimal;
    }>;
    customer?: {
      id: string;
      legalName: string;
      documentType: string;
      documentNumber: string;
    } | null;
  }) {
    return {
      id: document.id,
      company_id: document.companyId,
      branch_id: document.branchId,
      customer_id: document.customerId,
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
      customer: document.customer
        ? {
            id: document.customer.id,
            legal_name: document.customer.legalName,
            document_type: document.customer.documentType,
            document_number: document.customer.documentNumber,
          }
        : null,
      items:
        document.items?.map((item) => ({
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
        })) ?? [],
      created_at: document.createdAt,
      updated_at: document.updatedAt,
    };
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (typeof value === 'object' && value !== null) {
      return value as Record<string, unknown>;
    }
    return {};
  }

  private asString(value: unknown): string | null {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return null;
  }

  private buildLycetInvoicePayload(
    row: Awaited<ReturnType<BoletasService['getBoletaByTenant']>>,
    customer: {
      documentType: string;
      documentNumber: string;
      legalName: string;
    } | null,
    items: Array<{
      sku: string | null;
      description: string;
      quantity: Prisma.Decimal;
      unitCode: string;
      unitValue: Prisma.Decimal;
      totalValue: Prisma.Decimal;
      unitPrice: Prisma.Decimal;
      igvAmount: Prisma.Decimal;
      taxAffectationCode: string;
      totalTaxes: Prisma.Decimal;
      taxBase: Prisma.Decimal;
    }>,
  ) {
    return {
      tipoDoc: '03',
      ublVersion: '2.1',
      tipoOperacion: '0101',
      serie: row.serie,
      correlativo: row.correlativo,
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
      details: items.map((item) => ({
        codProducto: item.sku ?? undefined,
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
      legends: [
        {
          code: '1000',
          value: 'CIENTO DIECIOCHO CON 00/100 SOLES',
        },
      ],
    };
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
