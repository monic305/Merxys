import { z } from 'zod';
import { cleanSpaces } from './text.js';

/** Texto obligatorio: sin espacios sobrantes, entre 1 y `max` caracteres. */
export const requiredText = (max: number) =>
  z.string().transform(cleanSpaces).pipe(z.string().min(1, 'Es obligatorio').max(max));

/** Identificador UUID en la ruta (/productos/:id). */
export const uuidSchema = z.uuid('Identificador inválido');

export const departmentCodeSchema = z.string().regex(/^\d{2}$/, 'Código de departamento inválido');
export const municipalityCodeSchema = z.string().regex(/^\d{5}$/, 'Código de municipio inválido');

/** Celular colombiano: 10 dígitos empezando por 3. */
export const phoneSchema = z.string().trim().regex(/^3\d{9}$/, 'Escribe un celular colombiano de 10 dígitos');

/**
 * Página web del negocio (opcional). Acepta "minegocio.com" o "www.minegocio.com" y la guarda
 * como "https://minegocio.com". Solo http(s) y con un dominio real (con punto): así un enlace
 * "javascript:" o "data:" nunca llega a la ficha pública. Vacío = sin página web (null).
 */
export const websiteSchema = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .pipe(
    z
      .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: 'Escribe una página web válida (ej. www.minegocio.com)' })
      .max(200, 'La dirección de la página web es demasiado larga')
      .nullable(),
  );

/**
 * Imagen enviada por el frontend: JPEG, PNG o WebP comprimida en el navegador y codificada en base64.
 * Se guarda en la base de datos (columnas de texto): no necesita un servicio de archivos aparte.
 * ~1,5 MB de texto ≈ 1,1 MB de imagen.
 */
export const MAX_IMAGE_CHARS = 1_500_000;
export const imageDataUrlSchema = z
  .string()
  .max(MAX_IMAGE_CHARS, 'La imagen es demasiado pesada')
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Formato de imagen no permitido (usa JPG, PNG o WebP)')
  .refine(hasImageSignature, 'El archivo no es una imagen válida');

/**
 * Imagen dentro de una petición: una NUEVA (data URL, que ImagesService valida con
 * imageDataUrlSchema y sube) o la dirección de una que ya estaba guardada (para conservarla u ordenarla).
 */
export const imageInputSchema = z.string().min(1, 'Imagen vacía').max(MAX_IMAGE_CHARS, 'La imagen es demasiado pesada');

/** Revisa los primeros bytes reales del archivo: el tipo declarado no basta para confiar. */
function hasImageSignature(dataUrl: string): boolean {
  const [, mime, base64] = /^data:image\/(\w+);base64,(.*)$/.exec(dataUrl) ?? [];
  if (!base64) return false;
  const bytes = Buffer.from(base64.slice(0, 24), 'base64');
  if (mime === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'png') return bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (mime === 'webp') return bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}

/** Paginación de listados públicos. */
export const paginationSchema = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
