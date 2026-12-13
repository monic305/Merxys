import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Env } from './config/env.js';

/** Configuración HTTP común a main.ts y a las pruebas e2e (así se prueba lo mismo que corre en producción). */
export function configureApp(app: NestExpressApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Las fotos viajan como imágenes comprimidas en base64 (máx. 8 por producto):
  // 6 MB cubre ese caso y corta peticiones abusivas.
  app.useBodyParser('json', { limit: '6mb' });

  app.use(helmet());
  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }), // solo el frontend autorizado
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // valida los esquemas Zod de cada endpoint
  app.enableShutdownHooks();
  return app;
}
