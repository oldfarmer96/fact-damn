import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateNotaItemDto } from './create-nota.dto';

export class UpdateNotaDto {
  @IsOptional()
  @IsUUID()
  customer_id?: string;

  @IsOptional()
  @IsIn(['07', '08'])
  note_type?: '07' | '08';

  @IsOptional()
  @IsString()
  cod_motivo?: string;

  @IsOptional()
  @IsString()
  des_motivo?: string;

  @IsOptional()
  @IsString()
  tip_doc_afectado?: string;

  @IsOptional()
  @IsString()
  num_doc_afectado?: string;

  @IsOptional()
  @IsString()
  affected_document_id?: string;

  @IsOptional()
  @IsIn(['PEN', 'USD', 'EUR'])
  currency?: 'PEN' | 'USD' | 'EUR';

  @IsOptional()
  @IsString()
  issue_date?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mto_oper_gravadas?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mto_igv?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  valor_venta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sub_total?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  total?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateNotaItemDto)
  items?: CreateNotaItemDto[];

  @IsOptional()
  @IsString()
  observations?: string;
}
