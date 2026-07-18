import { IsObject, IsOptional, IsString } from "class-validator";

export class AppendAuditDto {
  @IsString()
  eventType: string;

  @IsObject()
  @IsOptional()
  payload?: Record<string, unknown>;
}
