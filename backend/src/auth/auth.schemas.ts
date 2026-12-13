import { z } from 'zod';
import { departmentCodeSchema, municipalityCodeSchema, phoneSchema, requiredText } from '../common/schemas.js';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Escribe un correo válido').max(120));
export const passwordSchema = z.string().min(8, 'La contraseña debe tener mínimo 8 caracteres').max(128);

/** NIT colombiano: 6 a 12 dígitos y dígito de verificación opcional. Se guarda como "900123456-7". */
export const nitSchema = z
  .string()
  .transform((v) => v.replace(/[.\s]/g, ''))
  .pipe(z.string().regex(/^\d{6,12}(-?\d)?$/, 'Revisa el NIT (ej. 900123456-7)'))
  .transform((v) => (v.includes('-') || v.length <= 9 ? v : `${v.slice(0, -1)}-${v.slice(-1)}`));

/** Registro de empresario: crea la cuenta y su negocio a la vez (formulario de 2 pasos del frontend). */
export const registerSchema = z.strictObject({
  // Paso 1: propietario
  ownerName: requiredText(80),
  documentNumber: z.string().trim().regex(/^\d{6,12}$/, 'La cédula debe tener solo números (6 a 12 dígitos)'),
  phone: phoneSchema,
  email: emailSchema,
  password: passwordSchema,
  // Paso 2: negocio
  businessName: requiredText(75),
  nit: nitSchema,
  categoryId: z.string().min(1).max(40),
  description: requiredText(400),
  departmentCode: departmentCodeSchema,
  municipalityCode: municipalityCodeSchema,
  address: requiredText(100),
});
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;
