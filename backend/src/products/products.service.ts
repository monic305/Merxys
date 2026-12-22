import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { productSelect, toProduct } from '../businesses/business.mapper.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { ImagesService } from '../images/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateProductDto, UpdateProductDto } from './products.schemas.js';

/**
 * Productos y servicios del negocio del usuario autenticado.
 * Todas las consultas filtran por { id, businessId }: cambiar el id en la URL
 * por el de un producto ajeno responde 404, nunca lo modifica.
 * Las fotos nuevas se suben al servicio de imágenes (ImagesService); en la base queda su dirección.
 */
@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businesses: BusinessesService,
    private readonly images: ImagesService,
  ) {}

  async list(user: AuthUser) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const products = await this.prisma.product.findMany({ where: { businessId }, select: productSelect, orderBy: { createdAt: 'desc' } });
    return products.map(toProduct);
  }

  async create(user: AuthUser, dto: CreateProductDto) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const { photos, ...data } = dto;
    const change = await this.images.prepareList(photos, [], folderOf(businessId));
    const product = await this.images.commit([change], () =>
      this.prisma.product.create({
        data: { ...data, businessId, images: { create: change.value.map((url) => ({ url })) } },
        select: productSelect,
      }),
    );
    return toProduct(product);
  }

  async update(user: AuthUser, id: string, dto: UpdateProductDto) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const current = await this.prisma.product.findFirst({ where: { id, businessId }, select: { images: { select: { url: true } } } });
    if (!current) throw new NotFoundException('Producto no encontrado');

    const { photos, ...data } = dto;
    // Acepta imágenes nuevas válidas o fotos que el producto ya tenía (nunca direcciones ajenas).
    const change = photos ? await this.images.prepareList(photos, current.images.map((i) => i.url), folderOf(businessId)) : null;

    // Datos y fotos se guardan juntos: si algo falla, no queda el producto a medias.
    const product = await this.images.commit(change ? [change] : [], () =>
      this.prisma.$transaction(async (tx) => {
        if (change) {
          await tx.productImage.deleteMany({ where: { productId: id } });
          await tx.productImage.createMany({ data: change.value.map((url) => ({ productId: id, url })) });
        }
        return tx.product.update({ where: { id }, data, select: productSelect });
      }),
    );
    return toProduct(product);
  }

  async remove(user: AuthUser, id: string) {
    const businessId = await this.businesses.requireMyBusinessId(user);
    const current = await this.prisma.product.findFirst({ where: { id, businessId }, select: { images: { select: { url: true } } } });
    if (!current) throw new NotFoundException('Producto no encontrado');
    const { count } = await this.prisma.product.deleteMany({ where: { id, businessId } }); // las filas de fotos se borran en cascada
    if (count === 0) throw new NotFoundException('Producto no encontrado'); // otra pestaña lo borró primero
    this.images.discard(current.images.map((i) => i.url)); // y las imágenes, del servicio de imágenes
  }
}

const folderOf = (businessId: string) => `productos/${businessId}`;
