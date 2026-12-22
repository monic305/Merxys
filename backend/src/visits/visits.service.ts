import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { VisitDto } from './visits.schemas.js';

/** La misma persona viendo lo mismo varias veces seguidas cuenta una sola visita cada 30 minutos. */
const REPEAT_WINDOW_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 3600 * 1000;
/** Días que muestra la gráfica de los paneles. */
export const CHART_DAYS = 14;

/** Qué visitas contar: el id de un negocio, null = el buscador, o 'any' = cualquier ficha. */
type VisitScope = string | null;

export interface DailyVisits {
  date: string; // AAAA-MM-DD, hora de Colombia
  views: number;
}

@Injectable()
export class VisitsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra una visita. No cuenta (y no avisa: siempre 204):
   *   - fichas de negocios no publicados (en revisión o bloqueados);
   *   - al dueño viendo su propia ficha ni al administrador;
   *   - la repetición de la misma persona antes de 30 minutos.
   */
  async record(dto: VisitDto, viewer: AuthUser | null): Promise<void> {
    if (viewer?.role === 'ADMIN') return;
    const businessId = dto.businessId ?? null;
    if (businessId) {
      const business = await this.prisma.business.findUnique({ where: { id: businessId }, select: { status: true, ownerId: true } });
      if (!business || business.status !== 'VERIFIED' || business.ownerId === viewer?.id) return;
    }
    const recent = await this.prisma.visit.findFirst({
      where: { visitorId: dto.visitorId, businessId, createdAt: { gte: new Date(Date.now() - REPEAT_WINDOW_MS) } },
      select: { id: true },
    });
    if (recent) return;
    await this.prisma.visit.create({ data: { visitorId: dto.visitorId, businessId } });
  }

  /** Estadísticas de la ficha de un negocio (panel del dueño). */
  async forBusiness(businessId: string) {
    const now = Date.now();
    const since = (days: number) => new Date(now - days * DAY_MS);
    const where = { businessId };
    const [total, last7Days, previous7Days, last30Days, visitors, visitors30, daily] = await Promise.all([
      this.prisma.visit.count({ where }),
      this.prisma.visit.count({ where: { ...where, createdAt: { gte: since(7) } } }),
      this.prisma.visit.count({ where: { ...where, createdAt: { gte: since(14), lt: since(7) } } }),
      this.prisma.visit.count({ where: { ...where, createdAt: { gte: since(30) } } }),
      this.uniqueVisitors(businessId),
      this.uniqueVisitors(businessId, since(30)),
      this.daily(businessId),
    ]);
    return { total, last7Days, previous7Days, last30Days, uniqueVisitors: visitors, uniqueVisitors30Days: visitors30, daily };
  }

  /** Estadísticas generales (panel del administrador): visitas al buscador y a las fichas. */
  async overview() {
    const now = Date.now();
    const since = (days: number) => new Date(now - days * DAY_MS);
    const page = { businessId: null };
    const fichas = { businessId: { not: null } };
    const [pageTotal, page7, pageVisitors, pageVisitors30, fichaTotal, ficha7, fichaVisitors, pageDaily, fichaDaily, top] = await Promise.all([
      this.prisma.visit.count({ where: page }),
      this.prisma.visit.count({ where: { ...page, createdAt: { gte: since(7) } } }),
      this.uniqueVisitors(null),
      this.uniqueVisitors(null, since(30)),
      this.prisma.visit.count({ where: fichas }),
      this.prisma.visit.count({ where: { ...fichas, createdAt: { gte: since(7) } } }),
      this.uniqueVisitors('any'),
      this.daily(null),
      this.daily('any'),
      this.prisma.visit.groupBy({
        by: ['businessId'],
        where: { ...fichas, createdAt: { gte: since(30) } },
        _count: true,
        orderBy: { _count: { businessId: 'desc' } },
        take: 5,
      }),
    ]);
    const names = await this.prisma.business.findMany({
      where: { id: { in: top.map((t) => t.businessId!) } },
      select: { id: true, name: true },
    });
    return {
      page: { total: pageTotal, last7Days: page7, uniqueVisitors: pageVisitors, uniqueVisitors30Days: pageVisitors30, daily: pageDaily },
      businesses: { total: fichaTotal, last7Days: ficha7, uniqueVisitors: fichaVisitors, daily: fichaDaily },
      topBusinesses: top.map((t) => ({ id: t.businessId!, name: names.find((n) => n.id === t.businessId)?.name ?? '—', views: t._count })),
    };
  }

  /** Personas distintas. scope: id de un negocio, null = buscador, 'any' = cualquier ficha. */
  private async uniqueVisitors(scope: VisitScope, from?: Date): Promise<number> {
    const [row] = await this.prisma.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(DISTINCT visitante) AS n FROM visitas WHERE creada_en >= $1 AND ${scopeFilter(scope)}`,
      from ?? new Date(0),
      ...scopeParams(scope),
    );
    return Number(row?.n ?? 0);
  }

  /** Visitas por día de los últimos CHART_DAYS días (hora de Colombia), incluidos los días en cero. */
  private async daily(scope: VisitScope): Promise<DailyVisits[]> {
    const from = new Date(Date.now() - CHART_DAYS * DAY_MS);
    const rows = await this.prisma.$queryRawUnsafe<{ day: string; views: bigint }[]>(
      `SELECT to_char((creada_en AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS day, count(*) AS views
         FROM visitas WHERE creada_en >= $1 AND ${scopeFilter(scope)} GROUP BY 1`,
      from,
      ...scopeParams(scope),
    );
    const counts = new Map(rows.map((r) => [r.day, Number(r.views)]));
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }); // AAAA-MM-DD
    return Array.from({ length: CHART_DAYS }, (_, i) => {
      const date = fmt.format(new Date(Date.now() - (CHART_DAYS - 1 - i) * DAY_MS));
      return { date, views: counts.get(date) ?? 0 };
    });
  }
}

/** Filtro SQL fijo (nunca texto del usuario): el id del negocio va como parámetro $2. */
function scopeFilter(scope: VisitScope): string {
  return scope === 'any' ? 'negocio_id IS NOT NULL' : scope === null ? 'negocio_id IS NULL' : 'negocio_id = $2::uuid';
}
function scopeParams(scope: VisitScope): string[] {
  return scope && scope !== 'any' ? [scope] : [];
}
