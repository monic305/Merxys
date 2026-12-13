import { Injectable } from '@nestjs/common';
import { productSelect, publicBusinessSelect, toProduct, toPublicBusiness } from '../businesses/business.mapper.js';
import { normalizeText } from '../common/text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { splitPlace, toSearchTokens } from './search-text.js';
import type { SearchQuery } from './search.schemas.js';

interface LocationFilter {
  departmentCode: string | null;
  municipalityCodes: string[] | null;
  label: string | null; // lugar detectado en el texto ("Sogamoso"), para mostrarlo en el frontend
}

interface Match {
  id: string;
  categoryId: string;
  score: number;
}

/**
 * Buscador público. Encuentra negocios VERIFICADOS por lo que ofrecen, no solo por su nombre.
 *
 * Relevancia (puntos por cada palabra buscada):
 *   8 = nombre de un producto o servicio   6 = nombre del negocio
 *   4 = categoría / palabras clave         3 = categoría o descripción de un producto
 *   2 = descripción del negocio            1 = parecido con errores de ortografía (pg_trgm)
 * Un negocio aparece solo si TODAS las palabras coinciden en algún campo,
 * y aparece una sola vez aunque coincidan varios de sus productos.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: SearchQuery) {
    const location = await this.resolveLocation(query);
    const text = location.label ? splitPlace(query.q).what : query.q;
    const tokens = toSearchTokens(text);

    const matches = tokens.length ? await this.match(tokens, location) : await this.browse(location);

    // Conteo por categoría ANTES de filtrar por categoría: alimenta las pestañas del frontend.
    const categoryCounts: Record<string, number> = {};
    for (const m of matches) categoryCounts[m.categoryId] = (categoryCounts[m.categoryId] ?? 0) + 1;

    const filtered = query.categoryId ? matches.filter((m) => m.categoryId === query.categoryId) : matches;
    const pageIds = filtered.slice((query.page - 1) * query.limit, query.page * query.limit).map((m) => m.id);
    const items = await this.loadResults(pageIds, tokens);

    return {
      items,
      total: filtered.length,
      page: query.page,
      limit: query.limit,
      categoryCounts,
      interpreted: { tokens, place: location.label },
    };
  }

  /** Departamentos y municipios que tienen negocios verificados (para el filtro de ubicación). */
  async places() {
    const groups = await this.prisma.business.groupBy({ by: ['municipalityCode'], where: { status: 'VERIFIED' }, _count: true });
    const municipalities = await this.prisma.municipality.findMany({
      where: { code: { in: groups.map((g) => g.municipalityCode) } },
      select: { code: true, name: true, department: { select: { code: true, name: true } } },
      orderBy: [{ department: { name: 'asc' } }, { name: 'asc' }],
    });
    const count = new Map(groups.map((g) => [g.municipalityCode, g._count]));
    const departments = new Map<string, { code: string; name: string; total: number; municipalities: { code: string; name: string; total: number }[] }>();
    for (const m of municipalities) {
      const dep = departments.get(m.department.code) ?? { ...m.department, total: 0, municipalities: [] };
      const total = count.get(m.code) ?? 0;
      dep.total += total;
      dep.municipalities.push({ code: m.code, name: m.name, total });
      departments.set(dep.code, dep);
    }
    return [...departments.values()];
  }

  /** Filtros explícitos primero; si no hay, intenta leer "... en <municipio o departamento>". */
  private async resolveLocation(query: SearchQuery): Promise<LocationFilter> {
    if (query.municipalityCode) return { departmentCode: query.departmentCode ?? null, municipalityCodes: [query.municipalityCode], label: null };
    if (query.departmentCode) return { departmentCode: query.departmentCode, municipalityCodes: null, label: null };

    const { place } = splitPlace(query.q);
    if (!place) return { departmentCode: null, municipalityCodes: null, label: null };

    // Comparación sin tildes ni signos: "Bogotá, D.C." ≈ "bogota". Consultas parametrizadas (${...}).
    const [department] = await this.prisma.$queryRaw<{ code: string; name: string }[]>`
      SELECT code, name FROM departments
      WHERE trim(regexp_replace(regexp_replace(regexp_replace(merxys_norm(name), '[^a-z0-9 ]', '', 'g'), '\\s+', ' ', 'g'), ' dc$', '')) = ${place}
      LIMIT 1`;
    if (department) return { departmentCode: department.code, municipalityCodes: null, label: department.name };

    // Un nombre puede repetirse en varios departamentos (p. ej. "Buenavista"): se filtra por todos.
    const municipalities = await this.prisma.$queryRaw<{ code: string; name: string }[]>`
      SELECT code, name FROM municipalities
      WHERE trim(regexp_replace(regexp_replace(regexp_replace(merxys_norm(name), '[^a-z0-9 ]', '', 'g'), '\\s+', ' ', 'g'), ' dc$', '')) = ${place}`;
    if (municipalities.length) return { departmentCode: null, municipalityCodes: municipalities.map((m) => m.code), label: municipalities[0].name };

    return { departmentCode: null, municipalityCodes: null, label: null }; // no es un lugar: se busca como texto
  }

  /** Coincidencias con puntaje. Los tokens solo contienen [a-z0-9] y viajan como parámetros, nunca concatenados. */
  private match(tokens: string[], loc: LocationFilter): Promise<Match[]> {
    return this.prisma.$queryRaw<Match[]>`
      WITH q AS (SELECT unnest(${tokens}::text[]) AS tok)
      SELECT b.id, b.category_id AS "categoryId", SUM(s.points)::int AS score
      FROM businesses b
      JOIN categories c ON c.id = b.category_id
      JOIN municipalities m ON m.code = b.municipality_code
      CROSS JOIN q
      CROSS JOIN LATERAL (
        SELECT
            CASE WHEN EXISTS (SELECT 1 FROM products p WHERE p.business_id = b.id AND merxys_norm(p.name) LIKE '%' || q.tok || '%') THEN 8 ELSE 0 END
          + CASE WHEN merxys_norm(b.name) LIKE '%' || q.tok || '%' THEN 6 ELSE 0 END
          + CASE WHEN (c.keywords || ' ' || merxys_norm(c.name)) LIKE '%' || q.tok || '%' THEN 4 ELSE 0 END
          + CASE WHEN EXISTS (SELECT 1 FROM products p WHERE p.business_id = b.id AND merxys_norm(p.category || ' ' || p.description) LIKE '%' || q.tok || '%') THEN 3 ELSE 0 END
          + CASE WHEN merxys_norm(b.description) LIKE '%' || q.tok || '%' THEN 2 ELSE 0 END
          AS exact
      ) e
      CROSS JOIN LATERAL (
        SELECT e.exact + CASE
          WHEN e.exact = 0 AND length(q.tok) >= 5 AND (
               word_similarity(q.tok, merxys_norm(b.name)) >= 0.6
            OR word_similarity(q.tok, c.keywords) >= 0.6
            OR EXISTS (SELECT 1 FROM products p WHERE p.business_id = b.id AND word_similarity(q.tok, merxys_norm(p.name)) >= 0.6)
          ) THEN 1 ELSE 0 END AS points
      ) s
      WHERE b.status = 'VERIFIED'
        AND (${loc.departmentCode}::text IS NULL OR m.department_code = ${loc.departmentCode})
        AND (${loc.municipalityCodes}::text[] IS NULL OR b.municipality_code = ANY(${loc.municipalityCodes}::text[]))
      GROUP BY b.id, b.name, b.category_id
      HAVING bool_and(s.points > 0)
      ORDER BY score DESC, b.name ASC
      LIMIT 1000`;
  }

  /** Sin texto: todos los negocios verificados de la ubicación/categoría, los más recientes primero. */
  private async browse(loc: LocationFilter): Promise<Match[]> {
    const rows = await this.prisma.business.findMany({
      where: {
        status: 'VERIFIED',
        ...(loc.municipalityCodes ? { municipalityCode: { in: loc.municipalityCodes } } : {}),
        ...(loc.departmentCode ? { municipality: { departmentCode: loc.departmentCode } } : {}),
      },
      select: { id: true, categoryId: true },
      orderBy: [{ verifiedAt: 'desc' }, { name: 'asc' }],
      take: 1000,
    });
    return rows.map((r) => ({ ...r, score: 0 }));
  }

  /** Datos públicos de la página de resultados + productos que explican la coincidencia. */
  private async loadResults(ids: string[], tokens: string[]) {
    if (!ids.length) return [];
    const rows = await this.prisma.business.findMany({
      where: { id: { in: ids } },
      select: { ...publicBusinessSelect, products: { select: productSelect, orderBy: { createdAt: 'desc' } } },
    });
    const byId = new Map(rows.map((r) => [r.id, r]));

    return ids.map((id) => {
      const b = byId.get(id)!;
      const products = b.products.map(toProduct);
      const matched = tokens.length
        ? products.filter((p) => tokens.some((t) => normalizeText(`${p.name} ${p.category} ${p.description}`).includes(t)))
        : [];
      const preview = [...matched, ...products.filter((p) => !matched.includes(p))].slice(0, 3);
      return {
        ...toPublicBusiness(b),
        productCount: products.length,
        products: preview.map((p) => ({ ...p, matched: matched.includes(p) })),
      };
    });
  }
}
