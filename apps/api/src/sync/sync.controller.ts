import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { SyncService } from "./sync.service";
import { SyncRequestDto } from "./dto/sync-request.dto";

@ApiTags("sync")
@Controller("sync")
@UseGuards(JwtAuthGuard)
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Post()
  @ApiOperation({
    summary: "Reconcile an offline operation log (idempotent, LWW/merge)",
  })
  @ApiOkResponse({ description: "Per-operation reconcile results" })
  sync(@CurrentUser() user: { tenantId: string }, @Body() dto: SyncRequestDto) {
    return this.sync.sync(user.tenantId, dto.ops);
  }

  @Get()
  @ApiOperation({ summary: "List recent reconciled operations" })
  listOps(
    @CurrentUser() user: { tenantId: string },
    @Query("limit") limit?: string,
  ) {
    return this.sync.listOps(user.tenantId, limit ? Number(limit) : 100);
  }
}
