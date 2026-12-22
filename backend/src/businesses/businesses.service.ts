import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { ImagesService, type ImageChange } from '../images/images.service.js';
import { LocationsService } from '../locations/locations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { allPhotosSelect, photoOrder, privateBusinessSelect, productsInclude, publicBusinessSelect, toPrivateBusiness, toProduct, toPublicBusiness } from './business.mapper.js';
import type { UpdateBusinessDto } from './businesses.schemas.js';

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locations: LocationsService,
    private readonly images: ImagesService,
  ) {}

  /**
   * Ficha pública con productos. Solo negocios verificados; el dueño puede
   * previsualizar el suyo aunque esté en revisión.
   * A propósito responde 404 (y no 403) para no revelar que existe un negocio no publicado.
   */
  async findPublic(id: string, viewer: AuthUser | null) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      select: { ...publicBusinessSelect, ...allPhotosSelect, ownerId: true, ...productsInclude },
    });
    const visible = business && (business.status === 'VERIFIED' || business.ownerId === viewer?.id);
    if (!visible) throw new NotFoundException('Negocio no encontrado');
    return { ...toPublicBusiness(business), products: business.products.map(toProduct) };
  }

  /** El negocio del usuario autenticado: el id sale del token, nunca de la URL. */
  async findMine(user: AuthUser) {
    const business = await this.prisma.business.findUnique({ where: { ownerId: user.id }, select: { ...privateBusinessSelect, ...allPhotosSelect } });
    if (!business) throw new NotFoundException('No tienes un negocio registrado');
    return toPrivateBusiness(business);
  }

  async updateMine(user: AuthUser, dto: UpdateBusinessDto) {
    const { departmentCode, municipalityCode, photos, ...data } = dto;
    if (departmentCode && municipalityCode) await this.locations.assertBelongs(departmentCode, municipalityCode);
    if (data.categoryId) {
      const exists = await this.prisma.category.findUnique({ where: { id: data.categoryId }, select: { id: true } });
      if (!exists) throw new BadRequestException('Tipo de negocio no válido');
    }
    const id = await this.requireMyBusinessId(user); // solo puede tocar el suyo

    // Logo y fotos de portada: las nuevas se suben al servicio de imágenes; en la base queda su dirección.
    const changes: ImageChange<unknown>[] = [];
    let photoUrls: string[] | undefined;
    if (photos !== undefined || data.logoUrl !== undefined) {
      const current = await this.prisma.business.findUniqueOrThrow({
        where: { id },
        select: { logoUrl: true, photos: { select: { url: true }, orderBy: photoOrder } },
      });
      if (data.logoUrl !== undefined) {
        const logo = await this.images.prepareOne(data.logoUrl, current.logoUrl, folderOf(id));
        data.logoUrl = logo.value;
        changes.push(logo);
      }
      if (photos) {
        const gallery = await this.images.prepareList(photos, current.photos.map((p) => p.url), folderOf(id));
        photoUrls = gallery.value;
        changes.push(gallery);
      }
    }

    const business = await this.images.commit(changes, async () => {
      const update = this.prisma.business.update({
        where: { id },
        data: { ...data, hours: data.hours === '' ? null : data.hours, municipalityCode },
        select: { ...privateBusinessSelect, ...allPhotosSelect },
      });
      if (!photoUrls) return update;
      // Fotos de portada: se reemplaza la galería completa en la misma transacción (todo o nada).
      const [, , updated] = await this.prisma.$transaction([
        this.prisma.businessPhoto.deleteMany({ where: { businessId: id } }),
        this.prisma.businessPhoto.createMany({ data: photoUrls.map((url, position) => ({ businessId: id, url, position })) }),
        update,
      ]);
      return updated;
    });
    return toPrivateBusiness(business);
  }

  /** Id del negocio del dueño o 404. Lo usan los productos para asegurar la propiedad. */
  async requireMyBusinessId(user: AuthUser): Promise<string> {
    const business = await this.prisma.business.findUnique({ where: { ownerId: user.id }, select: { id: true } });
    if (!business) throw new NotFoundException('No tienes un negocio registrado');
    return business.id;
  }
}

/** Carpeta del negocio en el servicio de imágenes (logo y fotos de portada). */
const folderOf = (businessId: string) => `negocios/${businessId}`;
