import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SUPPORT_EMAIL } from '../../core/format';
import { useBodyClass } from '../../core/guards';
import { Icon } from '../../shared/icon';
import { TERMS_SECTIONS, TERMS_VERSION, TermsText } from '../../shared/legal';
import { PublicFooter } from '../../shared/public-chrome';
import { InfoTopnav } from './info-topnav';

@Component({
  selector: 'mx-terms-page',
  imports: [RouterLink, Icon, TermsText, PublicFooter, InfoTopnav],
  host: { class: 'host-contents' },
  template: `
    <header mxInfoTopnav></header>

    <main class="legal-page">
      <a class="back-link" routerLink="/"><svg mxIcon="arrowLeft" size="18"></svg>Volver al buscador</a>
      <h1>Términos y condiciones</h1>
      <p class="legal-lead">Y política de tratamiento de datos personales de Merxys. <span>Versión del {{ version }}.</span></p>
      <nav class="legal-toc" aria-label="Contenido">
        @for (s of sections; track s[0]) { <a routerLink="/terminos" [fragment]="s[0]">{{ s[1] }}</a> }
      </nav>
      <div class="legal"><mx-terms-text /></div>
      <p class="legal-contact">¿Preguntas sobre estos términos o sobre tus datos? Escríbenos a <a [href]="'mailto:' + email">{{ email }}</a>.</p>
    </main>

    <footer mxPublicFooter></footer>`
})
export class TermsPage {
  protected readonly sections = TERMS_SECTIONS;
  protected readonly version = TERMS_VERSION;
  protected readonly email = SUPPORT_EMAIL;
  constructor() { useBodyClass('public', 'page'); }
}
