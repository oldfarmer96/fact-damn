import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { envSchema } from './config/env.config';
import configuration from './config/configuration';
import { PrismaModule } from './database/prisma/prisma.module';
import { RedisModule } from './integrations/redis/redis.module';
import { StorageModule } from './integrations/storage/storage.module';
import { HttpClientModule } from './integrations/http-client/http-client.module';
import { LycetModule } from './integrations/lycet/lycet.module';
import { SetupSystemModule } from './modules/setup-system/setup-system.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { BranchesModule } from './modules/branches/branches.module';
import { CorrelativesModule } from './modules/correlatives/correlatives.module';
import { CustomersModule } from './modules/customers/customers.module';
import { UbigeosModule } from './modules/ubigeos/ubigeos.module';
import { ConfigModule as ApiConfigModule } from './modules/config/config.module';
import { PdfModule } from './modules/pdf/pdf.module';
import { LycetGatewayModule } from './modules/lycet-gateway/lycet-gateway.module';
import { BoletasModule } from './modules/boletas/boletas.module';
import { FacturasModule } from './modules/facturas/facturas.module';
import { NotasModule } from './modules/notas/notas.module';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load: [configuration],
      validationSchema: envSchema,
    }),
    PrismaModule,
    RedisModule,
    StorageModule,
    HttpClientModule,
    LycetModule,
    SetupSystemModule,
    AuthModule,
    UsersModule,
    CompaniesModule,
    BranchesModule,
    CorrelativesModule,
    CustomersModule,
    UbigeosModule,
    ApiConfigModule,
    PdfModule,
    LycetGatewayModule,
    BoletasModule,
    FacturasModule,
    NotasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
