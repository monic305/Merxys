/**
 * Carga inicial de datos. Se puede ejecutar varias veces sin duplicar registros.
 *   npx prisma db seed
 *
 * 1. Departamentos y municipios (DIVIPOLA - DANE) desde prisma/data/divipola.json.
 * 2. Categorías (tipos de negocio).
 * 3. Solo fuera de producción: administrador y negocios FICTICIOS de demostración.
 *    (SEED_DEMO=false los omite.)
 * 4. En producción: administrador inicial si se definen ADMIN_EMAIL y ADMIN_PASSWORD.
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { MunicipalityKind } from '../src/generated/prisma/enums.js';
import { pgConnection } from '../src/prisma/pg-connection.js';
import { CATEGORIES, OTHER_CATEGORY_ID, OTHER_CATEGORY_ORDER } from './data/categories.js';
import { DEMO_ADMIN, DEMO_BUSINESSES, DEMO_PERSONAS_NATURALES, DEMO_PASSWORD, DEMO_PRODUCTS } from './data/demo.js';

const prisma = new PrismaClient({ adapter: new PrismaPg(pgConnection(process.env.DATABASE_URL ?? '')) });
const hasher = new PasswordHasher();

type DivipolaRow = [string, string, string, string, MunicipalityKind];
const divipola = JSON.parse(readFileSync(new URL('./data/divipola.json', import.meta.url), 'utf8')) as { rows: DivipolaRow[] };

/** "SAN JOSÉ DE CÚCUTA" -> "San José de Cúcuta"; "BOGOTÁ, D.C." -> "Bogotá, D.C." */
const SMALL_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);
function titleCase(value: string): string {
  return value
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word, i) => {
      if (word === 'd.c.') return 'D.C.';
      if (i > 0 && SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toLocaleUpperCase('es') + word.slice(1);
    })
    .join(' ');
}

async function seedLocations() {
  const departments = new Map<string, string>();
  for (const [depCode, depName] of divipola.rows) departments.set(depCode, depName);

  // Ya cargados: no se repiten las 1.155 consultas (el seed corre en cada arranque en Render).
  const [depCount, munCount] = await Promise.all([prisma.department.count(), prisma.municipality.count()]);
  if (depCount === departments.size && munCount === divipola.rows.length) {
    console.log(`✔ Ubicaciones ya cargadas (${depCount} departamentos, ${munCount} municipios)`);
    return;
  }

  for (const [code, rawName] of departments) {
    const name = titleCase(rawName);
    const kind = code === '11' ? 'DISTRITO_CAPITAL' : 'DEPARTAMENTO';
    await prisma.department.upsert({ where: { code }, create: { code, name, kind }, update: { name, kind } });
  }

  // Municipios en lotes para no abrir 1.122 consultas a la vez
  const rows = divipola.rows;
  for (let i = 0; i < rows.length; i += 100) {
    await prisma.$transaction(
      rows.slice(i, i + 100).map(([departmentCode, , code, rawName, kind]) => {
        const name = titleCase(rawName);
        return prisma.municipality.upsert({
          where: { code },
          create: { code, name, kind, departmentCode },
          update: { name, kind, departmentCode },
        });
      }),
    );
  }
  console.log(`✔ ${departments.size} departamentos y ${rows.length} municipios`);
}

async function seedCategories() {
  for (const [index, c] of CATEGORIES.entries()) {
    const sortOrder = c.id === OTHER_CATEGORY_ID ? OTHER_CATEGORY_ORDER : index; // "Otro" siempre de última
    await prisma.category.upsert({
      where: { id: c.id },
      create: { id: c.id, name: c.name, keywords: c.keywords, sortOrder },
      update: { name: c.name, keywords: c.keywords, sortOrder },
    });
  }
  console.log(`✔ ${CATEGORIES.length} categorías`);
}

