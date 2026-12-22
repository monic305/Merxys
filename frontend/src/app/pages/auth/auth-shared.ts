import { Component, input, signal } from '@angular/core';
import { Icon } from '../../shared/icon';
import { SUPPORT_EMAIL } from '../../core/format';
import type { AlertOptions } from '../../shared/modal';

/** Botón de mostrar / ocultar la contraseña. <button mxPassToggle [input]="campo"></button> */
@Component({
  selector: 'button[mxPassToggle]',
  imports: [Icon],
  host: {
    type: 'button',
    class: 'icon-btn sm suffix pass-toggle',
    '[attr.aria-label]': 'shown() ? "Ocultar contraseña" : "Mostrar contraseña"',
    '(click)': 'toggle()'
  },
  template: `<svg [mxIcon]="shown() ? 'eyeOff' : 'eye'" size="18"></svg>`
})
export class PassToggle {
  readonly input = input.required<HTMLInputElement>();
  protected readonly shown = signal(false);
  protected toggle(): void {
    this.shown.update(v => !v);
    const el = this.input();
    el.type = this.shown() ? 'text' : 'password';
    el.focus();
  }
}

export const BLOCKED_ALERT: AlertOptions = {
  tone: 'danger', iconName: 'lock',
  title: 'Lo sentimos, tu usuario está bloqueado',
  message: `No pudimos verificar la existencia de tu negocio, por eso tu cuenta fue bloqueada.<br>Para más información comunícate con nosotros al correo <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.`,
  primary: 'Entendido', secondary: 'Escribir a soporte', secondaryHref: `mailto:${SUPPORT_EMAIL}?subject=Cuenta%20bloqueada`
};
