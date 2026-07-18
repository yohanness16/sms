import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole } from "@bunabiz/domain";
import { ROLES_KEY } from "../decorators/roles.decorator";

/**
 * Enforces `@Roles(...)` on a route. When no roles are declared the route is
 * open to any authenticated user (the {@link JwtAuthGuard} still gates it).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }
    const user = context.switchToHttp().getRequest().user;
    if (!user) {
      throw new UnauthorizedException();
    }
    return required.includes(user.role as UserRole);
  }
}
