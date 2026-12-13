import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { productSelect, toProduct } from '../businesses/business.mapper.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { imageDataUrlSchema } from '../common/schemas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateProductDto, UpdateProductDto } from './products.schemas.js';

/**
 * Productos y servicios del negocio del usuario autenticado.
 * Todas las consultas filtran por { id, businessId }: cambiar el id en la URL
 * por el de un producto ajeno responde 404, nunca lo modifica.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, private readonly businesses: BusinessesService) {}

  async list(user: AuthUser) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const products = await this.prisma.product.findMany({ where: { businessId }, select: productSelect, orderBy: { createdAt: 'desc' } });
    return products.map(toProduct);
  }

  async create(user: AuthUser, dto: CreateProductDto) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const { photos, ...data } = dto;
    this.assertPhotos(photos, []);
    const product = await this.prisma.product.create({
      data: { ...data, businessId, images: { create: photos.map((url, position) => ({ url, position })) } },
      select: productSelect,
    });
    return toProduct(product);
  }

  async update(user: AuthUser, id: string, dto: UpdateProductDto) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const current = await this.prisma.product.findFirst({ where: { id, businessId }, select: { images: { select: { url: true } } } });
    if (!current) throw new NotFoundException('Producto no encontrado');

    const { photos, ...data } = dto;
    if (photos) this.assertPhotos(photos, current.images.map((i) => i.url));

    // Datos y fotos se guardan juntos: si algo falla, no queda el producto a medias.
    const product = await this.prisma.$transaction(async (tx) => {
      if (photos) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({ data: photos.map((url, position) => ({ productId: id, url, position })) });
      }
      return tx.product.update({ where: { id }, data, select: productSelect });
    });
    return toProduct(product);
  }

  async remove(user: AuthUser, id: string) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const { count } = await this.prisma.product.deleteMany({ where: { id, businessId } }); // las fotos se borran en cascada
    if (count === 0) throw new NotFoundException('Producto no encontrado');
  }

  /** Acepta imágenes nuevas válidas o fotos que el producto ya tenía. */
  private assertPhotos(photos: string[], existing: string[]) {
    for (const photo of photos) {
      if (existing.includes(photo)) continue;
      const result = imageDataUrlSchema.safeParse(photo);
      if (!result.success) throw new BadRequestException(result.error.issues[0]?.message ?? 'Imagen no válida');
    }
  }
}
