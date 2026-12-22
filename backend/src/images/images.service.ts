import { BadGatewayException, BadRequestException, Injectable, Logger } from '@nestjs/common';
import { imageDataUrlSchema } from '../common/schemas.js';
import { ImageStorage } from './image-storage.js';

/** Resultado de preparar un cambio de imágenes, antes de guardarlo en la base. */
export interface ImageChange<T = string[]> {
  /** Lo que se guarda en la base: direcciones (o null para "sin imagen"). */
  value: T;
  /** Subidas en este cambio: se borran si la escritura en la base falla. */
  added: string[];
  /** Ya no se usan: se borran cuando la base quedó guardada. */
  removed: string[];
}

/**
 * Fotos de negocios, productos y perfiles. El frontend envía cada imagen NUEVA como data URL
 * (JPEG/PNG/WebP comprimida en el navegador); las que ya existían llegan con su dirección.
 *
 * 1. prepare*(): valida TODAS las nuevas y luego las sube (si una no es válida, no se sube ninguna).
 * 2. commit(): escribe en la base; si falla, borra lo recién subido; si sale bien, borra las que se quitaron.
 *
 * Una dirección que no estaba guardada (p. ej. https://sitio-externo.com/a.png) responde 400:
 * nadie puede poner en su ficha una imagen de otro sitio ni "adoptar" la de otro negocio.
 */
@Injectable()
export class ImagesService {
  private readonly logger = new Logger(ImagesService.name);

  constructor(private readonly storage: ImageStorage) {}

  async prepareList(next: string[], current: string[], folder: string): Promise<ImageChange> {
    const fresh = [...new Set(next.filter((url) => !current.includes(url)))];
    fresh.forEach(assertImage);
    const uploaded = await this.uploadAll(fresh, folder);
    return {
      value: next.map((url) => uploaded.get(url) ?? url),
      added: [...uploaded.values()],
      removed: current.filter((url) => !next.includes(url)),
    };
  }

  /** Una sola imagen (logo, foto de perfil): null la quita; la misma dirección la conserva. */
  async prepareOne(next: string | null, current: string | null, folder: string): Promise<ImageChange<string | null>> {
    if (next === current) return { value: current, added: [], removed: [] };
    const removed = current ? [current] : [];
    if (next === null) return { value: null, added: [], removed };
    const change = await this.prepareList([next], [], folder);
    return { value: change.value[0], added: change.added, removed };
  }

  /** Guarda en la base y ordena el borrado de las imágenes que sobran. */
  async commit<T>(changes: ImageChange<unknown>[], write: () => Promise<T>): Promise<T> {
    let result: T;
    try {
      result = await write();
    } catch (error) {
      this.discard(changes.flatMap((c) => c.added));
      throw error;
    }
    this.discard(changes.flatMap((c) => c.removed));
    return result;
  }

  /** Borra imágenes sin hacer esperar al usuario; si falla solo queda registrado (no rompe nada). */
  discard(urls: string[]): void {
    if (!urls.length) return;
    this.storage.remove(urls).catch((error: unknown) => {
      this.logger.warn(`No se pudieron borrar imágenes: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private async uploadAll(dataUrls: string[], folder: string): Promise<Map<string, string>> {
    const results = await Promise.allSettled(dataUrls.map((d) => this.storage.save(d, folder)));
    const uploaded = new Map<string, string>();
    results.forEach((r, i) => r.status === 'fulfilled' && uploaded.set(dataUrls[i], r.value));
    const failure = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failure) {
      this.discard([...uploaded.values()]);
      this.logger.error(`Fallo al subir imágenes: ${failure.reason instanceof Error ? failure.reason.message : String(failure.reason)}`);
      throw new BadGatewayException('No pudimos guardar las fotos en este momento. Inténtalo de nuevo en unos minutos.');
    }
    return uploaded;
  }
}

function assertImage(dataUrl: string): void {
  const result = imageDataUrlSchema.safeParse(dataUrl);
  if (!result.success) throw new BadRequestException(result.error.issues[0]?.message ?? 'Imagen no válida');
}
