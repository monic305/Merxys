import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Api, ApiError } from './api';
import { Session } from './session';
import type { User } from './models';

const owner: User = {
  id: 'u1', name: 'Rosa Pérez', email: 'rosa@demo.co', role: 'owner', kind: 'natural',
  status: 'activo', businessId: 'b1', avatar: null
};

describe('Api y Session', () => {
  let api: Api;
  let http: HttpTestingController;
  let session: Session;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(Session);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('la sesión vence sola y no guarda ningún token', () => {
    session.save(Date.now() + 60_000, owner);
    expect(session.user()?.email).toBe('rosa@demo.co');
    expect(localStorage.getItem('merxys.session.v3')).not.toMatch(/token/i);
    session.save(Date.now() - 1, owner);
    expect(session.user()).toBeNull();
    expect(session.panelOf(owner)).toBe('/mi-negocio');
    expect(session.panelOf({ ...owner, role: 'admin' })).toBe('/admin');
  });

  it('llama a /api con la cookie y omite los filtros vacíos', async () => {
    const result = api.request<{ ok: boolean }>('/search', { query: { q: 'café', cat: '', lugar: null } });
    const req = http.expectOne(r => r.url === '/api/search');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.params.keys()).toEqual(['q']);
    req.flush({ ok: true });
    await expect(result).resolves.toEqual({ ok: true });
  });

  it('convierte los errores de la API en ApiError con un mensaje legible', async () => {
    const result = api.request('/auth/register', { method: 'POST', body: {} });
    http.expectOne('/api/auth/register').flush(
      { message: ['email: Escribe un correo válido.'] },
      { status: 400, statusText: 'Bad Request' }
    );
    const error = await result.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message: 'Escribe un correo válido.' });
  });

  it('si la cuenta se bloquea con la sesión abierta, cierra la sesión y vuelve al login', async () => {
    session.save(Date.now() + 60_000, owner);
    Object.defineProperty(router, 'url', { get: () => '/mi-negocio/resumen' });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const result = api.request('/me/business');
    http.expectOne('/api/me/business').flush(
      { message: 'Tu cuenta está bloqueada.', errorCode: 'USER_BLOCKED' },
      { status: 403, statusText: 'Forbidden' }
    );
    await expect(result).rejects.toMatchObject({ status: 403, code: 'USER_BLOCKED' });
    expect(session.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { replaceUrl: true, queryParams: { bloqueado: 1 } });
  });

  it('un error de red se explica sin detalles técnicos', async () => {
    const result = api.request('/health');
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    await expect(result).rejects.toMatchObject({ status: 0, message: expect.stringContaining('No pudimos conectar') });
  });
});
