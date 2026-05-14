import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { LycetGatewayService } from './lycet-gateway.service';
import { LycetDocumentPayloadDto } from './dto/lycet-document-payload.dto';
import { InvoiceStatusQueryDto } from './dto/invoice-status-query.dto';
import { SummaryStatusQueryDto } from './dto/summary-status-query.dto';

@Controller('lycet-gateway')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class LycetGatewayController {
  constructor(private readonly lycetGatewayService: LycetGatewayService) {}

  @Post('invoice/send')
  sendInvoice(@Body() dto: LycetDocumentPayloadDto) {
    return this.lycetGatewayService.sendInvoice(dto.payload);
  }

  @Get('invoice/status')
  invoiceStatus(@Query() query: InvoiceStatusQueryDto) {
    return this.lycetGatewayService.invoiceStatus(query);
  }

  @Post('invoice/xml')
  invoiceXml(@Body() dto: LycetDocumentPayloadDto) {
    return this.lycetGatewayService.invoiceXml(dto.payload);
  }

  @Post('invoice/pdf')
  invoicePdf(@Body() dto: LycetDocumentPayloadDto) {
    return this.lycetGatewayService.invoicePdf(dto.payload);
  }

  @Post('note/send')
  sendNote(@Body() dto: LycetDocumentPayloadDto) {
    return this.lycetGatewayService.sendNote(dto.payload);
  }

  @Get('summary/status')
  summaryStatus(@Query() query: SummaryStatusQueryDto) {
    return this.lycetGatewayService.summaryStatus(query);
  }
}
