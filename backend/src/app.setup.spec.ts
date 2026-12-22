import { describe, expect, it } from 'vitest';
import { isLocalOrigin } from './app.setup.js';
import { trustedOrigins } from './config/origins.js';

describe('isLocalOrigin (CORS en desarrollo)', () => {
  it('acepta el frontend local en cualquier puerto', () => {
    for (const o of ['http://127.0.0.1:5500', 'http://127.0.0.1:5501', 'http://localhost:5500', 'http://localhost']) {
      expect(isLocalOrigin(o)).toBe(true);
    }
  });

  it('rechaza otros sitios, incluidos los que imitan "localhost"', () => {
    for (const o of ['https://sitio-externo.com', 'http://localhost.evil.com', 'http://127.0.0.1.evil.com:5500', 'http://192.168.1.10:5500', 'null']) {
      expect(isLocalOrigin(o)).toBe(false);
    }
  });
});

describe('trustedOrigins (CSRF)', () => {
  it('en producción confía solo en CORS_ORIGINS', () => {
    expect(trustedOrigins({ NODE_ENV: 'production', CORS_ORIGINS: ['https://merxys.vercel.app'] })).toEqual(['https://merxys.vercel.app']);
  });

  it('en desarrollo agrega el frontend local (ng serve 4200 y Live Server 5500-5510)', () => {
    const list = trustedOrigins({ NODE_ENV: 'development', CORS_ORIGINS: [] });
    expect(list).toContain('http://127.0.0.1:5501');
    expect(list).toContain('http://localhost:5500');
    expect(list).toContain('http://localhost:4200');
    expect(list).not.toContain('http://localhost:3000'); // la propia API no hace falta
  });
});
