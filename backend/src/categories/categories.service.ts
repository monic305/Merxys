import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { normalizeText } from '../common/text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCategoryDto } from './categories.schemas.js';

/** "Mascotas y Accesorios" -> "mascotas-y-accesorios" (id legible que usa el frontend). */
export function categoryIdFrom(name: string): string {
  return normalizeText(name).replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
}

/**
 * Palabras clave del buscador para una categoría: el nombre y los otros nombres escritos,
 * normalizados como en prisma/data/categories.ts (minúsculas, sin tildes, con ñ),
 * sin repetir y sin palabras de menos de 3 letras ("y", "de").
 */
export function categoryKeywordsFrom(name: string, extra = ''): string {
  const words = normalizeText(`${name} ${extra}`).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3);
  return [...new Set(words)].join(' ');
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.category.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } });
  }

  /** Crea una categoría al final de la lista. Responde 409 si ya existe una con ese nombre. */
  async create(dto: CreateCategoryDto) {
    const id = categoryIdFrom(dto.name);
    if (!id) throw new BadRequestException('El nombre debe tener letras o números');
    const exists = await this.prisma.category.findFirst({
      where: { OR: [{ id }, { name: { equals: dto.name, mode: 'insensitive' } }] },
      select: { name: true },
    });
    if (exists) throw new ConflictException(`Ya existe la categoría “${exists.name}”`);

    // Al final de la lista, pero antes de "Otro" (que tiene un orden muy alto para quedar siempre de última).
    const last = await this.prisma.category.aggregate({ where: { id: { not: 'otro' } }, _max: { sortOrder: true } });
    try {
      return await this.prisma.category.create({
        data: { id, name: dto.name, keywords: categoryKeywordsFrom(dto.name, dto.keywords), sortOrder: (last._max.sortOrder ?? -1) + 1 },
        select: { id: true, name: true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ya existe una categoría con ese nombre');
      throw error;
    }
  }
}
