import { Body, Controller, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../auth/auth-user.js';
import { AUTH_LIMIT } from '../auth/throttle.js';
import { changePasswordSchema, updateProfileSchema, type ChangePasswordDto, type UpdateProfileDto } from './users.schemas.js';
import { UsersService } from './users.service.js';

/** Perfil del usuario autenticado (admin o empresario). Requiere sesión. */
@Controller('users/me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body({ schema: updateProfileSchema }) body: UpdateProfileDto) {
    return this.users.updateProfile(user.id, body);
  }

  /**
   * PATCH /api/users/me/password → 200 { expiresAt }. Cierra la sesión en TODOS los dispositivos
   * y abre una nueva solo en este navegador (nueva cookie). Mismo límite que el login: 10 por minuto.
   */
  @Patch('password')
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  changePassword(@CurrentUser() user: AuthUser, @Body({ schema: changePasswordSchema }) body: ChangePasswordDto) {
    return this.users.changePassword(user.id, body);
  }
}
