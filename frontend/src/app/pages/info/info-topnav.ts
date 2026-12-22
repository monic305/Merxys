import { Component, HostListener, booleanAttribute, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthLinks } from '../../shared/public-chrome';

/** Barra superior de las páginas informativas (Sobre nosotros, Términos). */
@Component({
  selector: 'header[mxInfoTopnav]',
  imports: [RouterLink, AuthLinks],
  host: { class: 'topnav', '[class.scrolled]': 'scrolled()' },
  template: `
    <a class="brand topnav-brand" routerLink="/" title="Ir al inicio"><img class="brand-logo" src="img/logo-merxys-corto.png" alt="Merxys" width="600" height="126"></a>
    <nav mxAuthLinks [showAbout]="showAbout()"></nav>`
})
export class InfoTopnav {
  readonly showAbout = input(true, { transform: booleanAttribute });
  protected readonly scrolled = signal(false);
  @HostListener('window:scroll') onScroll(): void { this.scrolled.set(scrollY > 4); }
}
