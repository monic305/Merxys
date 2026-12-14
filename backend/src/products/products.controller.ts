import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { AuthUser } from '../auth/auth-user.js';
import { OWNER_ROLES, RequireRole } from '../auth/roles.guard.js';
import { uuidSchema } from '../common/schemas.js';
import { createProductSchema, updateProductSchema, type CreateProductDto, type UpdateProductDto } from './products.schemas.js';
import { ProductsService } from './products.service.js';

/** CRUD de productos y servicios del negocio propio: /api/my-business/products */
@RequireRole(...OWNER_ROLES)
@Controller('my-business/products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.products.list(user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: createProductSchema }) body: CreateProductDto) {
    return this.products.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateProductSchema }) body: UpdateProductDto,
  ) {
    return this.products.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', { schema: uuidSchema }) id: string) {
    await this.products.remove(user, id);
  }
}
