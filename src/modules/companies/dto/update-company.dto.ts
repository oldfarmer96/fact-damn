import {
  IsBoolean,
  IsEmail,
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

export class UpdateCompanyDto {
  @IsOptional()
  @IsString()
  @Length(11, 11)
  @Matches(/^\d+$/)
  ruc?: string;

  @IsOptional()
  @IsString()
  razon_social?: string;

  @IsOptional()
  @IsString()
  nombre_comercial?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d+$/)
  ubigeo?: string;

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

  @IsOptional()
  @IsString()
  usuario_sol?: string;

  @IsOptional()
  @IsString()
  clave_sol?: string;

  @IsOptional()
  @IsString()
  certificado_password?: string;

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
