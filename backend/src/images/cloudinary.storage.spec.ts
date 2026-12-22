import { describe, expect, it, vi } from 'vitest';
import { CloudinaryStorage, parseCloudinaryUrl, signParams } from './cloudinary.storage.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const config = { cloudName: 'demo-cloud', apiKey: '123456', apiSecret: 'secreto', rootFolder: 'merxys' };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('signParams', () => {
  it('coincide con el ejemplo de la documentación de Cloudinary', () => {
    // https://cloudinary.com/documentation/authentication_signatures
    expect(signParams({ timestamp: 1315060510, public_id: 'sample_image' }, 'abcd')).toBe('b4ad47fb4e25c7bf5f92a20089f9db59bc302313');
  });
});

describe('parseCloudinaryUrl', () => {
  it('lee la variable que muestra el panel de Cloudinary', () => {
    expect(parseCloudinaryUrl('cloudinary://123456:secreto@demo-cloud', 'merxys')).toEqual(config);
  });

  it('rechaza un formato incorrecto', () => {
    expect(() => parseCloudinaryUrl('https://demo-cloud.cloudinary.com', 'merxys')).toThrow(/cloudinary:\/\//);
  });
});

describe('CloudinaryStorage', () => {
  it('sube la imagen firmada a la carpeta del negocio y devuelve su dirección', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      json(200, { secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/merxys/negocios/n1/abc.png' }),
    );
    const storage = new CloudinaryStorage(config, fetchFn);

    await expect(storage.save(PNG, 'negocios/n1')).resolves.toBe('https://res.cloudinary.com/demo-cloud/image/upload/v1/merxys/negocios/n1/abc.png');

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    const form = init!.body as FormData;
    expect(form.get('file')).toBe(PNG);
    expect(form.get('folder')).toBe('merxys/negocios/n1');
    expect(form.get('api_key')).toBe('123456');
    expect(form.get('signature')).toBe(signParams({ folder: 'merxys/negocios/n1', timestamp: Number(form.get('timestamp')) }, 'secreto'));
    expect(form.get('api_secret')).toBeNull(); // el secreto nunca viaja
  });

  it('falla si Cloudinary responde con error', async () => {
    const storage = new CloudinaryStorage(config, vi.fn<typeof fetch>().mockResolvedValue(json(401, { error: { message: 'Invalid Signature' } })));
    await expect(storage.save(PNG, 'negocios/n1')).rejects.toThrow(/401: Invalid Signature/);
  });

  it('borra solo imágenes de su propia cuenta y carpeta', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(json(200, { result: 'ok' }));
    const storage = new CloudinaryStorage(config, fetchFn);

    await storage.remove([
      'https://res.cloudinary.com/demo-cloud/image/upload/v1712/merxys/productos/n1/foto.jpg',
      'https://res.cloudinary.com/otra-cuenta/image/upload/v1/merxys/x.jpg',
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/sin-carpeta.jpg',
      PNG,
    ]);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/destroy');
    expect((init!.body as FormData).get('public_id')).toBe('merxys/productos/n1/foto');
  });
});
