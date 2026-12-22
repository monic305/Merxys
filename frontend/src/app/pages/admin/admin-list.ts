import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import type { Business, BusinessStatus, Category } from '../../core/models';
import { isRecent, norm } from '../../core/format';
import { Icon } from '../../shared/icon';
import { Avatar, Badge, HacePipe } from '../../shared/ui';
import { AdminData } from './admin-data';

type Mode = 'verificacion' | 'bloqueados' | 'todos' | 'categoria';

/** Listas: por verificar, todos, bloqueados y por tipo de negocio. */
@Component({
  selector: 'mx-admin-list',
  imports: [RouterLink, Icon, Avatar, Badge, HacePipe],
  host: { class: 'host-contents' },
  template: `
    <div class="page-head"><div>
      @switch (mode()) {
        @case ('verificacion') { <h1>Por verificar</h1><p>Revisa los datos de cada negocio nuevo y confirma si existe. Los más recientes aparecen primero.</p> }
        @case ('bloqueados') { <h1>Cuentas bloqueadas</h1><p>Negocios marcados como inexistentes. Sus propietarios no pueden ingresar.</p> }
        @case ('categoria') {
          @if (cat(); as c) {
            <div class="crumb"><a routerLink="/admin/resumen">Resumen</a><svg mxIcon="chevronRight" size="14"></svg>Tipos de negocio</div>
            <div class="head-row">
              <span class="head-ico"><svg [mxIcon]="c.icon" size="24"></svg></span>
              <div><h1>{{ c.name }}</h1>
              <p>{{ scope().length }} {{ scope().length === 1 ? 'negocio' : 'negocios' }} · {{ count('verificado') }} verificados · {{ count('pendiente') }} por verificar</p></div>
            </div>
          }
        }
        @default { <h1>Todos los negocios</h1><p>{{ scope().length }} negocios registrados en el directorio.</p> }
      }
    </div></div>
    <section class="panel">
      <div class="toolbar">
        @if (fixed()) {
          <span class="muted">{{ rows().length }} {{ rows().length === 1 ? 'negocio' : 'negocios' }}</span>
        } @else {
          <div class="chips" role="group" aria-label="Filtrar por estado">
            @for (f of filters(); track f.value) {
              <button type="button" class="chip" [attr.aria-pressed]="status() === f.value" (click)="status.set(f.value)">{{ f.label }}<small>{{ f.count }}</small></button>
            }
          </div>
        }
        @if (data.q()) { <button type="button" class="chip active" (click)="data.q.set('')">“{{ data.q() }}”<svg mxIcon="x" size="14"></svg></button> }
      </div>
      <div>
        @if (loaded()) {
          @if (rows().length) {
            <div class="table-wrap"><table class="table">
              <thead><tr>
                <th>Negocio</th>@if (!cat()) { <th class="hide-sm">Tipo</th> }<th class="hide-sm">Municipio</th>
                <th class="hide-sm">Registro</th><th>Estado</th><th><span class="sr-only">Acciones</span></th>
              </tr></thead>
              <tbody>
                @for (b of rows(); track b.id) {
                  <tr [class.is-new]="fresh(b)">
                    <td><div class="cell-biz"><span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="36"></span><div><b>{{ b.name }}</b><small>{{ b.owner }}</small></div></div></td>
                    @if (!cat()) { <td class="hide-sm"><span class="cell-cat"><svg [mxIcon]="store.category(b.category).icon" size="16"></svg>{{ store.category(b.category).name }}</span></td> }
                    <td class="hide-sm">{{ b.city }}<small class="cell-sub">{{ b.dept }}</small></td>
                    <td class="hide-sm">{{ b.createdAt | hace }}@if (fresh(b)) { <span class="new-dot">Nuevo</span> }</td>
                    <td><span [mxBadge]="b.status"></span></td>
                    <td><div class="cell-actions"><button type="button" class="btn btn-soft btn-sm" (click)="data.openBusiness.set(b.id)"><svg mxIcon="eye" size="16"></svg><span class="hide-xs">Ver negocio</span></button></div></td>
                  </tr>
                }
              </tbody>
            </table></div>
          } @else if (data.q()) {
            <div class="empty"><div class="empty-ico"><svg mxIcon="search" size="24"></svg></div><h3>Sin resultados</h3><p>No hay negocios que coincidan con “{{ data.q() }}”.</p></div>
          } @else if (mode() === 'verificacion') {
            <div class="empty"><div class="empty-ico"><svg mxIcon="check" size="24"></svg></div><h3>Todo al día</h3><p>No hay negocios esperando verificación.</p></div>
          } @else if (mode() === 'bloqueados') {
            <div class="empty"><div class="empty-ico"><svg mxIcon="shield" size="24"></svg></div><h3>No hay cuentas bloqueadas</h3><p>Aquí aparecerán los negocios que marques como inexistentes.</p></div>
          } @else {
            <div class="empty"><div class="empty-ico"><svg mxIcon="store" size="24"></svg></div><h3>Aún no hay negocios aquí</h3><p>Cuando alguien registre un negocio de este tipo aparecerá en esta lista.</p></div>
          }
        }
      </div>
    </section>`
})
export class AdminList {
  protected readonly data = inject(AdminData);
  protected readonly store = inject(Store);
  private readonly router = inject(Router);

