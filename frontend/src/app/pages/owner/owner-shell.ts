import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Store } from '../../core/store';
import { replayEnter, useBodyClass } from '../../core/guards';
import { Icon } from '../../shared/icon';
import { Avatar } from '../../shared/ui';
import { OwnerData, typeUrl } from './owner-data';
import { ProductDialog } from './product-dialog';
import { TypeDialog } from './type-dialogs';

/**
 * Panel del dueño del negocio.
 *   /mi-negocio/resumen            estado del negocio y de su catálogo
 *   /mi-negocio/productos          todos los productos
 *   /mi-negocio/productos/<tipo>   productos de un tipo de producto propio
 *   /mi-negocio/perfil             logo, fotos de portada, datos y contraseña (NIT y cédula bloqueados)
 * Los "tipos de producto" ("Bebidas", "Portátiles"…) los crea el dueño con el botón "+" del menú
 * (pueden estar vacíos) y también salen del campo "Tipo de producto" de cada producto.
 */
@Component({
  selector: 'mx-owner-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, ProductDialog, TypeDialog],
  providers: [OwnerData],
  host: { class: 'host-contents' },
  template: `
    <div class="app" [class.menu-open]="menuOpen()">
      <aside class="sidebar" aria-label="Menú de mi negocio">
        <div class="side-head">
          <a class="brand" routerLink="/mi-negocio/resumen"><img class="brand-logo" src="img/logo-merxys-corto.png" alt="Merxys" width="600" height="126"></a>
          <span class="role-tag">Mi negocio</span>
        </div>
        @if (data.business(); as b) {
          <nav class="side-nav" aria-label="Secciones" (click)="closeMenuOnLink($event)">
            <div class="side-group">
              <a class="side-link" routerLink="/mi-negocio/resumen" routerLinkActive="active" ariaCurrentWhenActive="page">
                <svg mxIcon="grid" size="18"></svg><span>Resumen</span></a>
              <a class="side-link" routerLink="/mi-negocio/productos" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
                <svg mxIcon="package" size="18"></svg><span>Mis productos</span><small>{{ data.products().length }}</small></a>
              <a class="side-link" routerLink="/mi-negocio/perfil" routerLinkActive="active" ariaCurrentWhenActive="page">
                <svg mxIcon="store" size="18"></svg><span>Perfil del negocio</span></a>
            </div>
            <div class="side-group">
              <div class="side-title">Tipos de producto
                <button type="button" title="Agregar tipo de producto" aria-label="Agregar tipo de producto" (click)="data.typeDialog.set(true)"><svg mxIcon="plus" size="16"></svg></button>
              </div>
              @for (t of data.types(); track t[0]) {
                <a class="side-link" [routerLink]="typeUrl(t[0])" routerLinkActive="active" ariaCurrentWhenActive="page">
                  <svg mxIcon="folder" size="18"></svg><span>{{ t[0] }}</span><small>{{ t[1] }}</small></a>
              } @empty {
                <p class="side-note">Toca + para crear tus tipos de producto (por ejemplo, “Bebidas” o “Postres”).</p>
              }
            </div>
            <div class="side-group">
              <div class="side-title">Cuenta</div>
              <a class="side-link" routerLink="/" [queryParams]="{ negocio: b.id }"><svg mxIcon="eye" size="18"></svg><span>Ver mi ficha pública</span></a>
            </div>
          </nav>
          <div class="side-foot">
            <a class="side-user" routerLink="/mi-negocio/perfil"><span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="36"></span>
              <div><b>{{ b.name }}</b><small>{{ b.email }}</small></div></a>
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
            <input type="search" placeholder="Buscar en mis productos" aria-label="Buscar en mis productos" [value]="data.q()" (input)="search($any($event.target).value)">
          </label>
          <div class="topbar-right">
            <button type="button" class="btn btn-primary" (click)="data.openProduct()"><svg mxIcon="plus" size="18"></svg><span>Añadir producto</span></button>
          </div>
        </header>
        <main class="content" #view>
          @if (error(); as message) {
            <div class="empty"><div class="empty-ico"><svg mxIcon="alert" size="24"></svg></div><h3>No pudimos cargar tu negocio</h3><p>{{ message }}</p>
              <button type="button" class="btn btn-soft" (click)="load()">Reintentar</button></div>
          } @else if (data.business()) {
            <router-outlet />
          }
        </main>
      </div>
    </div>

    @if (data.productDialog(); as d) {
      <mx-product-dialog [product]="d.product" [presetType]="d.presetType" (done)="data.productDialog.set(null)" />
    }
    @if (data.typeDialog()) {
      <mx-type-dialog (done)="data.typeDialog.set(false)" />
    }`
})
export class OwnerShell {
  protected readonly data = inject(OwnerData);
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly view = viewChild.required<ElementRef<HTMLElement>>('view');

  protected readonly menuOpen = signal(false);
  protected readonly error = signal('');
  protected readonly typeUrl = typeUrl;
  private loadId = 0;

  constructor() {
    useBodyClass('dash');
    // Al abrir el panel y en cada cambio de sección se vuelven a pedir los datos (como si se abriera de nuevo).
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      takeUntilDestroyed(inject(DestroyRef))
    ).subscribe(e => { if (e.urlAfterRedirects.startsWith('/mi-negocio')) void this.load(true); });
  }

  /** Si el administrador bloqueó la cuenta, la API responde 403 y Api lleva al login con el aviso. */
  protected async load(animate = false): Promise<void> {
    const id = ++this.loadId;
    try {
      if (!this.data.consumeFresh()) await this.data.reload();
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
    if (!this.router.url.startsWith('/mi-negocio/productos')) void this.router.navigateByUrl('/mi-negocio/productos');
  }

  protected closeMenuOnLink(e: Event): void {
    if ((e.target as HTMLElement).closest('a')) this.menuOpen.set(false);
  }

  protected async logout(): Promise<void> {
    await this.store.logout();
    await this.router.navigateByUrl('/login');
  }
}
