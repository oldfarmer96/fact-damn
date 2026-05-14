import { IsOptional, IsString } from 'class-validator';

export class InvoiceStatusQueryDto {
  @IsString()
  tipo!: string;

  @IsString()
  serie!: string;

  @IsString()
  numero!: string;

  @IsOptional()
  @IsString()
  ruc?: string;
}
