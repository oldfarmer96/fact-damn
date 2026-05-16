import { Injectable } from '@nestjs/common';
import {
  LycetDocumentStatusQuery,
  LycetService,
  LycetSummaryStatusQuery,
} from '../../integrations/lycet/lycet.service';

@Injectable()
export class LycetGatewayService {
  constructor(private readonly lycetService: LycetService) {}

  sendInvoice(payload: Record<string, unknown>) {
    return this.lycetService.sendInvoice(payload);
  }

  invoiceStatus(query: LycetDocumentStatusQuery) {
    return this.lycetService.getInvoiceStatus(query);
  }

  invoiceXml(payload: Record<string, unknown>) {
    return this.lycetService.generateInvoiceXml(payload);
  }

  invoicePdf(payload: Record<string, unknown>) {
    return this.lycetService.generateInvoicePdf(payload);
  }

  sendNote(payload: Record<string, unknown>) {
    return this.lycetService.sendNote(payload);
  }

  summaryStatus(query: LycetSummaryStatusQuery) {
    return this.lycetService.getSummaryStatus(query);
  }
}
