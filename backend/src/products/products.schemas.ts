import { z } from 'zod';
import { MAX_IMAGE_CHARS, requiredText } from '../common/schemas.js';
import { cleanSpaces } from '../common/text.js';

export const MAX_PHOTOS = 8;

/**
 * Cada foto es una imagen nueva (data URL validado) o la URL de una foto que el
 * producto YA tenía (para conservarla o reordenarla). El servicio comprueba lo segundo:
 * no se aceptan URLs arbitrarias.
 */
const photoSchema = z.string().min(1).max(MAX_IMAGE_CHARS);

const productFields = {
  type: z.enum(['PRODUCT', 'SERVICE']).default('PRODUCT'),
  name: requiredText(80),
  description: z.string().transform(cleanSpaces).pipe(z.string().max(500)).default(''),
  price: z.number().int('El precio debe ser un valor entero en pesos').positive('Escribe el precio').max(9_999_999_999),
  category: requiredText(40), // agrupación propia: "Portátiles", "Bebidas"...
  photos: z.array(photoSchema).max(MAX_PHOTOS, `Máximo ${MAX_PHOTOS} fotos`).default([]),
};

export const createProductSchema = z.strictObject(productFields);
export type CreateProductDto = z.infer<typeof createProductSchema>;

// En la edición todo es opcional (sin valores por defecto) para no borrar lo que no se envía.
export const updateProductSchema = z
  .strictObject({
    type: productFields.type.unwrap(),
    name: productFields.name,
    description: z.string().transform(cleanSpaces).pipe(z.string().max(500)),
    price: productFields.price,
    category: productFields.category,
    photos: z.array(photoSchema).max(MAX_PHOTOS, `Máximo ${MAX_PHOTOS} fotos`),
  })
  .partial();
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
