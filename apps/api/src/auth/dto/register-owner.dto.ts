import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";

/** Self-serve tenant onboarding: creates a tenant, its first outlet, and an OWNER. */
export class RegisterOwnerDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  name: string;

  @IsString()
  tenantName: string;

  @IsString()
  tin: string;

  @IsOptional()
  @IsString()
  outletName?: string;

  @IsOptional()
  @IsString()
  locale?: string;
}
