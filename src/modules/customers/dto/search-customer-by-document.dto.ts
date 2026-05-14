import { IsIn, IsString, Length, Matches } from 'class-validator';
import { DOCUMENT_TYPES } from './customer.constants';

export class SearchCustomerByDocumentDto {
  @IsString()
  @IsIn(DOCUMENT_TYPES)
  @Length(1, 2)
  document_type!: (typeof DOCUMENT_TYPES)[number];

  @IsString()
  @Length(8, 20)
  @Matches(/^[A-Za-z0-9]+$/)
  document_number!: string;
}
