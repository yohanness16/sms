import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { User, UserRole, JwtPayload } from "@bunabiz/domain";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterOwnerDto } from "./dto/register-owner.dto";

export type SafeUser = Omit<User, "passwordHash">;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private async resolveTenantId(dto: {
    tenantId?: string;
    tin?: string;
  }): Promise<string> {
    if (dto.tenantId) return dto.tenantId;
    if (dto.tin) {
      const tenant = await this.prisma.client.tenant.findUnique({
        where: { tin: dto.tin },
      });
      if (!tenant) throw new UnauthorizedException("Unknown tenant TIN");
      return tenant.id;
    }
    throw new BadRequestException("Provide tenantId or tin");
  }

  async validateUser(
    tenantId: string,
    email: string,
    password: string,
  ): Promise<SafeUser> {
    const user = await this.prisma.withTenant(tenantId, (tx) =>
      tx.user.findUnique({ where: { email } }),
    );
    if (!user) throw new UnauthorizedException("Invalid credentials");
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException("Invalid credentials");
    const { passwordHash, ...safe } = user;
    return safe;
  }

  async login(dto: LoginDto) {
    const tenantId = await this.resolveTenantId(dto);
    const user = await this.validateUser(tenantId, dto.email, dto.password);
    const access_token = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      outletId: user.outletId ?? undefined,
    });
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      outletId: user.outletId ?? undefined,
    };
    return { access_token, user: payload };
  }

  async registerOwner(dto: RegisterOwnerDto) {
    const existing = await this.prisma.client.tenant.findUnique({
      where: { tin: dto.tin },
    });
    if (existing) {
      throw new ConflictException("A tenant with this TIN already exists");
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const tenant = await this.prisma.client.tenant.create({
      data: {
        name: dto.tenantName,
        tin: dto.tin,
        locale: dto.locale ?? "am",
      },
    });

    // Outlet and User live under RLS, so create them inside the tenant scope.
    const { user, outlet } = await this.prisma.withTenant(
      tenant.id,
      async (tx) => {
        const outlet = await tx.outlet.create({
          data: { tenantId: tenant.id, name: dto.outletName ?? "Main Branch" },
        });
        const user = await tx.user.create({
          data: {
            tenantId: tenant.id,
            outletId: outlet.id,
            email: dto.email,
            passwordHash,
            name: dto.name,
            role: UserRole.OWNER,
          },
        });
        return { user, outlet };
      },
    );

    const access_token = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      outletId: user.outletId ?? undefined,
    });
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      outletId: user.outletId ?? undefined,
    };
    return {
      access_token,
      user: payload,
      tenant: { id: tenant.id, name: tenant.name, tin: tenant.tin },
      outlet: { id: outlet.id, name: outlet.name },
    };
  }
}
