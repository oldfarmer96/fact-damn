import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const DOCUMENT_KINDS = [
  'INVOICE',
  'RECEIPT',
  'CREDIT_NOTE',
  'DEBIT_NOTE',
  'DISPATCH_GUIDE',
  'DAILY_SUMMARY',
  'VOIDED_COMMUNICATION',
  'RETENTION',
  'PERCEPTION',
  'SALES_NOTE',
  'QUOTATION',
] as const;

export class CorrelativeInputDto {
  @IsString()
  @IsIn(DOCUMENT_KINDS)
  document_kind!: (typeof DOCUMENT_KINDS)[number];

  @IsString()
  serie!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  current_number?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  padding?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CreateCorrelativeBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CorrelativeInputDto)
  correlatives!: CorrelativeInputDto[];
}

export { DOCUMENT_KINDS };
