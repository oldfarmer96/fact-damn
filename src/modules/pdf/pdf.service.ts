import { Injectable } from '@nestjs/common';

@Injectable()
export class PdfService {
  formats() {
    return {
      success: true,
      data: [
        {
          code: 'A4_CLASSIC',
          name: 'A4 Clasico',
          page_size: 'A4',
          orientation: 'portrait',
        },
        {
          code: 'A4_MODERN',
          name: 'A4 Moderno',
          page_size: 'A4',
          orientation: 'portrait',
        },
        {
          code: 'TICKET_80MM',
          name: 'Ticket 80mm',
          page_size: '80mm',
          orientation: 'portrait',
        },
      ],
    };
  }
}
