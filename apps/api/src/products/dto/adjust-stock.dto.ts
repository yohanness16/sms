import { IsInt, IsOptional, IsString } from "class-validator";

export class AdjustStockDto {
  /** Signed delta: positive to add stock, negative to remove. */
  @IsInt()
  delta: number;

  @IsOptional()
  @IsString()
  reason?: string;
}
