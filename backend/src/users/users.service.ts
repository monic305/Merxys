import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { profileSelect, toProfile } from '../auth/auth-user.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordDto, UpdateProfileDto } from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly hasher: PasswordHasher) {}

  /** Actualiza nombre, correo y/o foto del usuario autenticado (nunca de otro: el id sale del token). */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    try {
      const user = await this.prisma.user.update({ where: { id: userId }, data: dto, select: profileSelect });
      return toProfile(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ese correo ya está en uso');
      throw error;
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const found = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!(await this.hasher.verify(dto.currentPassword, found.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await this.hasher.hash(dto.newPassword) } });
  }
}
