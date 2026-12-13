import { z } from 'zod';

/**
 * Variables de entorno que necesita el backend. Se validan al arrancar:
 * si falta una obligatoria, la app no inicia (mejor que fallar en la primera petición).
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  // HS256 exige al menos 32 bytes. Generar con: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  ACCESS_TOKEN_TTL: z.string().default('8h'),
  // Orígenes del frontend autorizados (separados por coma)
  CORS_ORIGINS: z
    .string()
    .default('http://127.0.0.1:5501,http://localhost:5501')
    .transform((v) => v.split(',').map((o) => o.trim()).filter(Boolean)),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Variables de entorno inválidas:\n${issues}`);
  }
  return result.data;
}
