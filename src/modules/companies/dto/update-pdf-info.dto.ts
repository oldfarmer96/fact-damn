import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdatePdfInfoDto {
  @IsOptional()
  @IsString()
  telefono_2?: string;

  @IsOptional()
  @IsString()
  whatsapp?: string;

  @IsOptional()
  @IsString()
  email_ventas?: string;

  @IsOptional()
  @IsString()
  email_soporte?: string;

  @IsOptional()
  @IsString()
  facebook?: string;

  @IsOptional()
  @IsString()
  instagram?: string;

  @IsOptional()
  @IsArray()
  cuentas_bancarias?: Record<string, unknown>[];

  @IsOptional()
  @IsArray()
  billeteras_digitales?: Record<string, unknown>[];

  @IsOptional()
  @IsString()
  mensaje_pdf?: string;

  @IsOptional()
  @IsString()
  terminos_condiciones_pdf?: string;

  @IsOptional()
  @IsString()
  politica_garantia?: string;

  @IsOptional()
  @IsBoolean()
  mostrar_cuentas_en_pdf?: boolean;

  @IsOptional()
  @IsBoolean()
  mostrar_billeteras_en_pdf?: boolean;

  @IsOptional()
  @IsBoolean()
  mostrar_redes_sociales_en_pdf?: boolean;

  @IsOptional()
  @IsBoolean()
  mostrar_contactos_adicionales_en_pdf?: boolean;
}
