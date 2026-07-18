import { IsEnum, IsObject, IsString } from "class-validator";
import { SyncOpType } from "@bunabiz/domain";

export class SyncOpDto {
  /** Client-generated idempotency key (survives retries after a dropout). */
  @IsString()
  clientOpId: string;

  @IsEnum(SyncOpType)
  opType: SyncOpType;

  @IsString()
  clientTimestamp: string;

  @IsObject()
  payload: Record<string, unknown>;
}
