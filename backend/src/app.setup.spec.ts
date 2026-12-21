import { describe, expect, it } from 'vitest';
import { isLocalOrigin } from './app.setup.js';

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
