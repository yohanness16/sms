import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { PaymentMethod } from "@bunabiz/domain";

export class SaleLineDto {
  @IsString()
  productId: string;

  @IsInt()
  @Min(1)
  qty: number;
}

export class CreateSaleDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleLineDto)
  lines: SaleLineDto[];

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  /** Idempotency key when pushed from an offline client (prevents double-charge). */
  @IsOptional()
  @IsString()
  clientOpId?: string;

  /** Defaults to the caller's outlet when omitted. */
  @IsOptional()
  @IsString()
  outletId?: string;
}
