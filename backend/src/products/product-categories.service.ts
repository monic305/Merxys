import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { normalizeText } from '../common/text.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ProductCategoryItem {
  name: string;
  productCount: number;
}

const sameName = (a: string, b: string) => normalizeText(a) === normalizeText(b);

/**
 * Tipos de producto del negocio propio ("Bebidas", "Portátiles"…).
 * La lista es la unión de los tipos que el dueño creó (tabla tipos_producto, pueden estar vacíos)
 * y los que ya usan sus productos (productos.categoria). Todo filtra por el negocio de la sesión.
 */
@Injectable()
export class ProductCategoriesService {
  constructor(private readonly prisma: PrismaService, private readonly businesses: BusinessesService) {}

  async list(user: AuthUser): Promise<ProductCategoryItem[]> {
    return this.listFor(await this.businesses.requireMyBusinessId(user));
  }

  /** Crea un tipo vacío. 409 si ya existe (sin importar mayúsculas ni tildes). */
  async create(user: AuthUser, name: string) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const existing = (await this.listFor(businessId)).find((c) => sameName(c.name, name));
    if (existing) throw new ConflictException(`Ya tienes el tipo de producto “${existing.name}”`);
    await this.prisma.productCategory.create({ data: { businessId, name } });
    return this.listFor(businessId);
  }

  /**
   * Renombra un tipo: cambia sus productos y el tipo guardado en una sola transacción.
   * Si el nombre nuevo ya existe, los dos tipos se unen en uno.
   */
  async rename(user: AuthUser, from: string, to: string) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const list = await this.listFor(businessId);
    const current = list.find((c) => c.name === from);
    if (!current) throw new NotFoundException('Tipo de producto no encontrado');
    const target = list.find((c) => c.name !== from && sameName(c.name, to))?.name ?? to; // unir con uno existente

    await this.prisma.$transaction([
      this.prisma.product.updateMany({ where: { businessId, category: from }, data: { category: target } }),
      this.prisma.productCategory.deleteMany({ where: { businessId, name: from } }),
      this.prisma.productCategory.upsert({
        where: { businessId_name: { businessId, name: target } },
        create: { businessId, name: target },
        update: {},
      }),
    ]);
    return this.listFor(businessId);
  }

  /** Elimina un tipo solo si no tiene productos: así nunca se pierde un producto por accidente. */
  async remove(user: AuthUser, name: string) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const current = (await this.listFor(businessId)).find((c) => c.name === name);
    if (!current) throw new NotFoundException('Tipo de producto no encontrado');
    if (current.productCount > 0) {
      throw new ConflictException(`“${name}” tiene ${current.productCount} producto(s): muévelos a otro tipo o elimínalos primero`);
    }
    await this.prisma.productCategory.deleteMany({ where: { businessId, name } });
    return this.listFor(businessId);
  }

  private async listFor(businessId: string): Promise<ProductCategoryItem[]> {
    const [saved, used] = await Promise.all([
      this.prisma.productCategory.findMany({ where: { businessId }, select: { name: true } }),
      this.prisma.product.groupBy({ by: ['category'], where: { businessId }, _count: true }),
    ]);
    const counts = new Map<string, number>(used.map((u) => [u.category, u._count]));
    for (const s of saved) if (!counts.has(s.name)) counts.set(s.name, 0);
    return [...counts]
      .map(([name, productCount]) => ({ name, productCount }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }
}
