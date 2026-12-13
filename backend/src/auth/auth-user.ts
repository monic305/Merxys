import type { Role, UserStatus } from '../generated/prisma/enums.js';

/** Usuario autenticado disponible en cada petición (@CurrentUser()). Nunca incluye el hash de la contraseña. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  businessId: string | null;
}

// Le dice a @nestjs/authentication cuál es nuestro tipo de usuario y que no usamos refresh tokens.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
    refreshTokens: false;
  }
}

export const authUserSelect = {
  id: true, email: true, name: true, role: true, status: true,
  business: { select: { id: true } },
} as const;

export function toAuthUser(u: { id: string; email: string; name: string; role: Role; status: UserStatus; business: { id: string } | null }): AuthUser {
  return { id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, businessId: u.business?.id ?? null };
}
