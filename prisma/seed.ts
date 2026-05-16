import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import bcryptjs from 'bcryptjs';
import { Pool } from 'pg';
import {
  CompanyStatus,
  CurrencyCode,
  CustomerType,
  DocumentKind,
  EnvironmentMode,
  ItemType,
  Prisma,
  PrismaClient,
  UserStatus,
  WebhookStatus,
} from '../src/generated/prisma/client';
import { randomBytes } from 'crypto';

const connectionString = `${process.env.DATABASE_URL}`;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function encryptText(pwd: string) {
  const salt = await bcryptjs.genSalt(10);
  return await bcryptjs.hash(pwd, salt);
}

async function main() {
  const now = new Date();

  const tenant = await prisma.tenant.upsert({
    where: { code: 'default' },
    update: { name: 'Tenant Principal', status: CompanyStatus.ACTIVE },
    create: {
      code: 'default',
      name: 'Tenant Principal',
      status: CompanyStatus.ACTIVE,
    },
  });

  const permissions = [
    'auth.manage',
    'users.manage',
    'roles.manage',
    'companies.manage',
    'branches.manage',
    'correlatives.manage',
    'customers.manage',
    'products.manage',
    'documents.manage',
    'documents.send_sunat',
    'documents.status_sunat',
    'quotes.manage',
    'sales_notes.manage',
    'webhooks.manage',
    'dashboard.read',
    'jobs.manage',
    'audit.read',
  ];

  for (const code of permissions) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: {
        code,
        description: `Permission ${code}`,
      },
    });
  }

  const adminRole = await prisma.role.upsert({
    where: {
      tenantId_name: {
        tenantId: tenant.id,
        name: 'super_admin',
      },
    },
    update: { description: 'Administrador total del tenant' },
    create: {
      tenantId: tenant.id,
      name: 'super_admin',
      description: 'Administrador total del tenant',
    },
  });

  const operatorRole = await prisma.role.upsert({
    where: {
      tenantId_name: {
        tenantId: tenant.id,
        name: 'operator',
      },
    },
    update: { description: 'Operador de emision y consulta' },
    create: {
      tenantId: tenant.id,
      name: 'operator',
      description: 'Operador de emision y consulta',
    },
  });

  const allPerms = await prisma.permission.findMany();
  for (const p of allPerms) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRole.id,
          permissionId: p.id,
        },
      },
      update: {},
      create: {
        roleId: adminRole.id,
        permissionId: p.id,
      },
    });
  }

  for (const code of [
    'documents.manage',
    'documents.send_sunat',
    'documents.status_sunat',
    'customers.manage',
    'products.manage',
  ]) {
    const p = allPerms.find((x) => x.code === code);
    if (!p) continue;
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: operatorRole.id,
          permissionId: p.id,
        },
      },
      update: {},
      create: {
        roleId: operatorRole.id,
        permissionId: p.id,
      },
    });
  }

  const adminEmail = 'admin@lycet.local';
  const adminPassword = 'Admin123!';
  const adminPasswordHash = await encryptText(adminPassword);

  const adminUser = await prisma.user.upsert({
    where: {
      tenantId_email: {
        tenantId: tenant.id,
        email: adminEmail,
      },
    },
    update: {
      fullName: 'Administrador General',
      status: UserStatus.ACTIVE,
      passwordHash: adminPasswordHash,
      lastLoginAt: now,
    },
    create: {
      tenantId: tenant.id,
      email: adminEmail,
      fullName: 'Administrador General',
      status: UserStatus.ACTIVE,
      passwordHash: adminPasswordHash,
      lastLoginAt: now,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: adminUser.id,
        roleId: adminRole.id,
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: adminRole.id,
    },
  });

  const company = await prisma.company.upsert({
    where: {
      tenantId_ruc: {
        tenantId: tenant.id,
        ruc: '20123456789',
      },
    },
    update: {
      legalName: 'EMPRESA DEMO SAC',
      tradeName: 'EMPRESA DEMO',
      status: CompanyStatus.ACTIVE,
      environmentMode: EnvironmentMode.BETA,
    },
    create: {
      tenantId: tenant.id,
      ruc: '20123456789',
      legalName: 'EMPRESA DEMO SAC',
      tradeName: 'EMPRESA DEMO',
      fiscalAddress: 'Av. Demo 123 - Lima',
      ubigeo: '150101',
      district: 'Lima',
      province: 'Lima',
      department: 'Lima',
      email: 'facturacion@empresa-demo.pe',
      phone: '999999999',
      status: CompanyStatus.ACTIVE,
      environmentMode: EnvironmentMode.BETA,
    },
  });

  const branch = await prisma.branch.upsert({
    where: {
      companyId_code: {
        companyId: company.id,
        code: '0000',
      },
    },
    update: {
      name: 'Casa Matriz',
      isMain: true,
      isActive: true,
    },
    create: {
      companyId: company.id,
      code: '0000',
      name: 'Casa Matriz',
      address: 'Av. Demo 123 - Lima',
      ubigeo: '150101',
      district: 'Lima',
      province: 'Lima',
      department: 'Lima',
      isMain: true,
      isActive: true,
    },
  });

  await prisma.companyCredential.upsert({
    where: { companyId: company.id },
    update: {
      solUser: '20123456789MODDATOS',
      solPasswordEncrypted: await encryptText('moddatos'),
      certificateObjectKey: 'certificates/20123456789/cert.pem',
      certificatePassEnc: await encryptText('cert-demo-pass'),
      feUrl: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
      reUrl:
        'https://e-beta.sunat.gob.pe/ol-ti-itemision-otroscpe-gem-beta/billService',
      guiaUrl:
        'https://e-beta.sunat.gob.pe/ol-ti-itemision-guia-gem-beta/billService',
    },
    create: {
      companyId: company.id,
      solUser: '20123456789MODDATOS',
      solPasswordEncrypted: await encryptText('moddatos'),
      certificateObjectKey: 'certificates/20123456789/cert.pem',
      certificatePassEnc: await encryptText('cert-demo-pass'),
      feUrl: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
      reUrl:
        'https://e-beta.sunat.gob.pe/ol-ti-itemision-otroscpe-gem-beta/billService',
      guiaUrl:
        'https://e-beta.sunat.gob.pe/ol-ti-itemision-guia-gem-beta/billService',
    },
  });

  const correlatives = [
    { kind: DocumentKind.INVOICE, serie: 'F001' },
    { kind: DocumentKind.RECEIPT, serie: 'B001' },
    { kind: DocumentKind.CREDIT_NOTE, serie: 'FC01' },
    { kind: DocumentKind.DEBIT_NOTE, serie: 'FD01' },
    { kind: DocumentKind.DISPATCH_GUIDE, serie: 'T001' },
    { kind: DocumentKind.DAILY_SUMMARY, serie: 'RC01' },
    { kind: DocumentKind.VOIDED_COMMUNICATION, serie: 'RA01' },
  ];

  for (const c of correlatives) {
    await prisma.correlative.upsert({
      where: {
        branchId_documentKind_serie: {
          branchId: branch.id,
          documentKind: c.kind,
          serie: c.serie,
        },
      },
      update: {
        isActive: true,
      },
      create: {
        companyId: company.id,
        branchId: branch.id,
        documentKind: c.kind,
        serie: c.serie,
        currentNumber: 0,
        padding: 8,
        isActive: true,
      },
    });
  }

  const customer = await prisma.customer.upsert({
    where: {
      companyId_documentType_documentNumber: {
        companyId: company.id,
        documentType: '6',
        documentNumber: '20555555555',
      },
    },
    update: {
      legalName: 'CLIENTE DEMO SAC',
      isActive: true,
    },
    create: {
      companyId: company.id,
      customerType: CustomerType.COMPANY,
      documentType: '6',
      documentNumber: '20555555555',
      legalName: 'CLIENTE DEMO SAC',
      address: 'Jr. Cliente 456 - Lima',
      ubigeo: '150101',
      email: 'compras@cliente-demo.pe',
      phone: '988777666',
      isActive: true,
    },
  });

  await prisma.product.upsert({
    where: {
      companyId_sku: {
        companyId: company.id,
        sku: 'P001',
      },
    },
    update: {
      description: 'SERVICIO DE IMPLEMENTACION',
      unitValue: 100,
      unitPrice: 118,
      isActive: true,
    },
    create: {
      companyId: company.id,
      sku: 'P001',
      internalCode: 'SRV-001',
      itemType: ItemType.SERVICE,
      description: 'SERVICIO DE IMPLEMENTACION',
      unitCode: 'ZZ',
      currency: CurrencyCode.PEN,
      unitValue: 100,
      unitPrice: 118,
      affectationIgvType: '10',
      igvPercent: 18,
      isActive: true,
      metadata: {
        category: 'SERVICIOS',
      },
    },
  });

  await prisma.webhook.upsert({
    where: {
      companyId_name: {
        companyId: company.id,
        name: 'default-events',
      },
    },
    update: {
      status: WebhookStatus.ACTIVE,
      targetUrl: 'https://example.com/webhooks/facturacion',
    },
    create: {
      companyId: company.id,
      name: 'default-events',
      targetUrl: 'https://example.com/webhooks/facturacion',
      secretEncrypted: await encryptText(randomBytes(24).toString('hex')),
      status: WebhookStatus.ACTIVE,
      eventFilters: [
        'document.accepted',
        'document.rejected',
        'document.observed',
      ],
      headers: {
        'X-Source': 'lycet-api',
      },
      timeoutMs: 15000,
      maxRetries: 5,
    },
  });

  const apiKeyPlain = 'lycet_demo_key_change_me';
  await prisma.apiKey.upsert({
    where: {
      tenantId_name: {
        tenantId: tenant.id,
        name: 'default-integration',
      },
    },
    update: {
      keyHash: await encryptText(apiKeyPlain),
      isActive: true,
    },
    create: {
      tenantId: tenant.id,
      name: 'default-integration',
      keyHash: await encryptText(apiKeyPlain),
      isActive: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      tenantId: tenant.id,
      userId: adminUser.id,
      action: 'seed.initialized',
      entity: 'system',
      entityId: tenant.id,
      afterData: {
        tenantId: tenant.id,
        companyId: company.id,
        branchId: branch.id,
        customerId: customer.id,
      },
    },
  });

  console.log('Seed completed successfully');
  console.log(`Admin email: ${adminEmail}`);
  console.log(`Admin password (plain, change immediately): ${adminPassword}`);
  console.log(`API key (plain, rotate immediately): ${apiKeyPlain}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
