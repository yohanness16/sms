import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  Post,
  Query,
  Patch,
  UseGuards,
} from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@bunabiz/domain";
import { ProductsService } from "./products.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { AdjustStockDto } from "./dto/adjust-stock.dto";

@ApiTags("products")
@Controller("products")
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({ summary: "List products (tenant-scoped; optional outlet filter)" })
  findAll(
    @CurrentUser() user: { tenantId: string },
    @Query("outletId") outletId?: string,
    @Query("includeInactive", new ParseBoolPipe({ optional: true }))
    includeInactive?: boolean,
  ) {
    return this.products.findAll(user.tenantId, outletId, includeInactive);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get one product" })
  findOne(@CurrentUser() user: { tenantId: string }, @Param("id") id: string) {
    return this.products.findOne(user.tenantId, id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiOperation({ summary: "Create a product (owner/manager)" })
  create(
    @CurrentUser() user: { tenantId: string },
    @Body() dto: CreateProductDto,
  ) {
    return this.products.create(user.tenantId, dto);
  }

  @Patch(":id")
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiOperation({ summary: "Update a product (owner/manager)" })
  update(
    @CurrentUser() user: { tenantId: string },
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(user.tenantId, id, dto);
  }

  @Post(":id/stock")
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiOperation({ summary: "Adjust stock (signed delta; owner/manager)" })
  adjustStock(
    @CurrentUser() user: { tenantId: string },
    @Param("id") id: string,
    @Body() dto: AdjustStockDto,
  ) {
    return this.products.adjustStock(user.tenantId, id, dto);
  }
}
