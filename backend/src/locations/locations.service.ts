import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  departments() {
    return this.prisma.department.findMany({ select: { code: true, name: true, kind: true }, orderBy: { name: 'asc' } });
  }

  async municipalities(departmentCode: string) {
    const department = await this.prisma.department.findUnique({ where: { code: departmentCode }, select: { code: true } });
    if (!department) throw new NotFoundException('Departamento no encontrado');
    return this.prisma.municipality.findMany({
      where: { departmentCode },
      select: { code: true, name: true, kind: true },
      orderBy: { name: 'asc' },
    });
  }

  async municipality(code: string) {
    const municipality = await this.prisma.municipality.findUnique({
      where: { code },
      select: { code: true, name: true, kind: true, department: { select: { code: true, name: true, kind: true } } },
    });
    if (!municipality) throw new NotFoundException('Municipio no encontrado');
    return municipality;
  }

  /** Regla del negocio: el municipio elegido debe pertenecer al departamento indicado. */
  async assertBelongs(departmentCode: string, municipalityCode: string): Promise<void> {
    const found = await this.prisma.municipality.findFirst({
      where: { code: municipalityCode, departmentCode },
      select: { code: true },
    });
    if (!found) throw new BadRequestException('El municipio no pertenece al departamento seleccionado');
  }
}
