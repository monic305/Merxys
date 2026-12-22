import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { plural } from '../../core/format';
import { Icon } from '../../shared/icon';
import { CopPipe, FechaPipe, HacePipe } from '../../shared/ui';
import { VisitsChart } from '../../shared/visits-chart';
import { OwnerData, PENDING_REPRESENTATIVE, typeOf, typeUrl } from './owner-data';
import { StatusBanner } from './status-banner';

/** Resumen: estado del negocio, visitas y lo que falta para completar la ficha. */
@Component({
  selector: 'mx-owner-home',
  imports: [RouterLink, Icon, CopPipe, FechaPipe, HacePipe, VisitsChart, StatusBanner],
  host: { class: 'host-contents' },
  template: `
    @if (data.business(); as b) {
      <mx-status-banner withOk />
      <div class="page-head">
        <div><h1>Hola, {{ greeting() }}</h1><p>{{ b.name }} · {{ cat().name }} en {{ b.city }}</p></div>
        <div class="actions">
          <a class="btn btn-soft" routerLink="/mi-negocio/perfil"><svg mxIcon="edit" size="17"></svg>Editar perfil</a>
        </div>
      </div>

      <section class="kpis">
        <a class="kpi accent" routerLink="/mi-negocio/productos">
          <div class="kpi-top">Productos publicados<span class="kpi-ico"><svg mxIcon="package"></svg></span></div>
          <div class="kpi-value">{{ data.products().length }}</div>
          <div class="kpi-foot">en {{ plural(data.types().length, 'tipo de producto', 'tipos de producto') }}</div>
        </a>
        <button type="button" class="kpi" (click)="scrollToVisits()">
          <div class="kpi-top">Visitas en 7 días<span class="kpi-ico"><svg mxIcon="eye"></svg></span></div>
          <div class="kpi-value">{{ stats() ? stats()!.last7Days : '–' }}</div>
          <div class="kpi-foot">
            @if (stats(); as s) {
              @if (!s.last7Days && !s.previous7Days) { en los últimos 7 días }
              @else {
                <!-- la semana anterior = los 7 días antes de los últimos 7 -->
                <svg [mxIcon]="trend() >= 0 ? 'trend' : 'chevronDown'" size="14"></svg>{{ trend() >= 0 ? '+' : '−' }}{{ abs(trend()) }} frente a la semana anterior
              }
            } @else { Sin datos por ahora }
          </div>
        </button>
        <button type="button" class="kpi" (click)="scrollToVisits()">
          <div class="kpi-top">Personas que te vieron<span class="kpi-ico"><svg mxIcon="user"></svg></span></div>
          <div class="kpi-value">{{ stats() ? stats()!.uniqueVisitors30Days : '–' }}</div>
          <div class="kpi-foot">{{ stats() ? 'en 30 días · ' + stats()!.uniqueVisitors + ' desde siempre' : 'Visitantes distintos' }}</div>
        </button>
        <a class="kpi" routerLink="/mi-negocio/perfil">
          <div class="kpi-top">Estado<span class="kpi-ico"><svg [mxIcon]="b.status === 'verificado' ? 'shield' : 'clock'"></svg></span></div>
          <div class="kpi-value is-text">{{ b.status === 'verificado' ? 'Verificado' : 'En revisión' }}</div>
          <div class="kpi-foot">@if (b.verifiedAt) { Desde el {{ b.verifiedAt | fecha }} } @else { Registrado {{ b.createdAt | hace }} }</div>
        </a>
      </section>

      @if (stats(); as s) {
        <section class="panel visits-panel" id="visitas">
          <div class="panel-head">
            <div><h2>Visitas a tu ficha</h2><p>Últimos 14 días · cada persona cuenta una vez cada 30 minutos · tus propias visitas no cuentan</p></div>
            <div class="visits-sum"><b>{{ s.total }}</b><span>visitas desde que te registraste</span></div>
          </div>
          <div class="panel-body">
            @if (b.status === 'verificado') {
              <mx-visits-chart [daily]="s.daily" label="Visitas a tu ficha por día" />
            } @else {
              <div class="empty compact"><div class="empty-ico"><svg mxIcon="clock" size="24"></svg></div><h3>Aún no apareces en el buscador</h3>
                <p>Cuando un administrador verifique tu negocio, aquí verás cuántas personas visitan tu ficha cada día.</p></div>
            }
          </div>
        </section>
      }

      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Productos recientes</h2><p>Lo último que añadiste a tu catálogo</p></div>
            @if (data.products().length) { <a class="more" routerLink="/mi-negocio/productos">Ver todos<svg mxIcon="arrowRight" size="14"></svg></a> }
          </div>
          <div class="panel-body flush">
            @for (p of data.products().slice(0, 6); track p.id) {
              <div class="list-item">
                <span class="thumb-sm">@if (p.photos[0]) { <img [src]="p.photos[0]" alt=""> } @else { <svg [mxIcon]="cat().icon" size="18"></svg> }</span>
                <div class="grow"><b>{{ p.name }}</b><small>{{ typeOf(p) }} · {{ p.price | cop }}</small></div>
                <div class="list-actions"><button type="button" class="act" title="Editar" [attr.aria-label]="'Editar ' + p.name" (click)="data.openProduct(p)"><svg mxIcon="edit" size="17"></svg></button></div>
              </div>
            } @empty {
              <div class="empty compact">
                <div class="empty-ico"><svg mxIcon="package" size="24"></svg></div>
                <h3>Aún no tienes productos</h3>
                <p>Publica lo que vendes con fotos y precio para que te encuentren.</p>
                <button type="button" class="btn btn-primary" (click)="data.openProduct(null, '')"><svg mxIcon="plus" size="18"></svg>Añadir mi primer producto</button>
              </div>
            }
          </div>
        </section>

        <div>
          <section class="panel">
            <div class="panel-head">
              <div><h2>Completa tu ficha</h2><p>Una ficha completa genera más confianza</p></div>
              <span class="pct">{{ pct() }}%</span>
            </div>
            <div class="panel-body">
              <div class="progress"><i [style.width.%]="pct()"></i></div>
              <ul class="checklist">
                @for (c of checks(); track c.text) {
                  <li [class.done]="c.ok">
                    @if (c.ok) {
                      <div><span class="c"><svg mxIcon="check" size="13"></svg></span><span class="t">{{ c.text }}</span></div>
                    } @else if (c.to === 'add') {
                      <button type="button" (click)="data.openProduct(null, '')"><span class="c"><svg mxIcon="check" size="13"></svg></span><span class="t">{{ c.text }}</span><svg mxIcon="chevronRight" size="16" class="go"></svg></button>
                    } @else {
                      <a [routerLink]="c.to"><span class="c"><svg mxIcon="check" size="13"></svg></span><span class="t">{{ c.text }}</span><svg mxIcon="chevronRight" size="16" class="go"></svg></a>
                    }
                  </li>
                }
              </ul>
            </div>
          </section>
          @if (data.types().length) {
            <section class="panel">
              <div class="panel-head"><div><h2>Productos por tipo</h2></div></div>
              <div class="panel-body">
                <div class="hbars">
                  @for (t of data.types(); track t[0]) {
                    <a class="hbar" [routerLink]="typeUrl(t[0])"><span>{{ t[0] }}</span><span class="track"><i [style.width.%]="t[1] / typeMax() * 100"></i></span><b>{{ t[1] }}</b></a>
                  }
                </div>
              </div>
            </section>
          }
        </div>
      </div>
    }`
})
export class OwnerHome {
  protected readonly data = inject(OwnerData);
  private readonly store = inject(Store);
  protected readonly plural = plural;
  protected readonly typeOf = typeOf;
  protected readonly typeUrl = typeUrl;
  protected readonly abs = Math.abs;

