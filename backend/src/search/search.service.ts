import { Injectable } from '@nestjs/common';
import { normalizeText } from '../common/text.js';
import { Prisma } from '../generated/prisma/client.js';
import { productSelect, publicBusinessSelect, toProduct, toPublicBusiness } from '../businesses/business.mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { jsWordPattern, splitPlace, sqlWordPattern, toSearchTokens } from './search-text.js';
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
 * Cada palabra se compara como PALABRA COMPLETA (singular o plural) junto con sus sinónimos
 * (synonyms.ts): "pan" no encuentra "pantallas"; "uñas" encuentra "manicure".
 *
 * Relevancia (puntos por cada palabra buscada):
 *   8 = nombre de un producto o servicio   6 = nombre del negocio
 *   4 = nombre de la categoría ("belleza", "comida"…): trae la categoría completa
 *   3 = categoría o descripción de un producto
 *   2 = descripción del negocio            1 = parecido con errores de ortografía (pg_trgm)
 * Primero se exige que TODAS las palabras coincidan en algún campo (lo más preciso).
 * Si así no hay ningún resultado y se escribieron varias palabras ("comida rápida",
 * "tienda de ropa"), se muestran los negocios que coinciden con ALGUNA, primero los que
 * coinciden con más palabras; la respuesta lo indica con interpreted.partial = true.
 * Cada negocio aparece una sola vez aunque coincidan varios de sus productos.
 * Si se escribió algo pero no quedó ninguna palabra útil, no hay resultados (no se listan todos).
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: SearchQuery) {
    const location = await this.resolveLocation(query);
    const text = location.label ? splitPlace(query.q).what : query.q;
    const tokens = toSearchTokens(text);

    const wroteSomething = text.trim().length > 0;
    let matches = tokens.length ? await this.match(tokens, location, true) : wroteSomething ? [] : await this.browse(location);
    // Varias palabras y ninguna coincidencia completa: mejor mostrar lo que coincide en parte que nada.
    const partial = matches.length === 0 && tokens.length > 1;
    if (partial) matches = await this.match(tokens, location, false);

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
      interpreted: { tokens, place: location.label, partial: partial && matches.length > 0 },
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
      SELECT codigo AS code, nombre AS name FROM departamentos
      WHERE trim(regexp_replace(regexp_replace(regexp_replace(translate(merxys_norm(nombre), 'ñ', 'n'), '[^a-z0-9 ]', '', 'g'), '\\s+', ' ', 'g'), ' dc$', '')) = ${place}
      LIMIT 1`;
    if (department) return { departmentCode: department.code, municipalityCodes: null, label: department.name };

    // Un nombre puede repetirse en varios departamentos (p. ej. "Buenavista"): se filtra por todos.
    const municipalities = await this.prisma.$queryRaw<{ code: string; name: string }[]>`
      SELECT codigo AS code, nombre AS name FROM municipios
      WHERE trim(regexp_replace(regexp_replace(regexp_replace(translate(merxys_norm(nombre), 'ñ', 'n'), '[^a-z0-9 ]', '', 'g'), '\\s+', ' ', 'g'), ' dc$', '')) = ${place}`;
    if (municipalities.length) return { departmentCode: null, municipalityCodes: municipalities.map((m) => m.code), label: municipalities[0].name };

    return { departmentCode: null, municipalityCodes: null, label: null }; // no es un lugar: se busca como texto
  }

  /**
   * Coincidencias con puntaje (SQL con los nombres en español de la base).
   * Cada palabra viaja como parámetro junto con su patrón de palabra completa (\m…\M);
   * nada del texto del visitante se concatena en el SQL.
   */
  private match(tokens: string[], loc: LocationFilter, requireAll: boolean): Promise<Match[]> {
    const patterns = tokens.map(sqlWordPattern);
    // Todas las palabras (bool_and) o al menos una (bool_or): fragmentos fijos, nunca texto del visitante.
    const having = requireAll ? Prisma.sql`bool_and(s.points > 0)` : Prisma.sql`bool_or(s.points > 0)`;
    return this.prisma.$queryRaw<Match[]>`
      WITH q AS (SELECT * FROM unnest(${tokens}::text[], ${patterns}::text[]) AS t(tok, rx))
      SELECT b.id, b.categoria_id AS "categoryId", SUM(s.points)::int AS score
      FROM negocios b
      JOIN categorias c ON c.id = b.categoria_id
      JOIN municipios m ON m.codigo = b.municipio_codigo
      CROSS JOIN q
      CROSS JOIN LATERAL (
        SELECT
            CASE WHEN EXISTS (SELECT 1 FROM productos p WHERE p.negocio_id = b.id AND merxys_norm(p.nombre) ~ q.rx) THEN 8 ELSE 0 END
          + CASE WHEN merxys_norm(b.nombre_negocio) ~ q.rx THEN 6 ELSE 0 END
          + CASE WHEN (c.palabras_clave || ' ' || merxys_norm(c.nombre)) ~ q.rx THEN 4 ELSE 0 END
          + CASE WHEN EXISTS (SELECT 1 FROM productos p WHERE p.negocio_id = b.id AND merxys_norm(p.categoria || ' ' || p.descripcion) ~ q.rx) THEN 3 ELSE 0 END
          + CASE WHEN merxys_norm(b.descripcion) ~ q.rx THEN 2 ELSE 0 END
          AS exact
      ) e
      CROSS JOIN LATERAL (
        SELECT e.exact + CASE
          WHEN e.exact = 0 AND length(q.tok) >= 5 AND (
               word_similarity(q.tok, merxys_norm(b.nombre_negocio)) >= 0.6
            OR EXISTS (SELECT 1 FROM productos p WHERE p.negocio_id = b.id AND word_similarity(q.tok, merxys_norm(p.nombre)) >= 0.6)
          ) THEN 1 ELSE 0 END AS points
      ) s
      WHERE b.estado = 'VERIFICADO'
        AND (${loc.departmentCode}::text IS NULL OR m.departamento_codigo = ${loc.departmentCode})
        AND (${loc.municipalityCodes}::text[] IS NULL OR b.municipio_codigo = ANY(${loc.municipalityCodes}::text[]))
      GROUP BY b.id, b.nombre_negocio, b.categoria_id
      HAVING ${having}
      ORDER BY count(*) FILTER (WHERE s.points > 0) DESC, score DESC, b.nombre_negocio ASC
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
    const patterns = tokens.map(jsWordPattern);

    return ids.map((id) => {
      const b = byId.get(id)!;
      const products = b.products.map(toProduct);
      const matched = tokens.length
        ? products.filter((p) => patterns.some((rx) => rx.test(normalizeText(`${p.name} ${p.category} ${p.description}`))))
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
