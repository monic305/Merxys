import { HttpException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FAILED_LOGIN_WINDOW_MS, LoginAttempts, MAX_FAILED_LOGINS } from './login-attempts.js';

describe('LoginAttempts (límite por cuenta)', () => {
  let attempts: LoginAttempts;

  beforeEach(() => {
    vi.useFakeTimers();
    attempts = new LoginAttempts();
  });
  afterEach(() => vi.useRealTimers());

  const fail = (email: string, times: number) => {
    for (let i = 0; i < times; i++) attempts.recordFailure(email);
  };

  it('bloquea la cuenta al llegar a 10 fallos con un 429 que dice cuánto esperar', () => {
    fail('ana@demo.co', MAX_FAILED_LOGINS - 1);
    expect(() => attempts.assertAllowed('ana@demo.co')).not.toThrow();
    fail('ana@demo.co', 1);
    try {
      attempts.assertAllowed('ana@demo.co');
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as HttpException).getResponse()).toMatchObject({ errorCode: 'TOO_MANY_FAILED_LOGINS', message: expect.stringContaining('15 minutos') });
    }
  });

  it('no afecta a otras cuentas', () => {
    fail('ana@demo.co', MAX_FAILED_LOGINS);
    expect(() => attempts.assertAllowed('luis@demo.co')).not.toThrow();
  });

  it('se libera al terminar la ventana de 15 minutos', () => {
    fail('ana@demo.co', MAX_FAILED_LOGINS);
    vi.advanceTimersByTime(FAILED_LOGIN_WINDOW_MS - 60_000);
    expect(() => attempts.assertAllowed('ana@demo.co')).toThrow(/1 minuto e/);
    vi.advanceTimersByTime(60_000);
    expect(() => attempts.assertAllowed('ana@demo.co')).not.toThrow();
  });

  it('un inicio de sesión correcto reinicia el conteo', () => {
    fail('ana@demo.co', MAX_FAILED_LOGINS - 1);
    attempts.reset('ana@demo.co');
    fail('ana@demo.co', MAX_FAILED_LOGINS - 1);
    expect(() => attempts.assertAllowed('ana@demo.co')).not.toThrow();
  });
});
