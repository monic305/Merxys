/**
 * Carga inicial de datos de Merxys.
 *
 * Ejecutar con: npx prisma db seed
 *
 * 1. Departamentos y municipios (DIVIPOLA - DANE).
 * 2. Categorías de negocios.
 * 3. Administrador inicial mediante variables de entorno.
 *
 * Se puede ejecutar varias veces sin duplicar registros.
 */

import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { MunicipalityKind } from '../src/generated/prisma/enums.js';
import { pgConnection } from '../src/prisma/pg-connection.js';

import {
  CATEGORIES,
  OTHER_CATEGORY_ID,
  OTHER_CATEGORY_ORDER,
} from './data/categories.js';

// Conexión con PostgreSQL
const prisma = new PrismaClient({
  adapter: new PrismaPg(
    pgConnection(process.env.DATABASE_URL ?? ''),
  ),
});

const hasher = new PasswordHasher();

// Estructura de los datos DIVIPOLA
type DivipolaRow = [
  string,
  string,
  string,
  string,
  MunicipalityKind,
];

// Lectura del archivo de departamentos y municipios
const divipola = JSON.parse(
  readFileSync(
    new URL('./data/divipola.json', import.meta.url),
    'utf8',
  ),
) as { rows: DivipolaRow[] };

// Palabras que deben permanecer en minúscula
const SMALL_WORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'el',
  'y',
  'e',
]);

/**
 * Formatea los nombres de departamentos y municipios.
 * Ejemplo: SAN JOSÉ DE CÚCUTA -> San José de Cúcuta
 */
function titleCase(value: string): string {
  return value
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word, i) => {
      if (word === 'd.c.') return 'D.C.';

      if (i > 0 && SMALL_WORDS.has(word)) {
        return word;
      }

      return word.charAt(0).toLocaleUpperCase('es') + word.slice(1);
    })
    .join(' ');
}

/**
 * Carga los departamentos y municipios de Colombia.
 */
async function seedLocations() {
  const departments = new Map<string, string>();

  for (const [depCode, depName] of divipola.rows) {
    departments.set(depCode, depName);
  }

  // Verificar si las ubicaciones ya están registradas
  const [depCount, munCount] = await Promise.all([
    prisma.department.count(),
    prisma.municipality.count(),
  ]);

  if (
    depCount === departments.size &&
    munCount === divipola.rows.length
  ) {
    console.log(
      `✔ Ubicaciones ya cargadas (${depCount} departamentos, ${munCount} municipios)`,
    );

    return;
  }

  // Registrar departamentos
  for (const [code, rawName] of departments) {
    const name = titleCase(rawName);

    const kind =
      code === '11'
        ? 'DISTRITO_CAPITAL'
        : 'DEPARTAMENTO';

    await prisma.department.upsert({
      where: {
        code,
      },
      create: {
        code,
        name,
        kind,
      },
      update: {
        name,
        kind,
      },
    });
  }

  // Registrar municipios en lotes de 100
  // Registrar municipios en lotes de 20
  const rows = divipola.rows;
  const batchSize = 20;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);

    await prisma.$transaction(
      async (tx) => {
        for (const [departmentCode, , code, rawName, kind] of batch) {
          const name = titleCase(rawName);

          await tx.municipality.upsert({
            where: {
              code,
            },
            create: {
              code,
              name,
              kind,
              departmentCode,
            },
            update: {
              name,
              kind,
              departmentCode,
            },
          });
        }
      },
      {
        maxWait: 10000,
        timeout: 60000,
      },
    );

    console.log(
      `Municipios procesados: ${Math.min(i + batchSize, rows.length)} de ${rows.length}`,
    );
  }

  console.log(
    `✔ ${departments.size} departamentos y ${rows.length} municipios`,
  );
}

/**
 * Carga las categorías de negocios.
 */
async function seedCategories() {
  for (const [index, c] of CATEGORIES.entries()) {
    const sortOrder =
      c.id === OTHER_CATEGORY_ID
        ? OTHER_CATEGORY_ORDER
        : index;

    await prisma.category.upsert({
      where: {
        id: c.id,
      },
      create: {
        id: c.id,
        name: c.name,
        keywords: c.keywords,
        sortOrder,
      },
      update: {
        name: c.name,
        keywords: c.keywords,
        sortOrder,
      },
    });
  }

  console.log(`✔ ${CATEGORIES.length} categorías`);
}

/**
 * Crea el administrador inicial si todavía no existe.
 */
async function ensureAdmin(
  email: string,
  password: string,
  name: string,
) {
  const exists = await prisma.user.findUnique({
    where: {
      email: email.toLowerCase(),
    },
  });

  if (exists) {
    return;
  }

  await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      name,
      role: 'ADMIN',
      passwordHash: await hasher.hash(password),
    },
  });

  console.log('✔ Administrador creado correctamente');
}

/**
 * Ejecuta la carga inicial de datos.
 */
async function main() {
  console.log('Iniciando carga de datos de Merxys...');

  await seedLocations();

  await seedCategories();

  // Crear administrador únicamente si existen sus credenciales
  if (
    process.env.ADMIN_EMAIL &&
    process.env.ADMIN_PASSWORD
  ) {
    await ensureAdmin(
      process.env.ADMIN_EMAIL,
      process.env.ADMIN_PASSWORD,
      'Administrador Merxys',
    );
  }

  console.log('✔ Carga inicial finalizada correctamente');
}

// Ejecutar el seed y cerrar la conexión
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect()); 