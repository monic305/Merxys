import { createHash } from 'node:crypto';
import { ImageStorage } from './image-storage.js';

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  /** Carpeta raíz dentro de la cuenta: "merxys" en producción, "merxys-dev" en desarrollo. */
  rootFolder: string;
}

/** Formato que muestra el panel de Cloudinary ("API environment variable"): cloudinary://<key>:<secret>@<cloud>. */
export const CLOUDINARY_URL_PATTERN = /^cloudinary:\/\/(\w+):([^@\s]+)@([\w-]+)$/;

export function parseCloudinaryUrl(url: string, rootFolder: string): CloudinaryConfig {
  const match = CLOUDINARY_URL_PATTERN.exec(url.trim());
  if (!match) throw new Error('CLOUDINARY_URL debe tener la forma cloudinary://<api_key>:<api_secret>@<cloud_name>');
  return { apiKey: match[1], apiSecret: decodeURIComponent(match[2]), cloudName: match[3], rootFolder };
}

/**
 * Firma de Cloudinary: parámetros (sin file, api_key, cloud_name ni resource_type) ordenados
 * alfabéticamente como "clave=valor" unidos con "&", seguidos del secreto, en SHA-1.
 * https://cloudinary.com/documentation/authentication_signatures
 */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

type FetchFn = typeof fetch;

/** Sube y borra imágenes con la API REST de Cloudinary (firmada en el servidor: el secreto nunca sale de aquí). */
export class CloudinaryStorage extends ImageStorage {
  private readonly api: string;
  private readonly deliveryPrefix: string;

  constructor(
    private readonly config: CloudinaryConfig,
    private readonly fetchFn: FetchFn = fetch,
  ) {
    super();
    this.api = `https://api.cloudinary.com/v1_1/${config.cloudName}/image`;
    this.deliveryPrefix = `https://res.cloudinary.com/${config.cloudName}/image/upload/`;
  }

  async save(dataUrl: string, folder: string): Promise<string> {
    const params = { folder: `${this.config.rootFolder}/${folder}`, timestamp: this.now() };
    const data = await this.call('upload', params, { file: dataUrl });
    if (typeof data.secure_url !== 'string' || !data.secure_url.startsWith(this.deliveryPrefix)) {
      throw new Error('Cloudinary no devolvió la dirección de la imagen');
    }
    return data.secure_url;
  }

  async remove(urls: string[]): Promise<void> {
    const ids = urls.map((url) => this.publicIdOf(url)).filter((id): id is string => id !== null);
    const results = await Promise.allSettled(ids.map((public_id) => this.call('destroy', { public_id, invalidate: 'true', timestamp: this.now() })));
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length) throw new Error(`No se pudieron borrar ${failed.length} de ${ids.length} imágenes en Cloudinary`);
  }

  /**
   * "https://res.cloudinary.com/<cloud>/image/upload/v1712345/merxys/negocios/<id>/abc.jpg"
   * -> "merxys/negocios/<id>/abc". null si la imagen no es de esta cuenta (o es una data URL).
   */
  publicIdOf(url: string): string | null {
    if (!url.startsWith(this.deliveryPrefix)) return null;
    const path = url.slice(this.deliveryPrefix.length).replace(/^v\d+\//, '').replace(/\.[a-z0-9]+$/i, '');
    return path.startsWith(`${this.config.rootFolder}/`) ? decodeURIComponent(path) : null;
  }

  private now(): number {
    return Math.floor(Date.now() / 1000);
  }

  private async call(action: 'upload' | 'destroy', params: Record<string, string | number>, extra: Record<string, string> = {}) {
    const form = new FormData();
    for (const [key, value] of Object.entries({ ...params, ...extra })) form.append(key, String(value));
    form.append('api_key', this.config.apiKey);
    form.append('signature', signParams(params, this.config.apiSecret));

    const res = await this.fetchFn(`${this.api}/${action}`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
    const data = (await res.json().catch(() => ({}))) as { secure_url?: unknown; result?: unknown; error?: { message?: string } };
    if (!res.ok) throw new Error(`Cloudinary ${action} respondió ${res.status}: ${data.error?.message ?? 'sin detalle'}`);
    return data;
  }
}
