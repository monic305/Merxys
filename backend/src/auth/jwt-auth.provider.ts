import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import { authUserSelect, toAuthUser, type AuthUser } from './auth-user.js';

/**
 * Lee el encabezado `Authorization: Bearer <token>`, verifica la firma y la expiración del JWT
 * y carga el usuario desde la base de datos en CADA petición. Así, si el administrador bloquea
 * una cuenta, el bloqueo aplica de inmediato aunque el token siga vigente.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(private readonly prisma: PrismaService, registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  async validate({ sub }: JwtClaims) {
    if (!sub) return null;
    const user = await this.prisma.user.findUnique({ where: { id: sub }, select: authUserSelect });
    if (!user) return null; // usuario eliminado: 401
    if (user.status === 'BLOCKED') throw blockedException();
    return toAuthUser(user);
  }
}

/** 403 con un código que el frontend reconoce para mostrar la alerta de cuenta bloqueada. */
export function blockedException() {
  return new ForbiddenException({
    statusCode: 403,
    errorCode: 'USER_BLOCKED',
    message: 'Tu usuario está bloqueado. Comunícate con soporte@merxys.co',
  });
}
