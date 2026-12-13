import { z } from 'zod';
import { departmentCodeSchema, municipalityCodeSchema, paginationSchema } from '../common/schemas.js';

/** GET /api/search?q=&departmentCode=&municipalityCode=&categoryId=&page=&limit= */
export const searchQuerySchema = z.object({
  q: z.string().max(120).default(''),
  departmentCode: departmentCodeSchema.optional(),
  municipalityCode: municipalityCodeSchema.optional(),
  categoryId: z.string().max(40).optional(),
  ...paginationSchema,
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;
