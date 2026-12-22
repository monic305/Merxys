import type { Env } from './env.js';

/** http(s)://localhost:<puerto> o http(s)://127.0.0.1:<puerto>: el propio computador. */
export function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
}

/** Puertos donde suele abrir el frontend en el computador (ng serve 4200, Live Server 5500-5510, Vite, http-server). */
const DEV_PORTS = [4200, ...Array.from({ length: 11 }, (_, i) => 5500 + i), 5173, 8080];

/**
 * Páginas que pueden usar la cookie de sesión para cambiar datos (POST, PATCH, DELETE) aunque
 * estén en otro origen que la API. En producción el frontend llama a la API por el mismo dominio
 * (Vercel reenvía /api a Render), pero se lista igual por si se llama directo.
 * En desarrollo, además, el frontend de Live Server (otro puerto = otro origen).
 * Todo lo demás se rechaza: así otro sitio web no puede actuar con la sesión del usuario (CSRF).
 */
export function trustedOrigins(env: Pick<Env, 'CORS_ORIGINS' | 'NODE_ENV'>): string[] {
  const list = new Set(env.CORS_ORIGINS);
  if (env.NODE_ENV !== 'production') {
    for (const host of ['localhost', '127.0.0.1']) for (const port of DEV_PORTS) list.add(`http://${host}:${port}`);
  }
  return [...list];
}
