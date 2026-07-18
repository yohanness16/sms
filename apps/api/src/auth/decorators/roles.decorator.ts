import { SetMetadata } from "@nestjs/common";
import { UserRole } from "@bunabiz/domain";

export const ROLES_KEY = "roles";

/** `@Roles(UserRole.OWNER)` — read by {@link RolesGuard}. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
