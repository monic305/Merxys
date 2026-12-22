/**
 * Qué campos se leen de la base de datos y cómo se devuelven al frontend.
 * Separar "público" de "privado" aquí evita filtrar por error la cédula, el NIT
 * o el hash de la contraseña en una respuesta.
 */
import type { Prisma } from '../generated/prisma/client.js';

const productSelect = {
  id: true, type: true, name: true, description: true, price: true, category: true, createdAt: true,
  images: { select: { url: true }, orderBy: { id: 'asc' } }, // orden de guardado: la primera es la portada
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

export function toProduct(p: ProductRow) {
  return {
    id: p.id,
    type: p.type,
    name: p.name,
    description: p.description,
    price: Number(p.price), // Decimal -> número (los pesos no superan 2^53)
    category: p.category,
    photos: p.images.map((i) => i.url),
    createdAt: p.createdAt,
  };
}

/** Fotos de portada del negocio, en su orden. */
export const photoOrder = [{ position: 'asc' }, { id: 'asc' }] satisfies Prisma.BusinessPhotoOrderByWithRelationInput[];
/** Todas las fotos de portada: para la ficha y el perfil (pueden pesar varios cientos de KB cada una). */
export const allPhotosSelect = { photos: { select: { url: true }, orderBy: photoOrder } } satisfies Prisma.BusinessSelect;

const locationSelect = {
  municipality: { select: { code: true, name: true, department: { select: { code: true, name: true } } } },
} satisfies Prisma.BusinessSelect;

/** Lo que cualquier visitante puede ver de un negocio verificado. */
export const publicBusinessSelect = {
  id: true, name: true, description: true, phone: true, address: true, hours: true, website: true,
  logoUrl: true, status: true, verifiedAt: true,
  // En listados (buscador, administrador) basta la primera foto: la miniatura. Las vistas de detalle
  // la reemplazan por todas (allPhotosSelect).
  photos: { select: { url: true }, orderBy: photoOrder, take: 1 },
  category: { select: { id: true, name: true } },
  owner: { select: { email: true } }, // correo de contacto publicado
  ...locationSelect,
} satisfies Prisma.BusinessSelect;

type PublicBusinessRow = Prisma.BusinessGetPayload<{ select: typeof publicBusinessSelect }>;

export function toPublicBusiness(b: PublicBusinessRow) {
  return {
    id: b.id,
    name: b.name,
    description: b.description,
    category: b.category,
    municipality: { code: b.municipality.code, name: b.municipality.name },
    department: b.municipality.department,
    phone: b.phone,
    email: b.owner.email,
    address: b.address,
    hours: b.hours,
    website: b.website,
    logoUrl: b.logoUrl,
    photos: b.photos.map((p) => p.url), // fotos de portada (la primera es la miniatura del buscador)
    coverUrl: b.photos[0]?.url ?? null,
    status: b.status,
    verifiedAt: b.verifiedAt,
  };
}

/** Vista privada: para el dueño del negocio y para el administrador. Incluye NIT, cédula y propietario. */
export const privateBusinessSelect = {
  ...publicBusinessSelect,
  createdAt: true, updatedAt: true,
  owner: { select: { id: true, name: true, email: true, documentNumber: true, role: true, status: true } },
} satisfies Prisma.BusinessSelect;

type PrivateBusinessRow = Prisma.BusinessGetPayload<{ select: typeof privateBusinessSelect }>;

/**
 * La base guarda la cédula o el NIT en una sola columna (usuarios.cedula_o_nit). La respuesta
 * los separa como siempre: `nit` para persona jurídica y `owner.documentNumber` (cédula) para
 * persona natural; el otro va en null.
 */
export function toPrivateBusiness(b: PrivateBusinessRow) {
  const juridica = b.owner.role === 'PERSONA_JURIDICA';
  return {
    ...toPublicBusiness(b),
    nit: juridica ? b.owner.documentNumber : null,
    owner: { id: b.owner.id, name: b.owner.name, email: b.owner.email, documentNumber: juridica ? null : b.owner.documentNumber, role: b.owner.role, status: b.owner.status },
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

export const productsInclude = { products: { select: productSelect, orderBy: { createdAt: 'desc' } } } satisfies Prisma.BusinessSelect;
export { productSelect };
