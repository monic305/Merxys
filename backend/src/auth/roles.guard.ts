import { applyDecorators, ForbiddenException, Injectable, SetMetadata, UseGuards, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../generated/prisma/enums.js';
import type { AuthUser } from './auth-user.js';

const ROLE_KEY = 'merxys:role';

/**
 * Restringe un controlador o una ruta a uno o varios roles: @RequireRole('ADMIN')
 * o @RequireRole(...OWNER_ROLES) para los dueños de negocio (persona natural o jurídica).
 * La autenticación (¿quién eres?) ya la hizo el guard global; este guard
 * decide la autorización (¿puedes hacer esto?). Sin el rol: 403.
 */
export const RequireRole = (...roles: Role[]) => applyDecorators(SetMetadata(ROLE_KEY, roles), UseGuards(RolesGuard));

/** Dueños de negocio (persona natural o jurídica): mismos permisos. */
export const OWNER_ROLES = ['PERSONA_NATURAL', 'PERSONA_JURIDICA'] as const satisfies Role[];

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLE_KEY, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('No tienes permiso para realizar esta acción');
    return true;
  }
}
