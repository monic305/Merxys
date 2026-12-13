import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'vitest/config';

// Las pruebas e2e usan una base de datos APARTE (merxys_test) en el mismo PostgreSQL de Docker,
// para no tocar los datos de desarrollo. Se crea y migra sola (test/global-setup.ts).
const env = loadEnv({ quiet: true }).parsed ?? {};
const databaseUrl = (env.DATABASE_URL ?? process.env.DATABASE_URL ?? '').replace(/\/merxys(\?|$)/, '/merxys_test$1');

const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: databaseUrl,
  JWT_SECRET: env.JWT_SECRET ?? process.env.JWT_SECRET ?? '',
  ACCESS_TOKEN_TTL: '15m',
  TEST_ADMIN_EMAIL: 'admin@test.merxys.dev',
  TEST_ADMIN_PASSWORD: 'admin-test-1234',
};
// globalSetup corre en este mismo proceso: necesita las variables aquí también.
Object.assign(process.env, testEnv);

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    env: testEnv,
  },
});
