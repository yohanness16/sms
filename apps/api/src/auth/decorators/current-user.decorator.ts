import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { JwtPayload } from "@bunabiz/domain";

/** `@CurrentUser() user: JwtPayload` — the verified JWT claims from the request. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as JwtPayload;
  },
);
