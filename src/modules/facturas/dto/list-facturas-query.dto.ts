import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class ListFacturasQueryDto {
  @IsOptional()
  @IsUUID()
  company_id?: string;

  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn([
    'DRAFT',
    'READY',
    'PENDING_SEND',
    'SENT',
    'ACCEPTED',
    'OBSERVED',
    'REJECTED',
    'CANCELLED',
    'VOIDED',
    'ERROR',
  ])
  status?: string;

  @IsOptional()
  @IsIn(['NOT_SENT', 'PENDING', 'ACCEPTED', 'OBSERVED', 'REJECTED', 'ERROR'])
  sunat_status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;
}
