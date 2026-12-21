import { z } from 'zod';
import { requiredText } from '../common/schemas.js';

/**
 * Nueva categoría (tipo de negocio). `keywords` son otros nombres con los que la gente busca
 * la categoría completa (como "belleza estética"); opcional: el nombre ya cuenta.
 */
export const createCategorySchema = z.strictObject({
  name: requiredText(60),
  keywords: z.string().trim().max(300).optional(),
});
export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
