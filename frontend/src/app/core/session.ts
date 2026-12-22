import { Injectable, signal } from '@angular/core';
import type { User } from './models';

/* ============================================================
   Merxys · Sesión local
   La sesión de verdad viaja en una cookie HttpOnly que pone la API:
   este código NUNCA ve ni guarda el token (si alguien lograra
   inyectar un script en la página, tampoco podría robarlo).
   Aquí solo se guardan el nombre, el rol y el vencimiento, para
   pintar la interfaz sin esperar al servidor.
   ============================================================ */

const SESSION_KEY = 'merxys.session.v3';

interface SessionData {
  expiresAt: number;
  user: User;
}

function readStored(): SessionData | null {
  try {
    // Versiones anteriores guardaban el token JWT en el navegador: se borra si quedó alguno.
    localStorage.removeItem('merxys.session.v2');
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as SessionData | null;
    return s?.user ? s : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly data = signal<SessionData | null>(readStored());

  /** Usuario con sesión abierta (null si no hay o si ya venció). */
  user(): User | null {
    const s = this.data();
    return s && Date.now() < s.expiresAt ? s.user : null;
  }

  save(expiresAt: string | number, user: User): void {
    this.write({ expiresAt: new Date(expiresAt).getTime(), user });
  }

  update(patch: Partial<SessionData>): void {
    const s = this.data();
    if (s) this.write({ ...s, ...patch });
  }

  clear(): void {
    this.data.set(null);
    try { localStorage.removeItem(SESSION_KEY); } catch { /* sin almacenamiento */ }
  }

  /** Ruta del panel según el rol. */
  panelOf(user: User): string {
    return user.role === 'admin' ? '/admin' : '/mi-negocio';
  }

  private write(s: SessionData): void {
    this.data.set(s);
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
  }
}
