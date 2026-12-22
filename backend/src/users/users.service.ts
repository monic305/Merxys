import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import { profileSelect, toProfile } from '../auth/auth-user.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { ImagesService, type ImageChange } from '../images/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordDto, UpdateProfileDto } from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PasswordHasher,
    private readonly signIn: SignInService,
    private readonly images: ImagesService,
  ) {}

  /** Actualiza nombre, correo y/o foto del usuario autenticado (nunca de otro: el id sale del token). */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    // Foto de perfil: la nueva se sube al servicio de imágenes y se borra la anterior.
    const changes: ImageChange<unknown>[] = [];
    const data = { ...dto };
    if (dto.avatarUrl !== undefined) {
      const current = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { avatarUrl: true } });
      const avatar = await this.images.prepareOne(dto.avatarUrl, current.avatarUrl, `usuarios/${userId}`);
      data.avatarUrl = avatar.value;
      changes.push(avatar);
    }
    try {
      const user = await this.images.commit(changes, () => this.prisma.user.update({ where: { id: userId }, data, select: profileSelect }));
      return toProfile(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ese correo ya está en uso');
      throw error;
    }
  }

  /**
   * Cambia la contraseña (exige la actual) y cierra la sesión en TODOS los dispositivos donde
   * estaba abierta: si alguien más tenía la cuenta abierta, queda fuera de inmediato.
   * Este navegador recibe una sesión nueva para que el usuario no tenga que volver a entrar.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const found = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!(await this.hasher.verify(dto.currentPassword, found.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await this.hasher.hash(dto.newPassword) } });
    await this.signIn.signOutEverywhere(userId); // borra todas sus filas en `sesiones`
    const { session } = await this.signIn.signIn(userId, { method: 'password' });
    return { expiresAt: session.expiresAt };
  }
}
