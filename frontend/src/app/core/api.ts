import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Session } from './session';

/**
 * La API siempre se llama en el mismo dominio, /api:
 * - en producción Vercel la reenvía a Render (ver vercel.json);
 * - en el computador `ng serve` la reenvía al NestJS del puerto 3000 (ver proxy.conf.json).
 * Así la cookie de sesión es propia del sitio y ningún navegador la bloquea como "cookie de terceros".
 */
export const API_URL = '/api';

/** Error de la API con el código HTTP y, si existe, el código propio (p. ej. USER_BLOCKED). */
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message);
  }
}

type Query = Record<string, string | number | undefined | null>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
}

function toApiError(e: unknown): ApiError {
  if (!(e instanceof HttpErrorResponse) || e.status === 0) {
    return new ApiError(0, 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }
  const data = (e.error && typeof e.error === 'object' ? e.error : null) as { message?: unknown; errorCode?: string } | null;
  const raw = Array.isArray(data?.message) ? data.message[0] : data?.message;
  const message = String(raw || 'Ocurrió un error inesperado.').replace(/^\w+: /, ''); // "email: Escribe…" -> "Escribe…"
  return new ApiError(e.status, message, data?.errorCode);
}

/** Única puerta entre la interfaz y el backend NestJS. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  async request<T>(path: string, { method = 'GET', body, query }: RequestOptions = {}): Promise<T> {
    const hadSession = !!this.session.user();
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    try {
      // withCredentials: el navegador envía la cookie de sesión (y guarda la que llegue)
      return await firstValueFrom(this.http.request<T>(method, API_URL + path, { body, params, withCredentials: true }));
    } catch (e) {
      const error = toApiError(e);
      // Sesión vencida o cuenta bloqueada mientras estaba abierta: salir del panel
      if (hadSession && (error.status === 401 || error.code === 'USER_BLOCKED')) {
        this.session.clear();
        if (/^\/(admin|mi-negocio)(\/|$|\?)/.test(this.router.url)) {
          void this.router.navigate(['/login'], {
            replaceUrl: true,
            queryParams: error.code === 'USER_BLOCKED' ? { bloqueado: 1 } : {}
          });
        }
      }
      throw error;
    }
  }
}
