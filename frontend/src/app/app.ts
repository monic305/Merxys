import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { WakeNoticeComponent } from './core/wake-notice';
import { AlertHost, ToastsHost } from './shared/modal';

/** Raíz: la página de la ruta actual + avisos comunes (servidor despertando, alertas, toasts). */
@Component({
  selector: 'mx-root',
  imports: [RouterOutlet, WakeNoticeComponent, AlertHost, ToastsHost],
  template: `
    <router-outlet />
    <mx-wake-notice />
    <mx-alert-host />
    <mx-toasts />`
})
export class App {}
