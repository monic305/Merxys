import { z } from 'zod';
import { paginationSchema } from '../common/schemas.js';

export const adminBusinessesQuerySchema = z.object({
  status: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
  categoryId: z.string().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  page: paginationSchema.page,
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AdminBusinessesQuery = z.infer<typeof adminBusinessesQuerySchema>;
