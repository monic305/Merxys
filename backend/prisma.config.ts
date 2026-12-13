// Configuración de la CLI de Prisma 7 (migraciones, seed y conexión).
// Prisma 7 no carga .env por sí solo: dotenv lo hace aquí.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // process.env (y no env()) para que `prisma generate` funcione aunque no exista DATABASE_URL (p. ej. en CI)
    url: process.env.DATABASE_URL ?? '',
  },
});
