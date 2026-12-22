import { z } from 'zod';
import { departmentCodeSchema, imageInputSchema, municipalityCodeSchema, phoneSchema, requiredText, websiteSchema } from '../common/schemas.js';
import { cleanSpaces } from '../common/text.js';

/** Fotos de portada que puede tener un negocio. */
export const MAX_BUSINESS_PHOTOS = 8;

/**
 * Edición del negocio por su dueño. strictObject: enviar `nit`, `status`, `documentNumber`
 * u `ownerId` responde 400; esos datos no se pueden modificar desde aquí.
 */
export const updateBusinessSchema = z
  .strictObject({
    name: requiredText(120), // nombre del negocio (75 en el registro) o razón social (120)
    categoryId: z.string().min(1).max(40),
    description: requiredText(400),
    hours: z.string().transform(cleanSpaces).pipe(z.string().max(80)).nullable(),
    website: websiteSchema.nullable(), // "" o null = quitar la página web
    phone: phoneSchema,
    address: requiredText(100),
    departmentCode: departmentCodeSchema,
    municipalityCode: municipalityCodeSchema,
    logoUrl: imageInputSchema.nullable(), // imagen nueva, la misma dirección (sin cambio) o null = quitar el logo
    // Fotos de portada (el local, la fachada, dónde queda…), en el orden en que se muestran.
    // Reemplaza la galería completa; [] = quitarlas todas.
    photos: z.array(imageInputSchema).max(MAX_BUSINESS_PHOTOS, `Máximo ${MAX_BUSINESS_PHOTOS} fotos de portada`),
  })
  .partial()
  .refine((v) => (v.departmentCode === undefined) === (v.municipalityCode === undefined), {
    message: 'Envía el departamento y el municipio juntos',
    path: ['municipalityCode'],
  });
export type UpdateBusinessDto = z.infer<typeof updateBusinessSchema>;
