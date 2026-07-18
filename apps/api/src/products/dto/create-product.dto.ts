import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class CreateProductDto {
  @IsString()
  sku: string;

  @IsString()
  name: string;

  @IsString()
  nameAm: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  vatRate?: number;

  @IsInt()
  @Min(0)
  stockQty: number;

  /** Outlet this product belongs to (a tenant can have several). */
  @IsString()
  outletId: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
