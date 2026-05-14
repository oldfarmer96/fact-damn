import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateCorrelativeDto {
  @IsOptional()
  @IsString()
  serie?: string;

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
