import { applyDecorators, ForbiddenException, Injectable, SetMetadata, UseGuards, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../generated/prisma/enums.js';
import type { AuthUser } from './auth-user.js';

const ROLE_KEY = 'merxys:role';

/**
 * Restringe un controlador o una ruta a un rol: @RequireRole('ADMIN').
 * La autenticación (¿quién eres?) ya la hizo el guard global; este guard
 * decide la autorización (¿puedes hacer esto?). Sin el rol: 403.
 */
export const RequireRole = (role: Role) => applyDecorators(SetMetadata(ROLE_KEY, role), UseGuards(RolesGuard));

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const role = this.reflector.getAllAndOverride<Role | undefined>(ROLE_KEY, [context.getHandler(), context.getClass()]);
    if (!role) return true;
    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (user?.role !== role) throw new ForbiddenException('No tienes permiso para realizar esta acción');
    return true;
  }
}
