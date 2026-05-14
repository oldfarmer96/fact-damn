import { IsOptional, IsString, Length } from 'class-validator';

export class UbigeoProvinceQueryDto {
  @IsString()
  region!: string;
}

export class UbigeoDistrictQueryDto {
  @IsString()
  region!: string;

  @IsString()
  province!: string;
}

export class UbigeoSearchQueryDto {
  @IsString()
  @Length(2, 120)
  q!: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  province?: string;
}
