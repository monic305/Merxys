import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from './auth-user.js';
import { loginSchema, registerSchema, type LoginDto, type RegisterDto } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

// Límite estricto contra fuerza bruta: 10 intentos por minuto por IP.
const AUTH_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /api/auth/register → 201 { accessToken, expiresIn, user } */
  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterDto) {
    return this.auth.register(body);
  }

  /** POST /api/auth/login → 200 { accessToken, expiresIn, user } | 401 | 403 USER_BLOCKED */
  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginDto) {
    return this.auth.login(body);
  }

  /** GET /api/auth/me → usuario de la sesión actual, con su foto de perfil (valida el token). */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