async function ensureAdmin(email: string, password: string, name: string) {
  const exists = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (exists) return;
  await prisma.user.create({
    data: { email: email.toLowerCase(), name, role: 'ADMIN', passwordHash: await hasher.hash(password) }, // rol ADMINISTRADOR en la base
  });
  console.log(`✔ Administrador ${email}`);
}

async function seedDemo() {
  await ensureAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password, DEMO_ADMIN.name);
  const passwordHash = await hasher.hash(DEMO_PASSWORD); // misma clave para todos los dueños demo
  const day = 864e5;
  const ago = (days: number) => new Date(Date.now() - days * day);
  let created = 0;
  let updated = 0;

  for (const [i, b] of DEMO_BUSINESSES.entries()) {
    // Persona natural: nombre completo + cédula + nombre del negocio.
    // Persona jurídica: nombre del representante + NIT + razón social (nombre del negocio en el buscador).
    // La cédula y el NIT van en usuarios.cedula_o_nit y no se repiten (índice único).
    const natural = DEMO_PERSONAS_NATURALES.has(b.email);
    const role = natural ? 'PERSONA_NATURAL' : 'PERSONA_JURIDICA';
    const name = b.owner; // propietario (natural) o representante (jurídica)
    const businessName = natural ? b.name : `${b.name} S.A.S.`; // razón social en la jurídica
    const documentNumber = natural ? String(1052300000 + i * 48127) : `${900100200 + i * 7311}-${i % 9}`;

    const existing = await prisma.user.findUnique({ where: { email: b.email }, select: { id: true, role: true, name: true, documentNumber: true } });
    if (existing) {
      // Ya cargado: solo se corrige si cambió el tipo de persona o falta el representante
      // (el seed se puede repetir sin duplicar).
      if (existing.role !== role || existing.documentNumber === null || existing.name !== name) {
        await prisma.user.update({ where: { id: existing.id }, data: { role, name, documentNumber, business: { update: { name: businessName } } } });
        updated++;
      }
      continue;
    }

    const municipality = await prisma.municipality.findFirstOrThrow({
      where: { name: titleCase(b.city), department: { name: titleCase(b.dept) } },
    });
    const products = DEMO_PRODUCTS[b.email] ?? [];

    // Usuario + negocio + productos en una sola operación (todo o nada)
    await prisma.user.create({
      data: {
        email: b.email,
        name,
        role,
        passwordHash,
        documentNumber,
        status: b.status === 'REJECTED' ? 'BLOCKED' : 'ACTIVE',
        createdAt: ago(b.daysAgo),
        business: {
          create: {
            name: businessName,
            categoryId: b.category,
            description: b.description,
            phone: '3' + String(101234567 + i * 1234567).slice(0, 9),
            address: ['Cra. 11 # 14-32', 'Calle 12 # 9-45', 'Av. Central # 20-10', 'Cra. 9 # 5-60', 'Calle 18 # 11-02'][i % 5],
            hours: 'Lun a sáb · 8:00 a. m. – 7:00 p. m.',
            photos: b.photo ? { create: [{ url: b.photo, position: 0 }] } : undefined, // foto de portada
            municipalityCode: municipality.code,
            status: b.status,
            verifiedAt: b.status === 'VERIFIED' ? ago(Math.max(b.daysAgo - 1, 0)) : null,
            createdAt: ago(b.daysAgo + (i % 3) * 0.1),
            products: {
              create: products.map(([name, category, price, description, type, photos], p) => ({
                name, category, price, description,
                type: type ?? 'PRODUCT',
                createdAt: ago(30 - p),
                images: { create: (photos ?? []).map((url) => ({ url })) }, // en orden: la primera es la portada
              })),
            },
          },
        },
      },
    });
    created++;
  }
  console.log(`✔ ${created} negocios de demostración nuevos, ${updated} actualizados (${DEMO_BUSINESSES.length} en total)`);
}

async function main() {
  await seedLocations();
  await seedCategories();

  const production = process.env.NODE_ENV === 'production';
  if (!production && process.env.SEED_DEMO !== 'false') await seedDemo();
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await ensureAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, 'Administrador Merxys');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
