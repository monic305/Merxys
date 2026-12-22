import { Component, Injectable, computed, inject, signal } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';
import { defer, finalize } from 'rxjs';

/**
 * Aviso "Despertando el servidor…": el servidor gratuito (Render) se duerme tras 15 minutos sin
 * visitas y tarda cerca de un minuto en despertar. Si una petición pasa de 5 s se muestra el aviso
 * arriba en la pantalla, y se quita cuando terminan TODAS las peticiones lentas.
 */
export const WAKE_NOTICE_AFTER_MS = 5000;

@Injectable({ providedIn: 'root' })
export class WakeNotice {
  private readonly pending = signal(0);
  readonly visible = computed(() => this.pending() > 0);

  show(): void { this.pending.update(n => n + 1); }
  // Solo lo llaman las peticiones que mostraron el aviso: una rápida no lo quita antes de tiempo.
  hide(): void { this.pending.update(n => Math.max(0, n - 1)); }
}

/** Cada petición a la API arranca un reloj de 5 s; si vence antes de la respuesta, se muestra el aviso. */
export const wakeNoticeInterceptor: HttpInterceptorFn = (req, next) => {
  const notice = inject(WakeNotice);
  return defer(() => {
    let slow = false;
    const timer = setTimeout(() => { slow = true; notice.show(); }, WAKE_NOTICE_AFTER_MS);
    return next(req).pipe(finalize(() => {
      clearTimeout(timer);
      if (slow) notice.hide();
    }));
  });
};

@Component({
  selector: 'mx-wake-notice',
  host: { class: 'host-contents' },
  template: `
    @if (notice.visible()) {
      <div class="wake-notice" role="status">
        <span class="wake-spin" aria-hidden="true"></span>
        <div>
          <b>Despertando el servidor…</b>
          <small>La primera visita después de un rato puede tardar hasta un minuto. No cierres la página.</small>
        </div>
      </div>
    }`
})
export class WakeNoticeComponent {
  protected readonly notice = inject(WakeNotice);
}
