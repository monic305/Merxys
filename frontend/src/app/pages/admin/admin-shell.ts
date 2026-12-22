import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Store } from '../../core/store';
import { Session } from '../../core/session';
import { replayEnter, useBodyClass } from '../../core/guards';
import type { Category } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Avatar } from '../../shared/ui';
import { Toasts } from '../../shared/modal';
import { CategoryDialog } from '../../shared/category-dialog';
import { AdminData } from './admin-data';
import { CategoryPicker } from './category-picker';
import { AdminBusinessDialog } from './business-dialog';

const LIST_VIEWS = /^\/admin\/(negocios|verificacion|bloqueados|categoria)/;

/**
 * Panel del administrador.
 *   /admin/resumen           estadísticas generales y por tipo
 *   /admin/verificacion      negocios nuevos por verificar
 *   /admin/negocios          todos los negocios
 *   /admin/bloqueados        cuentas bloqueadas
 *   /admin/categoria/<id>    negocios de un tipo (comida, tecnología…)
 *   /admin/perfil            datos del administrador
 */
@Component({
  selector: 'mx-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, CategoryDialog, CategoryPicker, AdminBusinessDialog],
  providers: [AdminData],
  host: { class: 'host-contents' },
  template: `
    <div class="app" [class.menu-open]="menuOpen()">
      <aside class="sidebar" aria-label="Menú del administrador">
        <div class="side-head">
          <a class="brand" routerLink="/admin/resumen"><img class="brand-logo" src="img/logo-merxys-corto.png" alt="Merxys" width="600" height="126"></a>
          <span class="role-tag">Admin</span>
        </div>
        @if (data.stats(); as s) {
          <nav class="side-nav" aria-label="Secciones" (click)="closeMenuOnLink($event)">
            <div class="side-group">
              <a class="side-link" routerLink="/admin/resumen" routerLinkActive="active" ariaCurrentWhenActive="page"><svg mxIcon="grid" size="18"></svg><span>Resumen</span></a>
              <a class="side-link" routerLink="/admin/verificacion" routerLinkActive="active" ariaCurrentWhenActive="page"><svg mxIcon="inbox" size="18"></svg><span>Por verificar</span>
                @if (s.pendientes) { <b class="pill">{{ s.pendientes }}</b> } @else { <small>0</small> }</a>
              <a class="side-link" routerLink="/admin/negocios" routerLinkActive="active" ariaCurrentWhenActive="page"><svg mxIcon="store" size="18"></svg><span>Todos los negocios</span><small>{{ s.total }}</small></a>
              <a class="side-link" routerLink="/admin/bloqueados" routerLinkActive="active" ariaCurrentWhenActive="page"><svg mxIcon="ban" size="18"></svg><span>Cuentas bloqueadas</span><small>{{ s.bloqueados }}</small></a>
            </div>
            <div class="side-group">
              <div class="side-title">Tipos de negocio
                <button type="button" title="Agregar categoría" aria-label="Agregar categoría" (click)="data.categoryDialog.set(true)"><svg mxIcon="plus" size="16"></svg></button>
              </div>
              <div mxCategoryPicker [categories]="s.porCategoria" [selected]="selectedCategory()" (picked)="pickCategory($event)"></div>
            </div>
            <div class="side-group">
              <div class="side-title">Cuenta</div>
              <a class="side-link" routerLink="/admin/perfil" routerLinkActive="active" ariaCurrentWhenActive="page"><svg mxIcon="user" size="18"></svg><span>Mi perfil</span></a>
              <a class="side-link" routerLink="/"><svg mxIcon="search" size="18"></svg><span>Ver buscador público</span></a>
            </div>
          </nav>
        }
        @if (user(); as u) {
          <div class="side-foot">
            <a class="side-user" routerLink="/admin/perfil"><span mxAvatar [name]="u.name" [src]="u.avatar" size="36"></span>
              <div><b>{{ u.name }}</b><small>{{ u.email }}</small></div></a>
            <button type="button" class="icon-btn" title="Cerrar sesión" aria-label="Cerrar sesión" (click)="logout()"><svg mxIcon="logout" size="18"></svg></button>
          </div>
        }
      </aside>
      <div class="scrim" (click)="menuOpen.set(false)"></div>

      <div class="main">
        <header class="topbar">
          <button type="button" class="icon-btn menu-btn" aria-label="Abrir menú" (click)="menuOpen.set(!menuOpen())"><svg mxIcon="menu" size="18"></svg></button>
          <label class="topsearch">
            <svg mxIcon="search" size="18"></svg>
            <input type="search" placeholder="Buscar por negocio, propietario, NIT o municipio" aria-label="Buscar negocios" [value]="data.q()" (input)="search($any($event.target).value)">
          </label>
          <div class="topbar-right">
            <a class="btn btn-ghost" routerLink="/"><svg mxIcon="search" size="18"></svg><span>Ver buscador</span></a>
          </div>
        </header>
        <main class="content" #view>
          @if (error(); as message) {
            <div class="empty"><div class="empty-ico"><svg mxIcon="alert" size="24"></svg></div><h3>No pudimos cargar la información</h3><p>{{ message }}</p>
              <button type="button" class="btn btn-soft" (click)="load()">Reintentar</button></div>
          } @else if (data.stats()) {
            <router-outlet />
          }
        </main>
      </div>
    </div>

    @if (data.openBusiness(); as id) {
      <mx-admin-business-dialog [id]="id" (done)="data.openBusiness.set(null)" />
    }
    @if (data.categoryDialog()) {
      <mx-category-dialog (done)="categoryCreated($event)" />
    }`
})
export class AdminShell {
  protected readonly data = inject(AdminData);
  private readonly store = inject(Store);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly view = viewChild.required<ElementRef<HTMLElement>>('view');

  protected readonly menuOpen = signal(false);
  protected readonly error = signal('');
  protected readonly user = computed(() => this.session.user());
  private readonly url = signal(this.router.url);
  protected readonly selectedCategory = computed(() => {
    const m = /^\/admin\/categoria\/([^?#/]+)/.exec(this.url());
    return m ? decodeURIComponent(m[1]) : '';
  });
  private loadId = 0;

  constructor() {
    useBodyClass('dash');
    // Al abrir el panel y en cada cambio de sección se recargan las estadísticas.
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      takeUntilDestroyed(inject(DestroyRef))
    ).subscribe(e => {
      this.url.set(e.urlAfterRedirects);
      if (e.urlAfterRedirects.startsWith('/admin')) void this.load(true);
    });
  }

  protected async load(animate = false): Promise<void> {
    const id = ++this.loadId;
    try {
      await this.data.reload();
      if (id !== this.loadId) return;
      this.error.set('');
      if (animate) replayEnter(this.view().nativeElement);
    } catch (e) {
      if (id !== this.loadId) return;
      this.error.set((e as Error).message);
    }
  }

  protected search(value: string): void {
    this.data.q.set(value.trim());
    if (!LIST_VIEWS.test(this.router.url)) void this.router.navigateByUrl('/admin/negocios');
  }

  protected pickCategory(id: string): void {
    void this.router.navigate(['/admin/categoria', id]);
  }

  protected categoryCreated(created: Category | null): void {
    this.data.categoryDialog.set(false);
    if (!created) return;
    this.toasts.show(`Categoría “${created.name}” agregada`);
    this.pickCategory(created.id);
  }

  protected closeMenuOnLink(e: Event): void {
    if ((e.target as HTMLElement).closest('a, li[role=option]')) this.menuOpen.set(false);
  }

  protected async logout(): Promise<void> {
    await this.store.logout();
    await this.router.navigateByUrl('/login');
  }
}
