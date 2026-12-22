import { z } from 'zod';
import { CLOUDINARY_URL_PATTERN } from '../images/cloudinary.storage.js';

/**
 * Variables de entorno que necesita el backend. Se validan al arrancar:
 * si falta una obligatoria, la app no inicia (mejor que fallar en la primera petición).
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'DATABASE_URL debe empezar por postgresql://'),
  // Sesión del navegador (cookie HttpOnly guardada en la tabla `sesiones`):
  // SESSION_TTL = duración máxima; SESSION_IDLE_TTL = se cierra sola tras ese tiempo sin usarla.
  SESSION_TTL: z.string().regex(/^\d+[mhd]$/, 'Usa minutos, horas o días: 30m, 8h, 7d').default('7d'),
  SESSION_IDLE_TTL: z.string().regex(/^\d+[mhd]$/, 'Usa minutos, horas o días: 30m, 8h, 7d').default('1d'),
  // Orígenes del frontend autorizados (separados por coma, sin "/" al final): https://merxys.vercel.app
  CORS_ORIGINS: z
    .string()
    .default('http://127.0.0.1:5501,http://localhost:5501')
    .transform((v) => v.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)),
  // Cuántos proxies hay delante de la API (para conocer la IP real del visitante en el límite de
  // peticiones). Render = 1; Vercel (reenvía /api) + Render = 2.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  // Servicio de imágenes (Cloudinary → Dashboard → "API environment variable"):
  // cloudinary://<api_key>:<api_secret>@<cloud_name>. Obligatorio en producción; sin él (desarrollo
  // y pruebas) las fotos se guardan dentro de la base de datos.
  CLOUDINARY_URL: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().regex(CLOUDINARY_URL_PATTERN, 'Debe tener la forma cloudinary://<api_key>:<api_secret>@<cloud_name>').optional(),
  ),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && !env.CLOUDINARY_URL) {
    ctx.addIssue({ code: 'custom', path: ['CLOUDINARY_URL'], message: 'En producción las fotos van a Cloudinary: define CLOUDINARY_URL' });
  }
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
