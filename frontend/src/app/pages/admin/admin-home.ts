import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { Session } from '../../core/session';
import type { AdminVisits, Business } from '../../core/models';
import { norm, plural } from '../../core/format';
import { Icon } from '../../shared/icon';
import { Avatar, HacePipe } from '../../shared/ui';
import { VisitsChart } from '../../shared/visits-chart';
import { AdminData } from './admin-data';

/** Resumen: estadísticas generales, visitas, negocios por tipo y pendientes. */
@Component({
  selector: 'mx-admin-home',
  imports: [RouterLink, Icon, Avatar, HacePipe, VisitsChart],
  host: { class: 'host-contents' },
  template: `
    @if (data.stats(); as s) {
      <div class="page-head">
        <div><h1>Hola, {{ firstName() }}</h1><p>Así está el directorio hoy, {{ today }}.</p></div>
        <div class="actions">
          @if (s.pendientes) { <a class="btn btn-primary" routerLink="/admin/verificacion"><svg mxIcon="inbox" size="18"></svg>Revisar {{ plural(s.pendientes, 'pendiente', 'pendientes') }}</a> }
        </div>
      </div>

      <section class="kpis">
        <a class="kpi accent" routerLink="/admin/negocios">
          <div class="kpi-top">Negocios registrados<span class="kpi-ico"><svg mxIcon="store"></svg></span></div>
          <div class="kpi-value">{{ s.total }}</div>
          <div class="kpi-foot"><svg mxIcon="trend" size="14"></svg>{{ plural(s.nuevosSemana, 'nuevo', 'nuevos') }} esta semana</div>
        </a>
        <a class="kpi" routerLink="/admin/negocios">
          <div class="kpi-top">Verificados<span class="kpi-ico"><svg mxIcon="shield"></svg></span></div>
          <div class="kpi-value">{{ s.verificados }}</div>
          <div class="kpi-foot">{{ pct() }}% del total · visibles en el buscador</div>
        </a>
        <a class="kpi" routerLink="/admin/verificacion">
          <div class="kpi-top">Por verificar<span class="kpi-ico"><svg mxIcon="clock"></svg></span></div>
          <div class="kpi-value">{{ s.pendientes }}</div>
          <div class="kpi-foot">@if (s.pendienteMasAntiguo) { El más antiguo llegó {{ s.pendienteMasAntiguo | hace }} } @else { Todo al día }</div>
        </a>
        <a class="kpi" routerLink="/admin/bloqueados">
          <div class="kpi-top">Cuentas bloqueadas<span class="kpi-ico"><svg mxIcon="ban"></svg></span></div>
          <div class="kpi-value">{{ s.bloqueados }}</div>
          <div class="kpi-foot">Negocios que no existen</div>
        </a>
      </section>

      <!-- Estadísticas de visitas (buscador y fichas) -->
      @if (visits(); as v) {
        <section class="kpis kpis-visits" aria-label="Visitas">
          <div class="kpi">
            <div class="kpi-top">Personas que entraron<span class="kpi-ico"><svg mxIcon="user"></svg></span></div>
            <div class="kpi-value">{{ v.page.uniqueVisitors30Days }}</div>
            <div class="kpi-foot">en 30 días · {{ v.page.uniqueVisitors }} desde siempre</div>
          </div>
          <div class="kpi">
            <div class="kpi-top">Visitantes de fichas<span class="kpi-ico"><svg mxIcon="store"></svg></span></div>
            <div class="kpi-value">{{ v.businesses.uniqueVisitors }}</div>
            <div class="kpi-foot">visitantes distintos desde siempre</div>
          </div>
        </section>
        <div class="dash-grid visits-grid">
          <section class="panel">
            <div class="panel-head"><div><h2>Visitas al buscador</h2><p>Últimos 14 días · cada persona cuenta una vez cada 30 minutos · el administrador no cuenta</p></div></div>
            <div class="panel-body"><mx-visits-chart [daily]="v.page.daily" label="Visitas al buscador por día" /></div>
          </section>
          <section class="panel">
            <div class="panel-head"><div><h2>Negocios más vistos</h2><p>Visitas a la ficha en los últimos 30 días</p></div></div>
            <div class="panel-body">
              @if (v.topBusinesses.length) {
                <div class="hbars">
                  @for (t of v.topBusinesses; track t.id) {
                    <button type="button" class="hbar" [title]="t.name + ': ' + plural(t.views, 'visita', 'visitas')" (click)="data.openBusiness.set(t.id)">
                      <span>{{ t.name }}</span><span class="track"><i [style.width.%]="t.views / topMax() * 100"></i></span><b>{{ t.views }}</b></button>
                  }
                </div>
              } @else { <p class="muted small-note">Todavía nadie ha visto una ficha este mes.</p> }
            </div>
          </section>
        </div>
      }

      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Negocios por tipo</h2><p>Busca un tipo o tócalo para ver sus negocios</p></div>
            <button type="button" class="btn btn-soft btn-sm" (click)="data.categoryDialog.set(true)"><svg mxIcon="plus" size="16"></svg>Agregar categoría</button>
          </div>
          <div class="panel-body">
            <!-- Filtro de tipos: por nombre y "con negocios" / "todos" (así no se ven tantas tarjetas) -->
            <div class="cat-tools">
              <label class="input-wrap cat-search"><svg mxIcon="search" size="16"></svg>
                <input class="input" type="search" placeholder="Buscar tipo de negocio" aria-label="Buscar tipo de negocio" autocomplete="off" (input)="catQuery.set($any($event.target).value)"></label>
              <div class="chips" role="group" aria-label="Mostrar">
                <button type="button" class="chip" [attr.aria-pressed]="catView() === 'con'" (click)="catView.set('con')">Con negocios</button>
                <button type="button" class="chip" [attr.aria-pressed]="catView() === 'todos'" (click)="catView.set('todos')">Todos<small>{{ s.porCategoria.length }}</small></button>
              </div>
            </div>
            <p class="muted cat-empty" [hidden]="tiles().length > 0">Ningún tipo de negocio coincide con la búsqueda.</p>
            <div class="cat-grid">
              @for (c of tiles(); track c.id) {
                <a class="cat-tile" [routerLink]="['/admin/categoria', c.id]">
                  @if (c.pendientes) { <span class="new">{{ plural(c.pendientes, 'nuevo', 'nuevos') }}</span> }
                  <span class="ci"><svg [mxIcon]="c.icon" size="18"></svg></span>
                  <b>{{ c.total }}</b>
                  <span>{{ c.name }}</span>
                  <span class="bar"><i [style.width.%]="c.total / catMax() * 100"></i></span>
                </a>
              }
            </div>
          </div>
        </section>

        <div>
          <section class="panel">
            <div class="panel-head">
              <div><h2>Nuevos por verificar</h2><p>Los más recientes aparecen primero</p></div>
              @if (pending().length) { <a class="more" routerLink="/admin/verificacion">Ver todos<svg mxIcon="arrowRight" size="14"></svg></a> }
            </div>
            <div class="panel-body flush">
              @for (b of pending().slice(0, 5); track b.id) {
                <div class="list-item">
                  <span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="36"></span>
                  <div class="grow"><b>{{ b.name }}</b><small>{{ store.category(b.category).name }} · {{ b.city }} · {{ b.createdAt | hace }}</small></div>
                  <div class="list-actions"><button type="button" class="act" title="Ver negocio" [attr.aria-label]="'Ver ' + b.name" (click)="data.openBusiness.set(b.id)"><svg mxIcon="eye" size="18"></svg></button></div>
                </div>
              } @empty {
                <div class="empty compact"><div class="empty-ico"><svg mxIcon="check" size="24"></svg></div><h3>Todo al día</h3><p>No hay negocios esperando revisión.</p></div>
              }
            </div>
          </section>
          <section class="panel">
            <div class="panel-head"><div><h2>Municipios con más negocios</h2></div></div>
            <div class="panel-body">
              <div class="hbars">
                @for (m of cities(); track m.name) {
                  <div class="hbar"><span>{{ m.name }}</span><span class="track"><i [style.width.%]="m.total / cityMax() * 100"></i></span><b>{{ m.total }}</b></div>
                }
              </div>
            </div>
          </section>
        </div>
      </div>
    }`
})
export class AdminHome {
  protected readonly data = inject(AdminData);
  protected readonly store = inject(Store);
  private readonly session = inject(Session);
  protected readonly plural = plural;
  protected readonly today = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  protected readonly pending = signal<Business[]>([]);
  protected readonly visits = signal<AdminVisits | null>(null);
  protected readonly catQuery = signal('');
  protected readonly catView = signal<'con' | 'todos'>('con');

