import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import type { Env } from '../config/env.js';
import { pgConnection } from './pg-connection.js';

/**
 * Único punto de acceso a PostgreSQL. Los servicios de cada módulo lo inyectan
 * y usan sus modelos (this.prisma.business.findMany(...)).
 * Prisma 7 se conecta mediante un "driver adapter": aquí, el driver `pg`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    super({ adapter: new PrismaPg(pgConnection(config.get('DATABASE_URL', { infer: true }))) });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
