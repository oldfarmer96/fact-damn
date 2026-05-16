import { Controller, Get, UseGuards } from '@nestjs/common';
import { PdfService } from './pdf.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('pdf')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class PdfController {
  constructor(private readonly pdfService: PdfService) {}

  @Get('formats')
  formats() {
    return this.pdfService.formats();
  }
}
