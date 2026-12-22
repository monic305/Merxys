import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from './auth-user.js';
import { loginSchema, registerSchema, type LoginDto, type RegisterDto } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { AUTH_LIMIT } from './throttle.js';

/**
 * Sesión del navegador. Login y registro responden con Set-Cookie (cookie HttpOnly, SameSite=Strict):
 * el navegador la envía sola en cada petición y el JavaScript de la página nunca ve el token.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /api/auth/register → 201 { user, expiresAt } + cookie de sesión */
  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterDto) {
    return this.auth.register(body);
  }

  /** POST /api/auth/login → 200 { user, expiresAt } + cookie | 401 | 403 USER_BLOCKED */
  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginDto) {
    return this.auth.login(body);
  }

  /** POST /api/auth/logout → 204 y borra la cookie (aunque la sesión ya hubiera vencido). */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout() {
    await this.auth.logout();
  }

  /** GET /api/auth/me → usuario de la sesión actual, con su foto de perfil (valida la cookie). */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
