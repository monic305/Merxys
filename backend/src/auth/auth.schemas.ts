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

/** Cédula de ciudadanía: solo números, 6 a 12 dígitos. */
export const documentNumberSchema = z.string().trim().regex(/^\d{6,12}$/, 'La cédula debe tener solo números (6 a 12 dígitos)');

/** Nombre que tiene una cuenta jurídica creada antes de pedir el representante (migración representante_tipos_producto). */
export const PENDING_REPRESENTATIVE = 'Representante por registrar';

/** Datos comunes a los dos tipos de persona: contacto, negocio, ubicación y contraseña. */
const commonRegistration = {
  email: emailSchema,
  phone: phoneSchema,
  categoryId: z.string().min(1).max(40),
  description: requiredText(400),
  departmentCode: departmentCodeSchema,
  municipalityCode: municipalityCodeSchema,
  address: requiredText(100),
  password: passwordSchema,
  // Casilla obligatoria del formulario: sin aceptar los términos y condiciones no se crea la cuenta.
  acceptTerms: z.literal(true, { error: 'Debes aceptar los términos y condiciones para registrarte' }),
};

/**
 * Registro de dueño de negocio: crea la cuenta y su negocio a la vez.
 *   PERSONA_NATURAL  (emprendedor, comerciante o independiente; negocio a su nombre):
 *       nombre completo + cédula + nombre del negocio. No registra NIT.
 *   PERSONA_JURIDICA (empresa o sociedad constituida legalmente):
 *       razón social (es el nombre que se ve en el buscador) + NIT + nombre del representante.
 *       No registra cédula ni nombre comercial.
 * Objetos estrictos: un campo que no corresponde al tipo elegido (p. ej. NIT en persona natural) da 400.
 * Nadie puede registrarse como ADMIN.
 */
export const registerSchema = z.discriminatedUnion(
  'role',
  [
    z.strictObject({
      role: z.literal('PERSONA_NATURAL'),
      ownerName: requiredText(80), // nombre completo
      documentNumber: documentNumberSchema,
      businessName: requiredText(75), // nombre del negocio
      ...commonRegistration,
    }),
    z.strictObject({
      role: z.literal('PERSONA_JURIDICA'),
      legalName: requiredText(120), // razón social: nombre del negocio en el directorio
      nit: nitSchema,
      representativeName: requiredText(80), // nombre del representante (privado)
      ...commonRegistration,
    }),
  ],
  { error: 'Elige si te registras como persona natural o persona jurídica' },
);
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;
