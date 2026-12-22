/**
 * Dónde se guardan las imágenes (fotos de portada, logos, fotos de productos y de perfil).
 * La base de datos solo guarda la dirección que devuelve `save()`.
 *
 * - CloudinaryStorage: producción (y desarrollo si se define CLOUDINARY_URL).
 * - InlineStorage: desarrollo y pruebas sin Cloudinary; deja la imagen dentro de la base, como antes.
 */
export abstract class ImageStorage {
  /** Guarda una imagen (data URL ya validado) dentro de `folder` y devuelve su dirección pública. */
  abstract save(dataUrl: string, folder: string): Promise<string>;
  /** Borra imágenes que ya no se usan. Ignora las direcciones que no son suyas. */
  abstract remove(urls: string[]): Promise<void>;
}

/** Sin servicio de imágenes: la "dirección" es la propia imagen en base64. */
export class InlineStorage extends ImageStorage {
  save(dataUrl: string): Promise<string> {
    return Promise.resolve(dataUrl);
  }

  remove(): Promise<void> {
    return Promise.resolve();
  }
}
