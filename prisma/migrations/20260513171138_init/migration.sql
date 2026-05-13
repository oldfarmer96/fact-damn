-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'LOCKED');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "EnvironmentMode" AS ENUM ('BETA', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('PEN', 'USD', 'EUR');

-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('INVOICE', 'RECEIPT', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DISPATCH_GUIDE', 'DAILY_SUMMARY', 'VOIDED_COMMUNICATION', 'RETENTION', 'PERCEPTION', 'SALES_NOTE', 'QUOTATION');

-- CreateEnum
CREATE TYPE "InternalDocumentStatus" AS ENUM ('DRAFT', 'READY', 'PENDING_SEND', 'SENT', 'ACCEPTED', 'OBSERVED', 'REJECTED', 'CANCELLED', 'VOIDED', 'ERROR');

-- CreateEnum
CREATE TYPE "SunatStatus" AS ENUM ('NOT_SENT', 'PENDING', 'ACCEPTED', 'OBSERVED', 'REJECTED', 'ERROR');

-- CreateEnum
CREATE TYPE "AffectedTaxType" AS ENUM ('IGV', 'ISC', 'ICBPER', 'IVAP', 'OTHER');

-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('PRODUCT', 'SERVICE');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('PERSON', 'COMPANY');

-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('CASH', 'CREDIT', 'TRANSFER', 'CARD', 'DIGITAL_WALLET', 'OTHER');

-- CreateEnum
CREATE TYPE "SubmissionChannel" AS ENUM ('SUNAT', 'OSE');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('CREATED', 'SENT', 'ACCEPTED', 'OBSERVED', 'REJECTED', 'ERROR');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WebhookStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED');

-- CreateEnum
CREATE TYPE "SalesNoteStatus" AS ENUM ('DRAFT', 'ISSUED', 'CONVERTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Tenant" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "fullName" VARCHAR(200) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" UUID NOT NULL,
    "code" VARCHAR(120) NOT NULL,
    "description" VARCHAR(255),

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "keyHash" VARCHAR(255) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "ruc" VARCHAR(11) NOT NULL,
    "legalName" VARCHAR(255) NOT NULL,
    "tradeName" VARCHAR(255),
    "fiscalAddress" VARCHAR(255) NOT NULL,
    "ubigeo" VARCHAR(6) NOT NULL,
    "district" VARCHAR(120),
    "province" VARCHAR(120),
    "department" VARCHAR(120),
    "email" VARCHAR(191),
    "phone" VARCHAR(30),
    "website" VARCHAR(191),
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "environmentMode" "EnvironmentMode" NOT NULL DEFAULT 'BETA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyCredential" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "solUser" VARCHAR(80) NOT NULL,
    "solPasswordEncrypted" VARCHAR(255) NOT NULL,
    "certificateObjectKey" VARCHAR(255) NOT NULL,
    "certificatePassEnc" VARCHAR(255) NOT NULL,
    "clientId" VARCHAR(120),
    "clientSecretEnc" VARCHAR(255),
    "feUrl" VARCHAR(255),
    "reUrl" VARCHAR(255),
    "guiaUrl" VARCHAR(255),
    "authUrl" VARCHAR(255),
    "apiUrl" VARCHAR(255),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "ubigeo" VARCHAR(6) NOT NULL,
    "district" VARCHAR(120),
    "province" VARCHAR(120),
    "department" VARCHAR(120),
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Correlative" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "documentKind" "DocumentKind" NOT NULL,
    "serie" VARCHAR(10) NOT NULL,
    "currentNumber" INTEGER NOT NULL DEFAULT 0,
    "padding" INTEGER NOT NULL DEFAULT 8,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Correlative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "customerType" "CustomerType" NOT NULL,
    "documentType" VARCHAR(2) NOT NULL,
    "documentNumber" VARCHAR(20) NOT NULL,
    "legalName" VARCHAR(255) NOT NULL,
    "tradeName" VARCHAR(255),
    "address" VARCHAR(255),
    "ubigeo" VARCHAR(6),
    "email" VARCHAR(191),
    "phone" VARCHAR(30),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "sku" VARCHAR(50) NOT NULL,
    "internalCode" VARCHAR(50),
    "itemType" "ItemType" NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "unitCode" VARCHAR(4) NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "unitValue" DECIMAL(14,6) NOT NULL,
    "unitPrice" DECIMAL(14,6) NOT NULL,
    "affectationIgvType" VARCHAR(2) NOT NULL,
    "igvPercent" DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    "iscPercent" DECIMAL(5,2),
    "icbperAmount" DECIMAL(10,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectronicDocument" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "customerId" UUID,
    "createdById" UUID,
    "updatedById" UUID,
    "kind" "DocumentKind" NOT NULL,
    "status" "InternalDocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "sunatStatus" "SunatStatus" NOT NULL DEFAULT 'NOT_SENT',
    "operationType" VARCHAR(4),
    "documentTypeCode" VARCHAR(2) NOT NULL,
    "serie" VARCHAR(10) NOT NULL,
    "correlativo" VARCHAR(20) NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3),
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "exchangeRate" DECIMAL(14,6),
    "mtoOperGravadas" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoOperExoneradas" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoOperInafectas" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoOperGratuitas" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoIgv" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoIsc" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mtoIcbper" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalImpuestos" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "valorVenta" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "subTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "observations" TEXT,
    "note" TEXT,
    "sunatTicket" VARCHAR(120),
    "sunatCode" VARCHAR(20),
    "sunatMessage" TEXT,
    "hash" VARCHAR(255),
    "qrValue" TEXT,
    "xmlObjectKey" VARCHAR(255),
    "pdfObjectKey" VARCHAR(255),
    "cdrObjectKey" VARCHAR(255),
    "payloadSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ElectronicDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectronicDocumentItem" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "productId" UUID,
    "lineNumber" INTEGER NOT NULL,
    "sku" VARCHAR(50),
    "description" VARCHAR(255) NOT NULL,
    "unitCode" VARCHAR(4) NOT NULL,
    "quantity" DECIMAL(14,6) NOT NULL,
    "unitValue" DECIMAL(14,6) NOT NULL,
    "unitPrice" DECIMAL(14,6) NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxAffectationCode" VARCHAR(2) NOT NULL,
    "taxBase" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igvAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "iscAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "icbperAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalTaxes" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "metadata" JSONB,

    CONSTRAINT "ElectronicDocumentItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectronicDocumentTax" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "taxType" "AffectedTaxType" NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "baseAmount" DECIMAL(14,2) NOT NULL,
    "percent" DECIMAL(8,4),
    "amount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "ElectronicDocumentTax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectronicDocumentReference" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "refTypeCode" VARCHAR(2) NOT NULL,
    "refDocTypeCode" VARCHAR(2),
    "refSerie" VARCHAR(10),
    "refCorrelativo" VARCHAR(20),
    "description" VARCHAR(255),

    CONSTRAINT "ElectronicDocumentReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SunatSubmission" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "channel" "SubmissionChannel" NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'CREATED',
    "requestId" VARCHAR(120),
    "ticket" VARCHAR(120),
    "cdrCode" VARCHAR(20),
    "cdrDescription" TEXT,
    "errorCode" VARCHAR(40),
    "errorMessage" TEXT,
    "rawRequest" JSONB,
    "rawResponse" JSONB,
    "retries" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SunatSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StorageObject" (
    "id" UUID NOT NULL,
    "companyId" UUID,
    "documentId" UUID,
    "bucket" VARCHAR(120) NOT NULL,
    "objectKey" VARCHAR(255) NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(120) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "checksumSha256" VARCHAR(128),
    "tag" VARCHAR(40),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StorageObject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "customerId" UUID,
    "status" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "serie" VARCHAR(10) NOT NULL,
    "correlativo" VARCHAR(20) NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3),
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "convertedDocId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" UUID NOT NULL,
    "quotationId" UUID NOT NULL,
    "productId" UUID,
    "lineNumber" INTEGER NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "quantity" DECIMAL(14,6) NOT NULL,
    "unitPrice" DECIMAL(14,6) NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "QuotationItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesNote" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "customerId" UUID,
    "status" "SalesNoteStatus" NOT NULL DEFAULT 'DRAFT',
    "serie" VARCHAR(10) NOT NULL,
    "correlativo" VARCHAR(20) NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "convertedDocId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesNoteItem" (
    "id" UUID NOT NULL,
    "salesNoteId" UUID NOT NULL,
    "productId" UUID,
    "lineNumber" INTEGER NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "quantity" DECIMAL(14,6) NOT NULL,
    "unitPrice" DECIMAL(14,6) NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "SalesNoteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "methodType" "PaymentMethodType" NOT NULL,
    "methodCode" VARCHAR(10),
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "amount" DECIMAL(14,2) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "reference" VARCHAR(120),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Webhook" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "targetUrl" VARCHAR(500) NOT NULL,
    "secretEncrypted" VARCHAR(255) NOT NULL,
    "status" "WebhookStatus" NOT NULL DEFAULT 'ACTIVE',
    "eventFilters" JSONB,
    "headers" JSONB,
    "timeoutMs" INTEGER NOT NULL DEFAULT 15000,
    "maxRetries" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Webhook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookDelivery" (
    "id" UUID NOT NULL,
    "webhookId" UUID NOT NULL,
    "eventName" VARCHAR(120) NOT NULL,
    "eventId" VARCHAR(120) NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "requestPayload" JSONB NOT NULL,
    "responseCode" INTEGER,
    "responseBody" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackgroundJob" (
    "id" UUID NOT NULL,
    "companyId" UUID,
    "type" VARCHAR(120) NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB,
    "result" JSONB,
    "errorMessage" TEXT,
    "retries" INTEGER NOT NULL DEFAULT 0,
    "runAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID,
    "action" VARCHAR(120) NOT NULL,
    "entity" VARCHAR(80) NOT NULL,
    "entityId" UUID,
    "ipAddress" VARCHAR(64),
    "userAgent" VARCHAR(300),
    "beforeData" JSONB,
    "afterData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_code_key" ON "Tenant"("code");

-- CreateIndex
CREATE INDEX "User_tenantId_status_idx" ON "User"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "User_tenantId_email_key" ON "User"("tenantId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Role_tenantId_name_key" ON "Role"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "ApiKey_tenantId_isActive_idx" ON "ApiKey"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ApiKey_tenantId_name_key" ON "ApiKey"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Company_tenantId_status_idx" ON "Company"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Company_tenantId_ruc_key" ON "Company"("tenantId", "ruc");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyCredential_companyId_key" ON "CompanyCredential"("companyId");

-- CreateIndex
CREATE INDEX "Branch_companyId_isActive_idx" ON "Branch"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_companyId_code_key" ON "Branch"("companyId", "code");

-- CreateIndex
CREATE INDEX "Correlative_companyId_documentKind_idx" ON "Correlative"("companyId", "documentKind");

-- CreateIndex
CREATE UNIQUE INDEX "Correlative_branchId_documentKind_serie_key" ON "Correlative"("branchId", "documentKind", "serie");

-- CreateIndex
CREATE INDEX "Customer_companyId_isActive_idx" ON "Customer"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_companyId_documentType_documentNumber_key" ON "Customer"("companyId", "documentType", "documentNumber");

-- CreateIndex
CREATE INDEX "Product_companyId_isActive_idx" ON "Product"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Product_companyId_sku_key" ON "Product"("companyId", "sku");

-- CreateIndex
CREATE INDEX "ElectronicDocument_companyId_kind_status_idx" ON "ElectronicDocument"("companyId", "kind", "status");

-- CreateIndex
CREATE INDEX "ElectronicDocument_companyId_sunatStatus_issueDate_idx" ON "ElectronicDocument"("companyId", "sunatStatus", "issueDate");

-- CreateIndex
CREATE INDEX "ElectronicDocument_branchId_issueDate_idx" ON "ElectronicDocument"("branchId", "issueDate");

-- CreateIndex
CREATE UNIQUE INDEX "ElectronicDocument_companyId_documentTypeCode_serie_correla_key" ON "ElectronicDocument"("companyId", "documentTypeCode", "serie", "correlativo");

-- CreateIndex
CREATE INDEX "ElectronicDocumentItem_productId_idx" ON "ElectronicDocumentItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "ElectronicDocumentItem_documentId_lineNumber_key" ON "ElectronicDocumentItem"("documentId", "lineNumber");

-- CreateIndex
CREATE INDEX "ElectronicDocumentTax_documentId_taxType_idx" ON "ElectronicDocumentTax"("documentId", "taxType");

-- CreateIndex
CREATE INDEX "ElectronicDocumentReference_documentId_refTypeCode_idx" ON "ElectronicDocumentReference"("documentId", "refTypeCode");

-- CreateIndex
CREATE INDEX "SunatSubmission_documentId_status_idx" ON "SunatSubmission"("documentId", "status");

-- CreateIndex
CREATE INDEX "SunatSubmission_ticket_idx" ON "SunatSubmission"("ticket");

-- CreateIndex
CREATE INDEX "StorageObject_companyId_tag_idx" ON "StorageObject"("companyId", "tag");

-- CreateIndex
CREATE INDEX "StorageObject_documentId_idx" ON "StorageObject"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "StorageObject_bucket_objectKey_key" ON "StorageObject"("bucket", "objectKey");

-- CreateIndex
CREATE INDEX "Quotation_companyId_status_issueDate_idx" ON "Quotation"("companyId", "status", "issueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_companyId_serie_correlativo_key" ON "Quotation"("companyId", "serie", "correlativo");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationItem_quotationId_lineNumber_key" ON "QuotationItem"("quotationId", "lineNumber");

-- CreateIndex
CREATE INDEX "SalesNote_companyId_status_issueDate_idx" ON "SalesNote"("companyId", "status", "issueDate");

-- CreateIndex
CREATE UNIQUE INDEX "SalesNote_companyId_serie_correlativo_key" ON "SalesNote"("companyId", "serie", "correlativo");

-- CreateIndex
CREATE UNIQUE INDEX "SalesNoteItem_salesNoteId_lineNumber_key" ON "SalesNoteItem"("salesNoteId", "lineNumber");

-- CreateIndex
CREATE INDEX "Payment_documentId_idx" ON "Payment"("documentId");

-- CreateIndex
CREATE INDEX "Webhook_companyId_status_idx" ON "Webhook"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Webhook_companyId_name_key" ON "Webhook"("companyId", "name");

-- CreateIndex
CREATE INDEX "WebhookDelivery_webhookId_status_idx" ON "WebhookDelivery"("webhookId", "status");

-- CreateIndex
CREATE INDEX "WebhookDelivery_eventId_idx" ON "WebhookDelivery"("eventId");

-- CreateIndex
CREATE INDEX "BackgroundJob_status_runAt_idx" ON "BackgroundJob"("status", "runAt");

-- CreateIndex
CREATE INDEX "BackgroundJob_companyId_type_idx" ON "BackgroundJob"("companyId", "type");

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_createdAt_idx" ON "AuditLog"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Role" ADD CONSTRAINT "Role_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyCredential" ADD CONSTRAINT "CompanyCredential_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correlative" ADD CONSTRAINT "Correlative_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correlative" ADD CONSTRAINT "Correlative_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocument" ADD CONSTRAINT "ElectronicDocument_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocument" ADD CONSTRAINT "ElectronicDocument_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocument" ADD CONSTRAINT "ElectronicDocument_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocument" ADD CONSTRAINT "ElectronicDocument_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocument" ADD CONSTRAINT "ElectronicDocument_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocumentItem" ADD CONSTRAINT "ElectronicDocumentItem_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocumentItem" ADD CONSTRAINT "ElectronicDocumentItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocumentTax" ADD CONSTRAINT "ElectronicDocumentTax_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectronicDocumentReference" ADD CONSTRAINT "ElectronicDocumentReference_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SunatSubmission" ADD CONSTRAINT "SunatSubmission_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorageObject" ADD CONSTRAINT "StorageObject_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorageObject" ADD CONSTRAINT "StorageObject_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesNote" ADD CONSTRAINT "SalesNote_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesNote" ADD CONSTRAINT "SalesNote_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesNote" ADD CONSTRAINT "SalesNote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesNoteItem" ADD CONSTRAINT "SalesNoteItem_salesNoteId_fkey" FOREIGN KEY ("salesNoteId") REFERENCES "SalesNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesNoteItem" ADD CONSTRAINT "SalesNoteItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ElectronicDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Webhook" ADD CONSTRAINT "Webhook_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebhookDelivery" ADD CONSTRAINT "WebhookDelivery_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "Webhook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackgroundJob" ADD CONSTRAINT "BackgroundJob_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
