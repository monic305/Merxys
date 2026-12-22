import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { isLocalOrigin, trustedOrigins } from './config/origins.js';

export { isLocalOrigin };

/** Configuración HTTP común a main.ts y a las pruebas e2e (así se prueba lo mismo que corre en producción). */
export function configureApp(app: NestExpressApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Las fotos viajan como imágenes comprimidas en base64 (máx. 8 por producto o portada):
  // 6 MB cubre ese caso y corta peticiones abusivas.
  app.useBodyParser('json', { limit: '6mb' });

  app.use(helmet());
  const allowed = config.get('CORS_ORIGINS', { infer: true });
  const nodeEnv = config.get('NODE_ENV', { infer: true });
  const production = nodeEnv === 'production';
  // Detrás de proxies (Render; Vercel + Render) la IP real del visitante llega en X-Forwarded-For.
  // Sin esto todos compartirían la IP del proxy y el mismo límite de peticiones
  // (10 intentos de login por minuto para TODOS).
  if (production) app.set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));
  app.enableCors({
    // Producción: solo los orígenes de CORS_ORIGINS. En el computador de desarrollo también se acepta
    // el frontend en CUALQUIER puerto de localhost/127.0.0.1: Live Server a veces abre en 5500 en vez
    // de 5501 y entonces el navegador bloqueaba todas las respuestas (el buscador "no encontraba nada").
    origin: (origin: string | undefined, done: (err: Error | null, allow?: boolean) => void) =>
      done(null, !origin || allowed.includes(origin) || (!production && isLocalOrigin(origin))),
    credentials: true, // la cookie de sesión viaja con las peticiones del frontend
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type'],
  });
  // CSRF: rechaza (403) un POST/PATCH/DELETE que venga de otro sitio web, para que una página
  // maliciosa no pueda usar la cookie de sesión del visitante. Usa los encabezados que pone el
  // navegador (Sec-Fetch-Site / Origin), no un token.
  app.enableCsrfProtection({ trustedOrigins: trustedOrigins({ CORS_ORIGINS: allowed, NODE_ENV: nodeEnv }) });
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // valida los esquemas Zod de cada endpoint
  app.enableShutdownHooks();
  return app;
}
