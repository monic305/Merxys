import { Prisma } from '../generated/prisma/client.js';

/** true si el error es una violación de unicidad (correo o NIT repetido en una carrera entre dos peticiones). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
