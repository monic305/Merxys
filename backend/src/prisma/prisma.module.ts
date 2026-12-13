import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global a propósito: es infraestructura que usan todos los módulos (una sola conexión/pool).
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
