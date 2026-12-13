import { execSync } from 'node:child_process';

/**
 * Antes de las pruebas: aplica las migraciones a merxys_test (la crea si no existe)
 * y carga ubicaciones, categorías y un administrador de prueba (sin datos demo).
 */
export default function setup() {
  if (!process.env.DATABASE_URL?.includes('/merxys_test')) {
    throw new Error('Las pruebas e2e deben usar la base de datos merxys_test');
  }
  const env = {
    ...process.env,
    SEED_DEMO: 'false',
    ADMIN_EMAIL: process.env.TEST_ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.TEST_ADMIN_PASSWORD,
  };
  execSync('npx prisma migrate deploy', { env, stdio: 'inherit' });
  execSync('npx prisma db seed', { env, stdio: 'inherit' });
}
