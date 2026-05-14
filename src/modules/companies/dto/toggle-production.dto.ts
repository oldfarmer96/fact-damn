import { IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

function parseBooleanFormValue(value: unknown) {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
}

export class ToggleProductionDto {
  @Transform(({ value }) => parseBooleanFormValue(value))
  @IsBoolean()
  modo_produccion!: boolean;
}