  protected readonly firstName = computed(() => (this.session.user()?.name || '').split(' ')[0]);
  protected readonly pct = computed(() => { const s = this.data.stats()!; return s.total ? Math.round((s.verificados / s.total) * 100) : 0; });
  protected readonly catMax = computed(() => Math.max(1, ...this.data.stats()!.porCategoria.map(c => c.total)));
  protected readonly tiles = computed(() => {
    const q = norm(this.catQuery());
    return [...this.data.stats()!.porCategoria].sort((a, b) => b.total - a.total)
      .filter(c => (q ? norm(c.name).includes(q) : this.catView() === 'todos' || c.total > 0));
  });
  protected readonly cities = computed(() => this.data.stats()!.municipios.slice(0, 6));
  protected readonly cityMax = computed(() => this.cities()[0]?.total || 1);
  protected readonly topMax = computed(() => Math.max(1, ...(this.visits()?.topBusinesses.map(t => t.views) ?? [])));

  constructor() {
    effect(() => {
      this.data.version(); // se vuelve a pedir cada vez que el panel recarga sus datos
      untracked(() => void this.load());
    });
  }

  private async load(): Promise<void> {
    const [pending, visits] = await Promise.all([
      this.store.adminBusinesses({ status: 'pendiente' }).catch(() => [] as Business[]),
      this.store.adminVisits().catch(() => null)
    ]);
    this.pending.set(pending);
    this.visits.set(visits);
  }
}
