import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@bunabiz/domain";
import { AuditService } from "./audit.service";
import { AppendAuditDto } from "./dto/append-audit.dto";

@ApiTags("audit")
@Controller("audit")
@UseGuards(JwtAuthGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get("verify")
  @ApiOperation({ summary: "Verify the tenant's tamper-evident audit chain" })
  @ApiOkResponse({ description: "Chain validity for the caller's tenant" })
  verify(@CurrentUser() user: { tenantId: string }) {
    return this.audit.verify(user.tenantId);
  }

  @Post("events")
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiOperation({ summary: "Append a custom audit event (owner/manager)" })
  append(
    @CurrentUser() user: { tenantId: string },
    @Body() dto: AppendAuditDto,
  ) {
    return this.audit.append(user.tenantId, dto.eventType, dto.payload ?? {});
  }
}
