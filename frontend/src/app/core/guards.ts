import { DOCUMENT, DestroyRef, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** El panel exige sesión y el rol correcto; si el rol no corresponde, lleva al panel propio. */
export const roleGuard = (role: 'owner' | 'admin'): CanActivateFn => () => {
  const session = inject(Session);
  const router = inject(Router);
  const user = session.user();
  if (!user) return router.createUrlTree(['/login']);
  if (user.role !== role) return router.createUrlTree([session.panelOf(user)]);
  return true;
};

/** Login y registro: si ya hay sesión activa, se envía directo a su panel. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(Session);
  const user = session.user();
  return user ? inject(Router).createUrlTree([session.panelOf(user)]) : true;
};

/**
 * Pone clases en <body> mientras la página está abierta (los estilos se basan en
 * body.public, body.dash…). Llamar en el constructor del componente.
 */
export function useBodyClass(...classes: string[]): void {
  const body = inject(DOCUMENT).body;
  body.classList.add(...classes);
  inject(DestroyRef).onDestroy(() => body.classList.remove(...classes));
}

/** Repite la animación de entrada del contenido al cambiar de sección en los paneles. */
export function replayEnter(el: HTMLElement): void {
  el.style.animation = 'none';
  void el.offsetHeight;
  el.style.animation = '';
}
