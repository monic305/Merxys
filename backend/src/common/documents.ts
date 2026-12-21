/**
 * Cédula o NIT del dueño (columna usuarios.cedula_o_nit).
 * Dos cuentas no pueden tener el mismo número. El NIT se compara SIN dígito de verificación:
 * "900123456-7", "900123456-3" y "900123456" son el mismo NIT. La base de datos lo garantiza
 * con un índice único sobre split_part(cedula_o_nit, '-', 1); estas funciones permiten
 * responder antes con un mensaje claro.
 */
import type { Prisma } from '../generated/prisma/client.js';

/** "900123456-7" -> "900123456"; una cédula queda igual. */
export const documentBase = (document: string): string => document.split('-')[0];

/** Filtro de Prisma: cuentas con el mismo número (con o sin dígito de verificación). */
export function sameDocumentWhere(document: string, exceptUserId?: string): Prisma.UserWhereInput {
  const base = documentBase(document);
  return {
    ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
    OR: [{ documentNumber: base }, { documentNumber: { startsWith: `${base}-` } }],
  };
}

/** Mensaje para un número ya registrado, según el tipo de documento que se intentó usar. */
export const duplicateDocumentMessage = (isNit: boolean): string =>
  isNit ? 'Ese NIT ya está registrado en otra cuenta' : 'Esa cédula ya está registrada en otra cuenta';
