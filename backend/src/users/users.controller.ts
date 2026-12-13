import { Body, Controller, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { AuthUser } from '../auth/auth-user.js';
import { changePasswordSchema, updateProfileSchema, type ChangePasswordDto, type UpdateProfileDto } from './users.schemas.js';
import { UsersService } from './users.service.js';

/** Perfil del usuario autenticado (admin o empresario). Requiere token. */
@Controller('users/me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body({ schema: updateProfileSchema }) body: UpdateProfileDto) {
    return this.users.updateProfile(user.id, body);
  }

  @Patch('password')
  @HttpCode(204)
  async changePassword(@CurrentUser() user: AuthUser, @Body({ schema: changePasswordSchema }) body: ChangePasswordDto) {
    await this.users.changePassword(user.id, body);
  }
}
