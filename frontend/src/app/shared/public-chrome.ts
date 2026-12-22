import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../core/session';
import { SUPPORT_EMAIL, initials } from '../core/format';

/** Enlaces de cuenta de la barra superior pública (buscador, Sobre nosotros, Términos). */
@Component({
  selector: 'nav[mxAuthLinks]',
  imports: [RouterLink],
  host: { class: 'topnav-links', 'aria-label': 'Cuenta' },
  template: `
    @if (showAbout()) { <a class="toplink toplink-about" routerLink="/nosotros">Sobre nosotros</a> }
    @if (user(); as u) {
      <a class="toplink" [routerLink]="panel()">Mi panel</a>
      @if (avatar()) {
        <a [routerLink]="panel()" class="avatar avatar-text" style="--s:34px" [title]="u.name">{{ letters() }}</a>
      }
    } @else {
      <a class="toplink" routerLink="/registro">Registra tu negocio</a>
      <a class="toplink toplink-strong" routerLink="/login">Iniciar sesión</a>
    }`
})
export class AuthLinks {
  private readonly session = inject(Session);
  readonly showAbout = input(true, { transform: booleanAttribute });
  /** Círculo con las iniciales junto a "Mi panel" (solo en el buscador). */
  readonly avatar = input(false, { transform: booleanAttribute });
  protected readonly user = computed(() => this.session.user());
  protected readonly panel = computed(() => { const u = this.user(); return u ? this.session.panelOf(u) : '/'; });
  protected readonly letters = computed(() => initials(this.user()?.name));
}

/** Pie de las páginas públicas. */
@Component({
  selector: 'footer[mxPublicFooter]',
  imports: [RouterLink],
  host: { class: 'pubfoot' },
  template: `
    <span>Colombia</span>
    <nav>
      <a routerLink="/nosotros">Sobre nosotros</a>
      <a routerLink="/registro">Registra tu negocio</a>
      <a [href]="'mailto:' + email">Ayuda</a>
      <a routerLink="/terminos" fragment="datos">Privacidad</a>
      <a routerLink="/terminos">Términos</a>
    </nav>`
})
export class PublicFooter {
  protected readonly email = SUPPORT_EMAIL;
}