  protected readonly stats = this.data.stats;
  protected readonly cat = computed(() => this.store.category(this.data.business()?.category));
  protected readonly trend = computed(() => (this.stats()?.last7Days ?? 0) - (this.stats()?.previous7Days ?? 0));
  protected readonly typeMax = computed(() => this.data.types().reduce((m, x) => Math.max(m, x[1]), 1));
  protected readonly greeting = computed(() => {
    const b = this.data.business()!;
    return b.owner === PENDING_REPRESENTATIVE ? b.name : (b.owner || '').split(' ')[0];
  });

  protected readonly checks = computed(() => {
    const b = this.data.business()!;
    const prods = this.data.products();
    const list: { ok: boolean; text: string; to: string }[] = [
      ...(b.ownerKind === 'juridica' ? [{ ok: b.owner !== PENDING_REPRESENTATIVE, text: 'Escribe el nombre del representante', to: '/mi-negocio/perfil' }] : []),
      { ok: !!b.logo, text: 'Sube el logo de tu negocio', to: '/mi-negocio/perfil' },
      { ok: b.photos.length > 0, text: 'Sube fotos de tu local para la portada', to: '/mi-negocio/perfil' },
      { ok: (b.description || '').length >= 60, text: 'Describe bien tu negocio', to: '/mi-negocio/perfil' },
      { ok: !!b.hours, text: 'Indica tu horario de atención', to: '/mi-negocio/perfil' },
      { ok: prods.length > 0, text: 'Publica tu primer producto', to: 'add' },
      { ok: prods.some(p => p.photos.length), text: 'Añade fotos a tus productos', to: '/mi-negocio/productos' },
      { ok: prods.length >= 5, text: 'Ten al menos 5 productos publicados', to: 'add' }
    ];
    return list;
  });
  protected readonly pct = computed(() => Math.round((this.checks().filter(c => c.ok).length / this.checks().length) * 100));

  protected scrollToVisits(): void {
    document.getElementById('visitas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
