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

/** Lo que recibe el frontend de su propia cuenta (login, /auth/me, editar perfil): incluye la foto de perfil. */
export interface UserProfile extends AuthUser {
  avatarUrl: string | null;
}

// Le dice a @nestjs/authentication cuál es nuestro tipo de usuario y que no usamos refresh tokens.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
    refreshTokens: false;
  }
}

/** Se lee en CADA petición autenticada: sin la foto, para que sea liviana. */
export const authUserSelect = {
  id: true, email: true, name: true, role: true, status: true,
  business: { select: { id: true } },
} as const;

export const profileSelect = { ...authUserSelect, avatarUrl: true } as const;

type AuthUserRow = { id: string; email: string; name: string; role: Role; status: UserStatus; business: { id: string } | null };

export function toAuthUser(u: AuthUserRow): AuthUser {
  return { id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, businessId: u.business?.id ?? null };
}

export function toProfile(u: AuthUserRow & { avatarUrl: string | null }): UserProfile {
  return { ...toAuthUser(u), avatarUrl: u.avatarUrl };
}
