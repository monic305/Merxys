import { z } from 'zod';
import { documentNumberSchema, nitSchema } from '../auth/auth.schemas.js';
import { paginationSchema } from '../common/schemas.js';

export const adminBusinessesQuerySchema = z.object({
  status: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
  categoryId: z.string().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  page: paginationSchema.page,
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AdminBusinessesQuery = z.infer<typeof adminBusinessesQuerySchema>;

/**
 * Corrección del documento del dueño (solo el administrador; el dueño no puede).
 * Se envía UNO: `nit` si el negocio es de persona jurídica, `documentNumber` (cédula) si es de
 * persona natural. El servicio comprueba que corresponda al tipo de persona del dueño.
 */
export const updateLegalIdSchema = z
  .strictObject({ nit: nitSchema.optional(), documentNumber: documentNumberSchema.optional() })
  .refine((v) => (v.nit === undefined) !== (v.documentNumber === undefined), {
    message: 'Envía el NIT o la cédula (solo uno)',
  });
export type UpdateLegalIdDto = z.infer<typeof updateLegalIdSchema>;
