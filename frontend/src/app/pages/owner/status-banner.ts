import { Component, booleanAttribute, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { OwnerData } from './owner-data';

/** Aviso del estado del negocio: en revisión (siempre) o verificado (solo en el resumen). */
@Component({
  selector: 'mx-status-banner',
  imports: [RouterLink, Icon],
  host: { class: 'host-contents' },
  template: `
    @if (data.business(); as b) {
      @if (b.status === 'pendiente') {
        <div class="banner banner-wait"><svg mxIcon="clock" size="22"></svg>
          <div><b>Tu negocio está en revisión</b><p>Un administrador está verificando tus datos. Mientras tanto no apareces en el buscador, pero ya puedes subir tus productos.</p></div>
        </div>
      } @else if (b.status === 'verificado' && withOk()) {
        <div class="banner banner-ok"><svg mxIcon="shield" size="22"></svg>
          <div><b>Tu negocio está verificado</b><p>Ya apareces en las búsquedas de {{ b.city }} y de todo {{ b.dept }}.</p></div>
          <a class="btn btn-sm btn-ghost" routerLink="/" [queryParams]="{ negocio: b.id }">Ver mi ficha</a>
        </div>
      }
    }`
})
export class StatusBanner {
  protected readonly data = inject(OwnerData);
  readonly withOk = input(false, { transform: booleanAttribute });
}
