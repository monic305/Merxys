import { Body, Controller, Get, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { OWNER_ROLES, RequireRole } from '../auth/roles.guard.js';
import { createCategorySchema, type CreateCategoryDto } from './categories.schemas.js';
import { CategoriesService } from './categories.service.js';

/** Tipos de negocio (para el registro, el perfil, los filtros y el buscador). */
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /** GET /api/categories: pública. */
  @Public()
  @Get()
  list() {
    return this.categories.list();
  }

  /**
   * POST /api/categories: la crea el administrador o un dueño de negocio (persona natural o
   * jurídica) cuando su tipo de negocio no está en la lista. Queda disponible para todos.
   * Límite de 10 por minuto para evitar abusos.
   */
  @RequireRole('ADMIN', ...OWNER_ROLES)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@Body({ schema: createCategorySchema }) body: CreateCategoryDto) {
    return this.categories.create(body);
  }
}
