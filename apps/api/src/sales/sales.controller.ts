import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@bunabiz/domain";
import { SalesService } from "./sales.service";
import { CreateSaleDto } from "./dto/create-sale.dto";

@ApiTags("sales")
@Controller("sales")
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post()
  @ApiOperation({ summary: "Record a POS sale (decrements stock, issues receipt)" })
  create(
    @CurrentUser() user: { tenantId: string; outletId?: string },
    @Body() dto: CreateSaleDto,
  ) {
    const outletId = dto.outletId ?? user.outletId;
    if (!outletId) {
      throw new BadRequestException("outletId is required");
    }
    return this.sales.create(user.tenantId, outletId, dto);
  }

  @Post(":id/void")
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiOperation({ summary: "Void a sale (restores stock; owner/manager)" })
  void(@CurrentUser() user: { tenantId: string }, @Param("id") id: string) {
    return this.sales.void(user.tenantId, id);
  }

  @Get()
  @ApiOperation({ summary: "List sales (date/outlet filters supported)" })
  findAll(
    @CurrentUser() user: { tenantId: string },
    @Query("outletId") outletId?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.sales.findAll(user.tenantId, { outletId, from, to });
  }

  @Get(":id")
  @ApiOperation({ summary: "Get one sale with lines" })
  findOne(@CurrentUser() user: { tenantId: string }, @Param("id") id: string) {
    return this.sales.findOne(user.tenantId, id);
  }

  @Get(":id/receipt")
  @ApiOperation({ summary: "Fiscal receipt (JSON) for a sale" })
  @ApiOkResponse({ description: "ETR-style stub receipt" })
  receipt(@CurrentUser() user: { tenantId: string }, @Param("id") id: string) {
    return this.sales.receipt(user.tenantId, id);
  }

  @Get(":id/receipt/html")
  @Header("Content-Type", "text/html")
  @ApiOperation({ summary: "Fiscal receipt as printable HTML" })
  receiptHtml(
    @CurrentUser() user: { tenantId: string },
    @Param("id") id: string,
  ) {
    return this.sales.receiptHtml(user.tenantId, id);
  }
}
