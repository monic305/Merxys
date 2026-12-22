import { BadGatewayException, BadRequestException, Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageStorage } from './image-storage.js';
import { ImagesService } from './images.service.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const OLD = 'https://res.cloudinary.com/demo/image/upload/v1/merxys/negocios/n1/vieja.jpg';
const OTHER = 'https://res.cloudinary.com/demo/image/upload/v1/merxys/negocios/n1/otra.jpg';

/** Almacenamiento falso: cada imagen subida recibe una dirección "https://img/<n>". */
class FakeStorage extends ImageStorage {
  saved: string[] = [];
  removed: string[] = [];
  failOn: string | null = null;
  save = vi.fn((dataUrl: string) => {
    if (dataUrl === this.failOn) return Promise.reject(new Error('caído'));
    this.saved.push(dataUrl);
    return Promise.resolve(`https://img/${this.saved.length}`);
  });
  remove = vi.fn((urls: string[]) => {
    this.removed.push(...urls);
    return Promise.resolve();
  });
}

describe('ImagesService', () => {
  let storage: FakeStorage;
  let images: ImagesService;

  beforeEach(() => {
    storage = new FakeStorage();
    images = new ImagesService(storage);
  });

  it('conserva las fotos que ya estaban, sube las nuevas y respeta el orden', async () => {
    const change = await images.prepareList([PNG, OLD], [OLD, OTHER], 'negocios/n1');
    expect(change).toEqual({ value: ['https://img/1', OLD], added: ['https://img/1'], removed: [OTHER] });
    expect(storage.save).toHaveBeenCalledWith(PNG, 'negocios/n1');
  });

  it('rechaza direcciones que no estaban guardadas sin subir nada', async () => {
    await expect(images.prepareList([PNG, 'https://sitio-externo.com/a.png'], [], 'x')).rejects.toBeInstanceOf(BadRequestException);
    const fake = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    await expect(images.prepareList([fake], [], 'x')).rejects.toThrow('El archivo no es una imagen válida');
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('si una subida falla responde 502, lo registra y borra las que alcanzaron a subir', async () => {
    // El fallo de Cloudinary es simulado: se captura el registro para que no ensucie la salida de las pruebas.
    const logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    storage.failOn = PNG2;
    await expect(images.prepareList([PNG, PNG2], [], 'x')).rejects.toBeInstanceOf(BadGatewayException);
    await vi.waitFor(() => expect(storage.removed).toEqual(['https://img/1']));
    expect(logError).toHaveBeenCalledWith(expect.stringContaining('Fallo al subir imágenes: caído'));
    logError.mockRestore();
  });

  it('commit borra las quitadas solo si la base guardó bien', async () => {
    const change = await images.prepareList([PNG], [OLD], 'x');
    await expect(images.commit([change], () => Promise.resolve('ok'))).resolves.toBe('ok');
    await vi.waitFor(() => expect(storage.removed).toEqual([OLD]));
  });

  it('commit deshace las subidas si la base falla (y no borra las viejas)', async () => {
    const change = await images.prepareList([PNG], [OLD], 'x');
    await expect(images.commit([change], () => Promise.reject(new Error('db')))).rejects.toThrow('db');
    await vi.waitFor(() => expect(storage.removed).toEqual(['https://img/1']));
  });

  it('prepareOne: misma dirección = sin cambio; null = quitar; nueva = subir', async () => {
    await expect(images.prepareOne(OLD, OLD, 'x')).resolves.toEqual({ value: OLD, added: [], removed: [] });
    await expect(images.prepareOne(null, OLD, 'x')).resolves.toEqual({ value: null, added: [], removed: [OLD] });
    await expect(images.prepareOne(PNG, OLD, 'x')).resolves.toEqual({ value: 'https://img/1', added: ['https://img/1'], removed: [OLD] });
    await expect(images.prepareOne(OTHER, OLD, 'x')).rejects.toBeInstanceOf(BadRequestException);
  });
});
