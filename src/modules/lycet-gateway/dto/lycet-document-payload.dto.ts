import { IsObject } from 'class-validator';

export class LycetDocumentPayloadDto {
  @IsObject()
  payload!: Record<string, unknown>;
}
