import { z } from 'zod';
import { departmentCodeSchema, imageDataUrlSchema, municipalityCodeSchema, phoneSchema, requiredText } from '../common/schemas.js';
import { cleanSpaces } from '../common/text.js';

/**
 * Edición del negocio por su dueño. strictObject: enviar `nit`, `status`, `documentNumber`
 * u `ownerId` responde 400; esos datos no se pueden modificar desde aquí.
 */
export const updateBusinessSchema = z
  .strictObject({
    name: requiredText(75),
    categoryId: z.string().min(1).max(40),
    description: requiredText(400),
    hours: z.string().transform(cleanSpaces).pipe(z.string().max(80)).nullable(),
    phone: phoneSchema,
    address: requiredText(100),
    departmentCode: departmentCodeSchema,
    municipalityCode: municipalityCodeSchema,
    logoUrl: imageDataUrlSchema.nullable(), // null = quitar el logo
  })
  .partial()
  .refine((v) => (v.departmentCode === undefined) === (v.municipalityCode === undefined), {
    message: 'Envía el departamento y el municipio juntos',
    path: ['municipalityCode'],
  });
export type UpdateBusinessDto = z.infer<typeof updateBusinessSchema>;
