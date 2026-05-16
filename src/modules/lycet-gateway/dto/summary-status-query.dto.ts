import { IsOptional, IsString } from 'class-validator';

export class SummaryStatusQueryDto {
  @IsString()
  ticket!: string;

  @IsOptional()
  @IsString()
  ruc?: string;
}
