import { z } from 'zod';
import { uuidSchema } from '../common/schemas.js';

/**
 * POST /api/visits. `visitorId`: número aleatorio que el navegador del visitante genera una vez
 * y guarda (no identifica a la persona). Sin `businessId` = visita al buscador (página de inicio).
 */
export const visitSchema = z.strictObject({
  visitorId: uuidSchema,
  businessId: uuidSchema.optional(),
});
export type VisitDto = z.infer<typeof visitSchema>;
