import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import type { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { CreateCompanyCompleteDto } from './dto/create-company-complete.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { ToggleProductionDto } from './dto/toggle-production.dto';
import { UpdatePdfInfoDto } from './dto/update-pdf-info.dto';
import { MinioService } from '../../integrations/storage/minio.service';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { ConfigService } from '@nestjs/config';
import { LycetService } from '../../integrations/lycet/lycet.service';
import { Prisma } from '../../generated/prisma/client';

interface UploadedFileI {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

type UploadInput = {
  certFile?: UploadedFileI;
  logoFile?: UploadedFileI;
  certPassword?: string;
};

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
    private readonly lycetService: LycetService,
  ) {}

  async list(currentUser: CurrentUserI) {
    const companies = await this.prismaService.company.findMany({
      where: { tenantId: currentUser.tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: companies.map((company) => this.mapCompany(company)),
    };
  }

  async findOne(currentUser: CurrentUserI, companyId: string) {
    const company = await this.getCompanyByTenant(
      currentUser.tenantId,
      companyId,
    );

    return {
      success: true,
      data: this.mapCompany(company),
    };
  }

  async createComplete(
    currentUser: CurrentUserI,
    dto: CreateCompanyCompleteDto,
    uploadInput?: UploadInput,
  ) {
    if (!uploadInput?.certFile) {
      throw new BadRequestException(
        'El certificado .pem es obligatorio en el registro completo',
      );
    }

    const isPemName = uploadInput.certFile.originalname
      .toLowerCase()
      .endsWith('.pem');
    if (!isPemName) {
      throw new BadRequestException(
        'Solo se permite certificado .pem en esta versión',
      );
    }

    const existingRuc = await this.prismaService.company.findFirst({
      where: {
        tenantId: currentUser.tenantId,
        ruc: dto.ruc,
      },
    });

    if (existingRuc) {
      throw new ConflictException('Ya existe una empresa con ese RUC');
    }

    const company = await this.prismaService.company.create({
      data: {
        tenantId: currentUser.tenantId,
        ruc: dto.ruc,
        legalName: dto.razon_social,
        tradeName: dto.nombre_comercial,
        fiscalAddress: dto.direccion,
        ubigeo: dto.ubigeo,
        district: dto.distrito,
        province: dto.provincia,
        department: dto.departamento,
        email: dto.email,
        phone: dto.telefono,
        status: 'ACTIVE',
        environmentMode: dto.modo_produccion ? 'PRODUCTION' : 'BETA',
      },
    });

    await this.prismaService.companyCredential.create({
      data: {
        companyId: company.id,
        solUser: dto.usuario_sol,
        solPasswordEncrypted: this.encryptValue(dto.clave_sol),
        certificateObjectKey: '',
        certificatePassEnc: this.encryptValue(dto.certificado_password),
        feUrl: dto.fe_url,
        reUrl: dto.re_url,
        guiaUrl: dto.guia_url,
      },
    });

    const certObjectKey = `companies/${company.ruc}/certificate/${Date.now()}-${uploadInput.certFile.originalname}`;
    await this.minioService.uploadObject(
      certObjectKey,
      uploadInput.certFile.buffer,
      uploadInput.certFile.mimetype || 'application/x-pem-file',
    );

    await this.prismaService.companyCredential.update({
      where: { companyId: company.id },
      data: {
        certificateObjectKey: certObjectKey,
        certificatePassEnc: this.encryptValue(
          uploadInput.certPassword || dto.certificado_password,
        ),
      },
    });

    await this.prismaService.storageObject.create({
      data: {
        companyId: company.id,
        bucket: this.minioService.getBucketName(),
        objectKey: certObjectKey,
        fileName: uploadInput.certFile.originalname,
        mimeType: uploadInput.certFile.mimetype || 'application/x-pem-file',
        sizeBytes: BigInt(uploadInput.certFile.size),
        checksumSha256: createHash('sha256')
          .update(uploadInput.certFile.buffer)
          .digest('hex'),
        tag: 'company_certificate',
      },
    });

    await this.lycetService.upsertCompanyConfiguration(company.ruc, {
      SOL_USER: dto.usuario_sol,
      SOL_PASS: dto.clave_sol,
      certificate: uploadInput.certFile.buffer.toString('base64'),
      FE_URL: dto.fe_url,
      RE_URL: dto.re_url,
      GUIA_URL: dto.guia_url,
    });

    if (uploadInput.logoFile) {
      const logoObjectKey = `companies/${company.ruc}/logo/${Date.now()}-${uploadInput.logoFile.originalname}`;

      await this.minioService.uploadObject(
        logoObjectKey,
        uploadInput.logoFile.buffer,
        uploadInput.logoFile.mimetype || 'image/png',
      );

      await this.prismaService.storageObject.create({
        data: {
          companyId: company.id,
          bucket: this.minioService.getBucketName(),
          objectKey: logoObjectKey,
          fileName: uploadInput.logoFile.originalname,
          mimeType: uploadInput.logoFile.mimetype || 'image/png',
          sizeBytes: BigInt(uploadInput.logoFile.size),
          checksumSha256: createHash('sha256')
            .update(uploadInput.logoFile.buffer)
            .digest('hex'),
          tag: 'company_logo',
        },
      });

      await this.lycetService.uploadCompanyLogo(
        company.ruc,
        uploadInput.logoFile.buffer.toString('base64'),
      );
    }

    return {
      success: true,
      message: 'Empresa creada correctamente',
      data: this.mapCompany(company),
    };
  }

  async update(
    currentUser: CurrentUserI,
    companyId: string,
    dto: UpdateCompanyDto,
    uploadInput?: UploadInput,
  ) {
    const company = await this.getCompanyByTenant(
      currentUser.tenantId,
      companyId,
    );

    if (dto.ruc && dto.ruc !== company.ruc) {
      const rucInUse = await this.prismaService.company.findFirst({
        where: {
          tenantId: currentUser.tenantId,
          ruc: dto.ruc,
          NOT: { id: companyId },
        },
      });
      if (rucInUse) {
        throw new ConflictException('Ya existe una empresa con ese RUC');
      }
    }

    if (
      uploadInput?.certFile &&
      uploadInput.certFile.mimetype !== 'application/x-pem-file'
    ) {
      const isPemName = uploadInput.certFile.originalname
        .toLowerCase()
        .endsWith('.pem');
      if (!isPemName) {
        throw new BadRequestException(
          'Solo se permite certificado .pem en esta versión',
        );
      }
    }

    const updatedCompany = await this.prismaService.company.update({
      where: { id: companyId },
      data: {
        ruc: dto.ruc,
        legalName: dto.razon_social,
        tradeName: dto.nombre_comercial,
        fiscalAddress: dto.direccion,
        ubigeo: dto.ubigeo,
        district: dto.distrito,
        province: dto.provincia,
        department: dto.departamento,
        email: dto.email,
        phone: dto.telefono,
        environmentMode:
          dto.modo_produccion === undefined
            ? undefined
            : dto.modo_produccion
              ? 'PRODUCTION'
              : 'BETA',
      },
    });

    const credentials = await this.prismaService.companyCredential.upsert({
      where: { companyId },
      update: {
        solUser: dto.usuario_sol,
        solPasswordEncrypted: dto.clave_sol
          ? this.encryptValue(dto.clave_sol)
          : undefined,
        certificatePassEnc: dto.certificado_password
          ? this.encryptValue(dto.certificado_password)
          : undefined,
        feUrl: dto.fe_url,
        reUrl: dto.re_url,
        guiaUrl: dto.guia_url,
      },
      create: {
        companyId,
        solUser: dto.usuario_sol || '',
        solPasswordEncrypted: this.encryptValue(dto.clave_sol || ''),
        certificateObjectKey: '',
        certificatePassEnc: this.encryptValue(dto.certificado_password || ''),
        feUrl: dto.fe_url,
        reUrl: dto.re_url,
        guiaUrl: dto.guia_url,
      },
    });

    let certBase64: string | undefined;
    if (uploadInput?.certFile) {
      const certObjectKey = `companies/${updatedCompany.ruc}/certificate/${Date.now()}-${uploadInput.certFile.originalname}`;
      await this.minioService.uploadObject(
        certObjectKey,
        uploadInput.certFile.buffer,
        uploadInput.certFile.mimetype || 'application/x-pem-file',
      );

      await this.prismaService.companyCredential.update({
        where: { companyId },
        data: {
          certificateObjectKey: certObjectKey,
          certificatePassEnc: uploadInput.certPassword
            ? this.encryptValue(uploadInput.certPassword)
            : credentials.certificatePassEnc,
        },
      });

      await this.prismaService.storageObject.create({
        data: {
          companyId,
          bucket: this.minioService.getBucketName(),
          objectKey: certObjectKey,
          fileName: uploadInput.certFile.originalname,
          mimeType: uploadInput.certFile.mimetype || 'application/x-pem-file',
          sizeBytes: BigInt(uploadInput.certFile.size),
          checksumSha256: createHash('sha256')
            .update(uploadInput.certFile.buffer)
            .digest('hex'),
          tag: 'company_certificate',
        },
      });

      certBase64 = uploadInput.certFile.buffer.toString('base64');
    } else if (credentials.certificateObjectKey) {
      const certBuffer = await this.minioService.getObjectBuffer(
        credentials.certificateObjectKey,
      );
      certBase64 = certBuffer.toString('base64');
    }

    if (
      certBase64 &&
      credentials.solUser &&
      credentials.solPasswordEncrypted &&
      credentials.certificatePassEnc
    ) {
      await this.lycetService.upsertCompanyConfiguration(updatedCompany.ruc, {
        SOL_USER: credentials.solUser,
        SOL_PASS: this.decryptValue(credentials.solPasswordEncrypted),
        certificate: certBase64,
        FE_URL: credentials.feUrl || undefined,
        RE_URL: credentials.reUrl || undefined,
        GUIA_URL: credentials.guiaUrl || undefined,
      });
    }

    if (uploadInput?.logoFile) {
      const logoObjectKey = `companies/${updatedCompany.ruc}/logo/${Date.now()}-${uploadInput.logoFile.originalname}`;

      await this.minioService.uploadObject(
        logoObjectKey,
        uploadInput.logoFile.buffer,
        uploadInput.logoFile.mimetype || 'image/png',
      );

      await this.prismaService.storageObject.create({
        data: {
          companyId,
          bucket: this.minioService.getBucketName(),
          objectKey: logoObjectKey,
          fileName: uploadInput.logoFile.originalname,
          mimeType: uploadInput.logoFile.mimetype || 'image/png',
          sizeBytes: BigInt(uploadInput.logoFile.size),
          checksumSha256: createHash('sha256')
            .update(uploadInput.logoFile.buffer)
            .digest('hex'),
          tag: 'company_logo',
        },
      });

      await this.lycetService.uploadCompanyLogo(
        updatedCompany.ruc,
        uploadInput.logoFile.buffer.toString('base64'),
      );
    }

    return {
      success: true,
      message: 'Empresa actualizada correctamente',
      data: this.mapCompany(updatedCompany),
    };
  }

  async uploadFiles(
    currentUser: CurrentUserI,
    companyId: string,
    uploadInput: UploadInput,
  ) {
    if (!uploadInput.certFile && !uploadInput.logoFile) {
      throw new BadRequestException('Debe enviar al menos un archivo');
    }

    return this.update(currentUser, companyId, {}, uploadInput);
  }

  async activate(currentUser: CurrentUserI, companyId: string) {
    const company = await this.getCompanyByTenant(
      currentUser.tenantId,
      companyId,
    );
    const lycetSync = await this.syncCompanyToLycet(company.id, company.ruc);

    const updated = await this.prismaService.company.update({
      where: { id: company.id },
      data: { status: 'ACTIVE' },
    });

    return {
      success: true,
      message: 'Empresa activada correctamente',
      data: this.mapCompany(updated),
      lycet_sync: lycetSync,
    };
  }

  async toggleProduction(
    currentUser: CurrentUserI,
    companyId: string,
    dto: ToggleProductionDto,
  ) {
    const company = await this.getCompanyByTenant(
      currentUser.tenantId,
      companyId,
    );

    const updated = await this.prismaService.company.update({
      where: { id: company.id },
      data: {
        environmentMode: dto.modo_produccion ? 'PRODUCTION' : 'BETA',
      },
    });

    return {
      success: true,
      message: 'Modo de producción actualizado correctamente',
      data: this.mapCompany(updated),
    };
  }

  async getPdfInfo(currentUser: CurrentUserI, companyId: string) {
    await this.getCompanyByTenant(currentUser.tenantId, companyId);
    const objectKey = this.getPdfInfoObjectKey(companyId);

    const config = await this.prismaService.storageObject.findUnique({
      where: {
        bucket_objectKey: {
          bucket: this.minioService.getBucketName(),
          objectKey,
        },
      },
    });

    return {
      success: true,
      data: config?.metadata || {},
    };
  }

  async updatePdfInfo(
    currentUser: CurrentUserI,
    companyId: string,
    dto: UpdatePdfInfoDto,
  ) {
    await this.getCompanyByTenant(currentUser.tenantId, companyId);
    const objectKey = this.getPdfInfoObjectKey(companyId);
    const bucket = this.minioService.getBucketName();
    const metadata = dto as unknown as Prisma.InputJsonValue;

    const existing = await this.prismaService.storageObject.findUnique({
      where: {
        bucket_objectKey: {
          bucket,
          objectKey,
        },
      },
    });

    if (existing) {
      await this.prismaService.storageObject.update({
        where: {
          bucket_objectKey: {
            bucket,
            objectKey,
          },
        },
        data: {
          metadata,
        },
      });
    } else {
      await this.prismaService.storageObject.create({
        data: {
          companyId,
          bucket,
          objectKey,
          fileName: 'pdf-info.json',
          mimeType: 'application/json',
          sizeBytes: BigInt(0),
          tag: 'company_pdf_info',
          metadata,
        },
      });
    }

    return {
      success: true,
      message: 'Configuración PDF actualizada',
      data: dto,
    };
  }

  async remove(currentUser: CurrentUserI, companyId: string) {
    const company = await this.getCompanyByTenant(
      currentUser.tenantId,
      companyId,
    );

    const updated = await this.prismaService.company.update({
      where: { id: company.id },
      data: { status: 'INACTIVE' },
    });

    const lycetSync = {
      company_deleted: false,
      company_error: null as string | null,
      cascade_expected: ['logo', 'certificate'],
    };

    try {
      await this.lycetService.deleteCompany(company.ruc);
      lycetSync.company_deleted = true;
    } catch (error) {
      lycetSync.company_error = this.formatReason(error);
    }

    return {
      success: true,
      message: 'Empresa desactivada correctamente',
      data: this.mapCompany(updated),
      lycet_sync: lycetSync,
    };
  }

  private async syncCompanyToLycet(companyId: string, ruc: string) {
    const credential = await this.prismaService.companyCredential.findUnique({
      where: { companyId },
    });

    if (!credential) {
      throw new BadRequestException(
        'No hay credenciales de empresa para sincronizar con Lycet',
      );
    }

    if (!credential.certificateObjectKey) {
      throw new BadRequestException(
        'No hay certificado .pem almacenado para esta empresa',
      );
    }

    const certBuffer = await this.minioService.getObjectBuffer(
      credential.certificateObjectKey,
    );

    await this.lycetService.upsertCompanyConfiguration(ruc, {
      SOL_USER: credential.solUser,
      SOL_PASS: this.decryptValue(credential.solPasswordEncrypted),
      certificate: certBuffer.toString('base64'),
      FE_URL: credential.feUrl || undefined,
      RE_URL: credential.reUrl || undefined,
      GUIA_URL: credential.guiaUrl || undefined,
    });

    const logo = await this.prismaService.storageObject.findFirst({
      where: {
        companyId,
        tag: 'company_logo',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (logo) {
      const logoBuffer = await this.minioService.getObjectBuffer(
        logo.objectKey,
      );
      await this.lycetService.uploadCompanyLogo(
        ruc,
        logoBuffer.toString('base64'),
      );
    }

    return {
      config_synced: true,
      logo_synced: !!logo,
    };
  }

  private async getCompanyByTenant(tenantId: string, companyId: string) {
    const company = await this.prismaService.company.findFirst({
      where: {
        id: companyId,
        tenantId,
      },
    });

    if (!company) {
      throw new NotFoundException('Empresa no encontrada');
    }

    return company;
  }

  private mapCompany(company: {
    id: string;
    ruc: string;
    legalName: string;
    tradeName: string | null;
    fiscalAddress: string;
    ubigeo: string;
    district: string | null;
    province: string | null;
    department: string | null;
    email: string | null;
    phone: string | null;
    status: string;
    environmentMode: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: company.id,
      ruc: company.ruc,
      razon_social: company.legalName,
      nombre_comercial: company.tradeName,
      direccion: company.fiscalAddress,
      ubigeo: company.ubigeo,
      distrito: company.district,
      provincia: company.province,
      departamento: company.department,
      email: company.email,
      telefono: company.phone,
      activo: company.status === 'ACTIVE',
      modo_produccion: company.environmentMode === 'PRODUCTION',
      created_at: company.createdAt,
      updated_at: company.updatedAt,
    };
  }

  private getPdfInfoObjectKey(companyId: string) {
    return `companies/${companyId}/pdf-info.json`;
  }

  private encryptValue(value: string) {
    const key = this.getEncryptionKey();
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-cbc', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
  }

  private decryptValue(value: string) {
    const [ivHex, encryptedHex] = value.split(':');
    if (!ivHex || !encryptedHex) {
      throw new BadRequestException('Formato de credencial inválido');
    }

    const key = this.getEncryptionKey();
    const decipher = createDecipheriv(
      'aes-256-cbc',
      key,
      Buffer.from(ivHex, 'hex'),
    );
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }

  private getEncryptionKey() {
    const rawKey = this.configService.getOrThrow<string>('APP_ENCRYPTION_KEY');
    const hash = createHash('sha256').update(rawKey).digest();
    return hash.subarray(0, 32);
  }

  private formatReason(reason: unknown) {
    if (reason instanceof Error) {
      return reason.message;
    }

    if (typeof reason === 'object' && reason !== null && 'message' in reason) {
      return String(reason.message);
    }

    return String(reason);
  }
}
