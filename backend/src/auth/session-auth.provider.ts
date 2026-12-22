import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import { authUserSelect, toAuthUser, type AuthUser } from './auth-user.js';

/**
 * Lee la cookie de sesión (HttpOnly: el JavaScript de la página no la puede leer, así que un
 * script malicioso tampoco puede robarla), busca la sesión en la tabla `sesiones` y carga el
 * usuario desde la base de datos en CADA petición. Así:
 *   - si el administrador bloquea una cuenta, el bloqueo aplica de inmediato;
 *   - si el usuario cambia su contraseña, sus otras sesiones ya no existen y quedan cerradas.
 * Una petición que cambia datos (POST, PATCH, DELETE) desde otro sitio web no cuenta como
 * sesión iniciada (protección CSRF de @nestjs/authentication).
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<AuthUser> {
  constructor(private readonly prisma: PrismaService, registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  async validate({ userId }: SessionRecord) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: authUserSelect });
    if (!user) return null; // usuario eliminado: la sesión termina (401)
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
