import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

function parseBooleanFormValue(value: unknown) {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
}

export class CreateCompanyCompleteDto {
  @IsString()
  @Length(11, 11)
  @Matches(/^\d+$/)
  ruc!: string;

  @IsString()
  @IsNotEmpty()
  razon_social!: string;

  @IsOptional()
  @IsString()
  nombre_comercial?: string;

  @IsString()
  @IsNotEmpty()
  direccion!: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^\d+$/)
  ubigeo!: string;

  @IsOptional()
  @IsString()
  distrito?: string;

  @IsOptional()
  @IsString()
  provincia?: string;

  @IsOptional()
  @IsString()
  departamento?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsString()
  @IsNotEmpty()
  usuario_sol!: string;

  @IsString()
  @IsNotEmpty()
  clave_sol!: string;

  @IsString()
  @IsNotEmpty()
  certificado_password!: string;

  @IsOptional()
  @Transform(({ value }) => parseBooleanFormValue(value))
  @IsBoolean()
  modo_produccion?: boolean;

  @IsOptional()
  @IsString()
  fe_url?: string;

  @IsOptional()
  @IsString()
  re_url?: string;

  @IsOptional()
  @IsString()
  guia_url?: string;
}
