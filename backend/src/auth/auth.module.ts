import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { LocationsModule } from '../locations/locations.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [
    // Registra un guard GLOBAL: toda ruta exige token salvo las marcadas con @Public().
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: { key: config.get('JWT_SECRET', { infer: true }), ttl: config.get('ACCESS_TOKEN_TTL', { infer: true }) },
        // Sin refresh tokens por ahora: al vencer el token se vuelve a iniciar sesión.
        refreshToken: false,
      }),
    }),
    LocationsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuth],
})
export class AuthModule {}
