import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { LocationsService } from '../locations/locations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { authUserSelect, toAuthUser, type AuthUser } from './auth-user.js';
import type { LoginDto, RegisterDto } from './auth.schemas.js';
import { blockedException } from './jwt-auth.provider.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly locations: LocationsService,
  ) {}

  /** Crea el usuario dueño y su negocio (estado PENDIENTE) en una sola transacción. */
  async register(dto: RegisterDto) {
    await this.locations.assertBelongs(dto.departmentCode, dto.municipalityCode);
    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId }, select: { id: true } });
    if (!category) throw new BadRequestException('Tipo de negocio no válido');

    const nitBase = dto.nit.split('-')[0];
    const [emailTaken, nitTaken] = await Promise.all([
      this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } }),
      this.prisma.business.findFirst({ where: { OR: [{ nit: nitBase }, { nit: { startsWith: `${nitBase}-` } }] }, select: { id: true } }),
    ]);
    if (emailTaken) throw new ConflictException('Ya existe una cuenta con ese correo');
    if (nitTaken) throw new ConflictException('Ese NIT ya está registrado');

    const passwordHash = await this.hasher.hash(dto.password);
    try {
      // Creación anidada = una transacción: si falla el negocio, tampoco queda el usuario.
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          name: dto.ownerName,
          documentNumber: dto.documentNumber,
          passwordHash,
          role: 'OWNER',
          business: {
            create: {
              name: dto.businessName,
              nit: dto.nit,
              categoryId: dto.categoryId,
              description: dto.description,
              phone: dto.phone,
              address: dto.address,
              municipalityCode: dto.municipalityCode,
            },
          },
        },
        select: authUserSelect,
      });
      return this.session(toAuthUser(user));
    } catch (error) {
      // Dos registros simultáneos con el mismo correo/NIT: lo resuelve la restricción UNIQUE.
      if (isUniqueViolation(error)) throw new ConflictException('El correo o el NIT ya están registrados');
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const found = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { ...authUserSelect, passwordHash: true } });
    // verify() revisa un hash ficticio si el correo no existe: el tiempo de respuesta
    // no revela qué correos están registrados.
    const valid = await this.hasher.verify(dto.password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (found.status === 'BLOCKED') throw blockedException(); // solo se informa con la clave correcta

    if (this.hasher.needsRehash(found.passwordHash)) {
      await this.prisma.user.update({ where: { id: found.id }, data: { passwordHash: await this.hasher.hash(dto.password) } });
    }
    return this.session(toAuthUser(found));
  }

  private async session(user: AuthUser) {
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
