import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { allPhotosSelect, privateBusinessSelect, productsInclude, toPrivateBusiness, toProduct } from '../businesses/business.mapper.js';
import { duplicateDocumentMessage, sameDocumentWhere } from '../common/documents.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import type { BusinessStatus, UserStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminBusinessesQuery, UpdateLegalIdDto } from './admin.schemas.js';

/** Transiciones permitidas del proceso de verificación. */
const TRANSITIONS = {
  approve: { from: ['PENDING'], to: 'VERIFIED', owner: 'ACTIVE' },             // ✓ Sí existe
  reject: { from: ['PENDING', 'VERIFIED'], to: 'REJECTED', owner: 'BLOCKED' }, // ✗ No existe / bloquear cuenta
  unblock: { from: ['REJECTED'], to: 'PENDING', owner: 'ACTIVE' },             // revisar de nuevo
} satisfies Record<string, { from: BusinessStatus[]; to: BusinessStatus; owner: UserStatus }>;
export type VerificationAction = keyof typeof TRANSITIONS;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const [byStatus, byCategory, categories, byMunicipality, newThisWeek, oldestPending] = await Promise.all([
      this.prisma.business.groupBy({ by: ['status'], _count: true }),
      this.prisma.business.groupBy({ by: ['categoryId', 'status'], _count: true }),
      this.prisma.category.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.business.groupBy({ by: ['municipalityCode'], _count: true, orderBy: { _count: { municipalityCode: 'desc' } }, take: 8 }),
      this.prisma.business.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.business.findFirst({ where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
    ]);
    const count = (s: BusinessStatus) => byStatus.find((g) => g.status === s)?._count ?? 0;
    const names = await this.prisma.municipality.findMany({
      where: { code: { in: byMunicipality.map((m) => m.municipalityCode) } },
      select: { code: true, name: true },
    });

    return {
      total: byStatus.reduce((sum, g) => sum + g._count, 0),
      verified: count('VERIFIED'),
      pending: count('PENDING'),
      rejected: count('REJECTED'),
      newThisWeek,
      oldestPendingAt: oldestPending?.createdAt ?? null,
      byCategory: categories.map((c) => {
        const rows = byCategory.filter((g) => g.categoryId === c.id);
        return { ...c, total: rows.reduce((s, g) => s + g._count, 0), pending: rows.find((g) => g.status === 'PENDING')?._count ?? 0 };
      }),
      topMunicipalities: byMunicipality.map((m) => ({
        code: m.municipalityCode,
        name: names.find((n) => n.code === m.municipalityCode)?.name ?? m.municipalityCode,
        total: m._count,
      })),
    };
  }

  /** Listado para el panel: pendientes primero, luego los más nuevos. */
  async businesses(query: AdminBusinessesQuery) {
    const where: Prisma.BusinessWhereInput = {
      status: query.status,
      categoryId: query.categoryId,
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { owner: { documentNumber: { contains: query.q } } }, // cédula o NIT
              { owner: { name: { contains: query.q, mode: 'insensitive' } } },
              { owner: { email: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.business.count({ where }),
      this.prisma.business.findMany({
        where,
        select: { ...privateBusinessSelect, _count: { select: { products: true } } },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], // orden del enum: PENDING, VERIFIED, REJECTED
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return { items: rows.map((b) => ({ ...toPrivateBusiness(b), productCount: b._count.products })), total, page: query.page, limit: query.limit };
  }

  /** Ficha completa para verificar: todos los datos del dueño y sus productos. */
  async business(id: string) {
    const b = await this.prisma.business.findUnique({ where: { id }, select: { ...privateBusinessSelect, ...allPhotosSelect, ...productsInclude } });
    if (!b) throw new NotFoundException('Negocio no encontrado');
    return { ...toPrivateBusiness(b), products: b.products.map(toProduct) };
  }

  /**
   * Corrige el documento del dueño: NIT si es persona jurídica, cédula si es persona natural.
   * Los dos se guardan en usuarios.cedula_o_nit y no pueden repetirse en otra cuenta
   * (el NIT se compara sin dígito de verificación, igual que en el registro).
   */
  async updateLegalId(id: string, dto: UpdateLegalIdDto) {
    const current = await this.prisma.business.findUnique({ where: { id }, select: { ownerId: true, owner: { select: { role: true } } } });
    if (!current) throw new NotFoundException('Negocio no encontrado');
    const juridica = current.owner.role === 'PERSONA_JURIDICA';
    if (juridica && dto.nit === undefined) throw new BadRequestException('Este negocio es de persona jurídica: se corrige el NIT, no la cédula');
    if (!juridica && dto.documentNumber === undefined) throw new BadRequestException('Este negocio es de persona natural: se corrige la cédula, no el NIT');
    const document = (juridica ? dto.nit : dto.documentNumber)!;

    const taken = await this.prisma.user.findFirst({ where: sameDocumentWhere(document, current.ownerId), select: { id: true } });
    if (taken) throw new ConflictException(duplicateDocumentMessage(juridica));
    try {
      await this.prisma.user.update({ where: { id: current.ownerId }, data: { documentNumber: document } });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(duplicateDocumentMessage(juridica)); // carrera entre dos cambios
      throw error;
    }
    return this.business(id);
  }

  /** Cambia el estado del negocio y de la cuenta del dueño juntos (transacción). */
  async verify(id: string, action: VerificationAction) {
    const rule = TRANSITIONS[action];
    const current = await this.prisma.business.findUnique({ where: { id }, select: { status: true, ownerId: true } });
    if (!current) throw new NotFoundException('Negocio no encontrado');
    if (!(rule.from as BusinessStatus[]).includes(current.status)) {
      throw new ConflictException(`No se puede ${action === 'approve' ? 'aprobar' : action === 'reject' ? 'rechazar' : 'desbloquear'} un negocio en estado ${current.status}`);
    }
    await this.prisma.$transaction([
      this.prisma.business.update({
        where: { id },
        data: { status: rule.to, verifiedAt: rule.to === 'VERIFIED' ? new Date() : null },
      }),
      this.prisma.user.update({ where: { id: current.ownerId }, data: { status: rule.owner } }),
    ]);
    return this.business(id);
  }
}