  /** De la configuración de la ruta. */
  readonly mode = input<Mode>('todos');
  /** Id del tipo de negocio (/admin/categoria/<id>). */
  readonly categoria = input('');

  protected readonly scope = signal<Business[]>([]);
  protected readonly loaded = signal(false);
  protected readonly status = signal<BusinessStatus | ''>('');
  protected readonly cat = signal<Category | null>(null);

  protected readonly fixed = computed<BusinessStatus | ''>(() =>
    this.mode() === 'verificacion' ? 'pendiente' : this.mode() === 'bloqueados' ? 'rechazado' : '');
  protected readonly filters = computed(() => [
    { value: '' as const, label: 'Todos', count: this.scope().length },
    { value: 'pendiente' as const, label: 'Por verificar', count: this.count('pendiente') },
    { value: 'verificado' as const, label: 'Verificados', count: this.count('verificado') },
    { value: 'rechazado' as const, label: 'Bloqueados', count: this.count('rechazado') }
  ]);
  protected readonly rows = computed(() => {
    const q = norm(this.data.q());
    const status = this.fixed() || this.status();
    return this.scope().filter(b => (!status || b.status === status) &&
      (!q || norm([b.name, b.owner, b.nit, b.cedula, b.city, b.dept, b.email].join(' ')).includes(q)));
  });

  private request = 0;

  constructor() {
    effect(() => {
      const mode = this.mode(), categoria = this.categoria();
      this.data.version(); // se vuelve a pedir cada vez que el panel recarga sus datos
      untracked(() => void this.load(mode, categoria));
    });
    // Al cambiar de lista (o de tipo de negocio) el filtro de estado vuelve a "Todos".
    effect(() => { this.mode(); this.categoria(); untracked(() => this.status.set('')); });
  }

  protected count(st: BusinessStatus): number { return this.scope().filter(b => b.status === st).length; }
  protected fresh(b: Business): boolean { return b.status === 'pendiente' && isRecent(b.createdAt); }

  private async load(mode: Mode, categoria: string): Promise<void> {
    const request = ++this.request;
    const cat = mode === 'categoria' ? this.store.categories().find(c => c.id === categoria) ?? null : null;
    if (mode === 'categoria' && !cat) { void this.router.navigateByUrl('/admin/resumen', { replaceUrl: true }); return; }
    const scope = await this.store.adminBusinesses({ category: cat?.id }).catch(() => null);
    if (request !== this.request || !scope) return;
    this.cat.set(cat);
    this.scope.set(scope);
    this.loaded.set(true);
  }
}
