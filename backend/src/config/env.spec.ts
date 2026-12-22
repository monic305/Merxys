import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/merxys' };
const CLOUDINARY_URL = 'cloudinary://123456:secreto@demo-cloud';

describe('validateEnv · CLOUDINARY_URL', () => {
  it('es obligatoria en producción (las fotos no van a la base)', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/CLOUDINARY_URL/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'production', CLOUDINARY_URL: '' })).toThrow(/CLOUDINARY_URL/);
    expect(validateEnv({ ...base, NODE_ENV: 'production', CLOUDINARY_URL }).CLOUDINARY_URL).toBe(CLOUDINARY_URL);
  });

  it('es opcional en desarrollo', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'development' }).CLOUDINARY_URL).toBeUndefined();
  });

  it('rechaza un formato incorrecto', () => {
    expect(() => validateEnv({ ...base, CLOUDINARY_URL: 'https://cloudinary.com' })).toThrow(/cloudinary:\/\//);
  });
});
