import { Component, computed, input } from '@angular/core';
import type { DailyVisits } from '../core/models';

const day = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const short = (iso: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '');
const visits = (n: number) => `${n} ${n === 1 ? 'visita' : 'visitas'}`;

/**
 * Gráfica de visitas por día (paneles). Una sola serie: barras de un color, sin leyenda, con el
 * valor al pasar el mouse o al enfocar cada barra (teclado) y una tabla oculta para lectores de pantalla.
 * daily: [{ date: 'AAAA-MM-DD', views }] (lo entrega la API, hora de Colombia).
 */
@Component({
  selector: 'mx-visits-chart',
  host: { class: 'host-contents' },
  template: `
    <figure class="vchart" [attr.aria-label]="label()">
      <div class="vchart-plot">
        <span class="vchart-max">{{ max() }}</span>
        @for (d of rows(); track d.date; let last = $last) {
          <div class="vchart-col" [class.today]="last" tabindex="0" [attr.data-tip]="d.tip">
            <i [style.height.%]="d.height"></i>
          </div>
        }
      </div>
      <div class="vchart-axis"><span>{{ first() }}</span><span>Hoy</span></div>
      <figcaption class="sr-only">{{ label() }}: {{ totalText() }} en {{ daily().length }} días.</figcaption>
      <table class="sr-only">
        <thead><tr><th>Día</th><th>Visitas</th></tr></thead>
        <tbody>@for (d of rows(); track d.date) { <tr><td>{{ d.day }}</td><td>{{ d.views }}</td></tr> }</tbody>
      </table>
    </figure>`
})
export class VisitsChart {
  readonly daily = input.required<DailyVisits[]>();
  readonly label = input('Visitas por día');

  protected readonly max = computed(() => Math.max(1, ...this.daily().map(d => d.views)));
  protected readonly rows = computed(() => this.daily().map(d => ({
    date: d.date, views: d.views, day: day(d.date), tip: `${day(d.date)}: ${visits(d.views)}`,
    height: d.views ? Math.max(3, (d.views / this.max()) * 100) : 0
  })));
  protected readonly first = computed(() => short(this.daily()[0]?.date ?? ''));
  protected readonly totalText = computed(() => visits(this.daily().reduce((s, d) => s + d.views, 0)));
}
