import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { duplicateDocumentMessage, sameDocumentWhere } from '../common/documents.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { LocationsService } from '../locations/locations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { profileSelect, toProfile, type UserProfile } from './auth-user.js';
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

    // Cédula (persona natural) o NIT (persona jurídica): una sola columna y nunca repetida.
    // El NIT se compara sin dígito de verificación: "900123456" y "900123456-7" son el mismo.
    const isNit = dto.role === 'PERSONA_JURIDICA';
    const document = isNit ? dto.nit : dto.documentNumber;
    const [emailTaken, documentTaken] = await Promise.all([
      this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } }),
      this.prisma.user.findFirst({ where: sameDocumentWhere(document), select: { id: true } }),
    ]);
    if (emailTaken) throw new ConflictException('Ya existe una cuenta con ese correo');
    if (documentTaken) throw new ConflictException(duplicateDocumentMessage(isNit));

    const passwordHash = await this.hasher.hash(dto.password);
    try {
      // Creación anidada = una transacción: si falla el negocio, tampoco queda el usuario.
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          // propietario: nombre completo (natural) o nombre del representante (jurídica); cedula_o_nit: su cédula o su NIT
          name: isNit ? dto.representativeName : dto.ownerName,
          documentNumber: document,
          passwordHash,
          role: dto.role,
          business: {
            create: {
              name: isNit ? dto.legalName : dto.businessName, // la razón social es el nombre de la empresa en el buscador
              categoryId: dto.categoryId,
              description: dto.description,
              phone: dto.phone,
              address: dto.address,
              municipalityCode: dto.municipalityCode,
            },
          },
        },
        select: profileSelect,
      });
      return this.session(toProfile(user));
    } catch (error) {
      // Dos registros simultáneos con el mismo correo o documento: lo resuelven los índices únicos.
      if (isUniqueViolation(error)) throw new ConflictException(`El correo o ${isNit ? 'el NIT' : 'la cédula'} ya están registrados`);
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const found = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { ...profileSelect, passwordHash: true } });
    // verify() revisa un hash ficticio si el correo no existe: el tiempo de respuesta
    // no revela qué correos están registrados.
    const valid = await this.hasher.verify(dto.password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (found.status === 'BLOCKED') throw blockedException(); // solo se informa con la clave correcta

    if (this.hasher.needsRehash(found.passwordHash)) {
      await this.prisma.user.update({ where: { id: found.id }, data: { passwordHash: await this.hasher.hash(dto.password) } });
    }
    return this.session(toProfile(found));
  }

  /** GET /auth/me: datos de la propia cuenta, con la foto de perfil. */
  async me(userId: string): Promise<UserProfile> {
    return toProfile(await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect }));
  }

  private async session(user: UserProfile) {
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
