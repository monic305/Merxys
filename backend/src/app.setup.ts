import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Env } from './config/env.js';

/** http(s)://localhost:<puerto> o http(s)://127.0.0.1:<puerto>: el propio computador. */
export function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
}

/** Configuración HTTP común a main.ts y a las pruebas e2e (así se prueba lo mismo que corre en producción). */
export function configureApp(app: NestExpressApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Las fotos viajan como imágenes comprimidas en base64 (máx. 8 por producto):
  // 6 MB cubre ese caso y corta peticiones abusivas.
  app.useBodyParser('json', { limit: '6mb' });

  app.use(helmet());
  const allowed = config.get('CORS_ORIGINS', { infer: true });
  const production = config.get('NODE_ENV', { infer: true }) === 'production';
  // En Render la API está detrás de un proxy: sin esto todos los visitantes tendrían la IP del proxy
  // y compartirían el mismo límite de peticiones (10 intentos de login por minuto para TODOS).
  if (production) app.set('trust proxy', 1);
  app.enableCors({
    // Producción: solo los orígenes de CORS_ORIGINS. En el computador de desarrollo también se acepta
    // el frontend en CUALQUIER puerto de localhost/127.0.0.1: Live Server a veces abre en 5500 en vez
    // de 5501 y entonces el navegador bloqueaba todas las respuestas (el buscador "no encontraba nada").
    origin: (origin: string | undefined, done: (err: Error | null, allow?: boolean) => void) =>
      done(null, !origin || allowed.includes(origin) || (!production && isLocalOrigin(origin))),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // valida los esquemas Zod de cada endpoint
  app.enableShutdownHooks();
  return app;
}
