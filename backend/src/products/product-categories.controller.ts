import { Body, Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth-user.js';
import { OWNER_ROLES, RequireRole } from '../auth/roles.guard.js';
import { requiredText } from '../common/schemas.js';
import { ProductCategoriesService } from './product-categories.service.js';

const productCategoryName = requiredText(40); // mismo límite que productos.categoria
const createSchema = z.strictObject({ name: productCategoryName });
const renameSchema = z.strictObject({ from: z.string().min(1).max(40), to: productCategoryName });
const removeSchema = z.object({ name: z.string().min(1).max(40) });

/**
 * Tipos de producto del negocio propio: /api/my-business/product-categories
 * Cada respuesta devuelve la lista completa actualizada: [{ name, productCount }].
 */
@RequireRole(...OWNER_ROLES)
@Controller('my-business/product-categories')
export class ProductCategoriesController {
  constructor(private readonly categories: ProductCategoriesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.categories.list(user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: createSchema }) body: z.infer<typeof createSchema>) {
    return this.categories.create(user, body.name);
  }

  @Patch()
  rename(@CurrentUser() user: AuthUser, @Body({ schema: renameSchema }) body: z.infer<typeof renameSchema>) {
    return this.categories.rename(user, body.from, body.to);
  }

  /** DELETE ?name=Bebidas (en la consulta: un nombre puede tener "/"). */
  @Delete()
  remove(@CurrentUser() user: AuthUser, @Query({ schema: removeSchema }) query: z.infer<typeof removeSchema>) {
    return this.categories.remove(user, query.name);
  }
}
