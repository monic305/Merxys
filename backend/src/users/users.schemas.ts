import { z } from 'zod';
import { emailSchema, passwordSchema } from '../auth/auth.schemas.js';
import { requiredText } from '../common/schemas.js';

// strictObject: si llega un campo no permitido (role, status, documentNumber...) responde 400.
export const updateProfileSchema = z
  .strictObject({ name: requiredText(80), email: emailSchema })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'No hay cambios para guardar');
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
