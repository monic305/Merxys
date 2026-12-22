import { Injectable } from '@nestjs/common';
import { AuthenticationStorage, type SessionRecord, type SessionStore } from '@nestjs/authentication';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type SessionRow = Prisma.SessionGetPayload<object>;

/**
 * Guarda las sesiones del navegador en la tabla `sesiones` (PostgreSQL), en lugar de la memoria:
 * sobreviven a un reinicio de la API y permiten "cerrar sesión en todos los dispositivos".
 * `id` es el SHA-256 del token de la cookie: con un volcado de la tabla nadie puede iniciar sesión.
 * Cada regla sigue el contrato de `SessionStore` de @nestjs/authentication.
 */
@Injectable()
export class PrismaSessionStore implements SessionStore {
  constructor(private readonly prisma: PrismaService, storage: AuthenticationStorage) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Buen momento para borrar las sesiones vencidas: la tabla no crece sin límite.
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await this.prisma.session.create({
      data: {
        id: record.id,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        lastActiveAt: record.lastActiveAt,
        mfa: record.mfa ?? null,
        metadata: (record.metadata as Prisma.InputJsonValue | undefined) ?? undefined,
      },
    });
  }

  /** Solo hacia adelante y solo si la sesión sigue existiendo: una escritura condicional. */
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.prisma.session.updateMany({ where: { id, lastActiveAt: { lt: lastActiveAt } }, data: { lastActiveAt } });
  }

  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.session.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}

/** Los campos opcionales vuelven ausentes (undefined), nunca null, como pide el contrato. */
function toRecord(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastActiveAt: row.lastActiveAt,
    ...(row.mfa === 'pending' || row.mfa === 'verified' ? { mfa: row.mfa } : {}),
    ...(row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? { metadata: row.metadata as Record<string, unknown> }
      : {}),
  };
}
