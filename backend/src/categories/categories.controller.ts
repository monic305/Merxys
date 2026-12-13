import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';

/** GET /api/categories: tipos de negocio (para el registro, el perfil y los filtros). */
@Public()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  // Consulta de una línea: no justifica un servicio aparte.
  @Get()
  list() {
    return this.prisma.category.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } });
  }
}
