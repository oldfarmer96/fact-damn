import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { CUSTOMER_TYPES, DOCUMENT_TYPES } from './customer.constants';

export class UpdateCustomerDto {
  @IsOptional()
  @IsString()
  @IsIn(CUSTOMER_TYPES)
  customer_type?: (typeof CUSTOMER_TYPES)[number];

  @IsOptional()
  @IsString()
  @IsIn(DOCUMENT_TYPES)
  @Length(1, 2)
  document_type?: (typeof DOCUMENT_TYPES)[number];

  @IsOptional()
  @IsString()
  @Length(8, 20)
  @Matches(/^[A-Za-z0-9]+$/)
  document_number?: string;

  @IsOptional()
  @IsString()
  legal_name?: string;

  @IsOptional()
  @IsString()
  trade_name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d+$/)
  ubigeo?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @Length(6, 30)
  phone?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
