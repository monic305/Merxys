import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { trustedOrigins } from '../config/origins.js';
import { LocationsModule } from '../locations/locations.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginAttempts } from './login-attempts.js';
import { PrismaSessionStore } from './prisma-session.store.js';
import { SessionAuth } from './session-auth.provider.js';

@Module({
  imports: [
    // Registra un guard GLOBAL: toda ruta exige sesión salvo las marcadas con @Public().
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const production = config.get('NODE_ENV', { infer: true }) === 'production';
        return {
          // Sesión en cookie HttpOnly + tabla `sesiones` (sin JWT en el navegador).
          session: {
            absoluteTtl: config.get('SESSION_TTL', { infer: true }),
            idleTtl: config.get('SESSION_IDLE_TTL', { infer: true }),
            // Producción (HTTPS): cookie "__Host-sid" Secure + SameSite=Strict. En el computador
            // (http://127.0.0.1) Secure se desactiva y se llama "sid".
            cookie: { secure: production, sameSite: 'strict' },
            trustedOrigins: trustedOrigins({
              CORS_ORIGINS: config.get('CORS_ORIGINS', { infer: true }),
              NODE_ENV: config.get('NODE_ENV', { infer: true }),
            }),
            // Se guarda con cada sesión (para auditoría): navegador e IP con que se inició.
            metadata: (req) => ({ userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200), ip: req.ip }),
          },
          refreshToken: false,
        };
      },
    }),
    LocationsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, LoginAttempts, PrismaSessionStore, SessionAuth],
})
export class AuthModule {}
