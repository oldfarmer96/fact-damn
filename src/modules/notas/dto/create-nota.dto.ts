import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

class CreateNotaItemDto {
  @IsString()
  descripcion!: string;

  @IsString()
  unidad!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0.000001)
  cantidad!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  mto_valor_unitario!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  mto_precio_unitario!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mto_valor_venta!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  igv!: number;

  @IsString()
  tip_afe_igv!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  total_impuestos!: number;
}

export class CreateNotaDto {
  @IsUUID()
  company_id!: string;

  @IsUUID()
  branch_id!: string;

  @IsOptional()
  @IsUUID()
  customer_id?: string;

  @IsIn(['07', '08'])
  note_type!: '07' | '08';

  @IsString()
  cod_motivo!: string;

  @IsString()
  des_motivo!: string;

  @IsString()
  tip_doc_afectado!: string;

  @IsString()
  num_doc_afectado!: string;

  @IsString()
  affected_document_id!: string;

  @IsOptional()
  @IsIn(['PEN', 'USD', 'EUR'])
  currency?: 'PEN' | 'USD' | 'EUR';

  @IsOptional()
  @IsString()
  issue_date?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mto_oper_gravadas!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mto_igv!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  valor_venta!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sub_total!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  total!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateNotaItemDto)
  items!: CreateNotaItemDto[];

  @IsOptional()
  @IsString()
  observations?: string;
}

export { CreateNotaItemDto };
