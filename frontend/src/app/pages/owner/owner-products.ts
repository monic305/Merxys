import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { ApiError } from '../../core/api';
import type { Product } from '../../core/models';
import { esc, norm, plural } from '../../core/format';
import { Icon } from '../../shared/icon';
import { Alerts, Toasts } from '../../shared/modal';
import { ProductCard } from '../../shared/product-card';
import { OwnerData, typeOf, typeUrl } from './owner-data';
import { StatusBanner } from './status-banner';
import { RenameTypeDialog } from './type-dialogs';

/** Mis productos: todos o los de un tipo de producto (/mi-negocio/productos/<tipo>). */
@Component({
  selector: 'mx-owner-products',
  imports: [RouterLink, Icon, ProductCard, StatusBanner, RenameTypeDialog],
  host: { class: 'host-contents' },
  template: `
    <mx-status-banner />
    <div class="page-head">
      <div>
        @if (tipo()) { <div class="crumb"><a routerLink="/mi-negocio/productos">Mis productos</a><svg mxIcon="chevronRight" size="14"></svg>Tipo de producto</div> }
        <h1>{{ tipo() || 'Mis productos' }}</h1>
        <p>{{ countText() }}</p>
      </div>
      @if (tipo()) {
        <div class="actions">
          @if (typeCount() === 0) {
            <button type="button" class="btn btn-danger-ghost" (click)="deleteType()"><svg mxIcon="trash" size="17"></svg>Eliminar tipo</button>
          }
          <button type="button" class="btn btn-soft" (click)="renaming.set(true)"><svg mxIcon="edit" size="17"></svg>Renombrar</button>
        </div>
      }
    </div>
    @if (data.types().length > 1) {
      <div class="prod-toolbar">
        <div class="chips">
          <a class="chip" [class.active]="!tipo()" routerLink="/mi-negocio/productos">Todos<small>{{ data.products().length }}</small></a>
          @for (t of data.types(); track t[0]) {
            <a class="chip" [class.active]="t[0] === tipo()" [routerLink]="typeUrl(t[0])">{{ t[0] }}<small>{{ t[1] }}</small></a>
          }
        </div>
      </div>
    }
    <div class="pgrid">
      @if (!list().length && data.q()) {
        <div class="empty span-all"><div class="empty-ico"><svg mxIcon="search" size="24"></svg></div><h3>Sin resultados</h3>
          <p>No tienes productos que coincidan con “{{ data.q() }}”.</p></div>
      } @else {
        @for (p of list(); track p.id) {
          <article mxProductCard [product]="p" [icon]="icon()">
            <div class="pcard-tools">
              <button type="button" title="Editar" [attr.aria-label]="'Editar ' + p.name" (click)="data.openProduct(p)"><svg mxIcon="edit" size="16"></svg></button>
              <button type="button" title="Eliminar" [attr.aria-label]="'Eliminar ' + p.name" (click)="remove(p)"><svg mxIcon="trash" size="16"></svg></button>
            </div>
          </article>
        }
        <button type="button" class="pcard-add" (click)="data.openProduct(null, tipo() || '')">
          <span class="c"><svg mxIcon="plus" size="22"></svg></span>
          <b>Añadir producto</b>
          <small>{{ tipo() ? 'en ' + tipo() : 'Nombre, precio y varias fotos' }}</small>
        </button>
      }
    </div>

    @if (renaming()) { <mx-rename-type-dialog [type]="tipo()!" (done)="renaming.set(false)" /> }`
})
export class OwnerProducts {
  protected readonly data = inject(OwnerData);
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly alerts = inject(Alerts);
  private readonly toasts = inject(Toasts);
  protected readonly typeUrl = typeUrl;

  /** Tipo de producto de la dirección (vacío = todos). */
  readonly tipo = input<string>();
  protected readonly renaming = signal(false);

  protected readonly icon = computed(() => this.store.category(this.data.business()?.category).icon);
  protected readonly typeCount = computed(() => this.data.types().find(([n]) => n === this.tipo())?.[1]);
  protected readonly list = computed(() => {
    const q = norm(this.data.q());
    const type = this.tipo();
    return this.data.products().filter(p => (!type || typeOf(p) === type) &&
      (!q || norm([p.name, p.description, p.category].join(' ')).includes(q)));
  });
  protected readonly countText = computed(() => {
    const n = this.list().length;
    return `${plural(n, 'producto', 'productos')}${this.data.q() ? ` para “${this.data.q()}”` : this.tipo() ? ' de este tipo' : ' en tu catálogo'}`;
  });

  constructor() {
    // Un tipo que ya no existe (renombrado o eliminado) lleva a todos los productos.
    effect(() => {
      const type = this.tipo();
      if (type && !this.data.types().some(([n]) => n === type)) void this.router.navigateByUrl('/mi-negocio/productos', { replaceUrl: true });
    });
  }

  protected async remove(p: Product): Promise<void> {
    const ok = await this.alerts.confirm({
      tone: 'danger', iconName: 'trash',
      title: '¿Eliminar este producto?',
      message: `<strong>${esc(p.name)}</strong> dejará de aparecer en tu ficha. Esta acción no se puede deshacer.`,
      primary: 'Eliminar'
    });
    if (!ok) return;
    try { await this.store.deleteProduct(p.id); } catch (e) { this.toasts.show((e as ApiError).message, 'bad'); return; }
    this.toasts.show('Producto eliminado');
    await this.data.reload();
  }

  protected async deleteType(): Promise<void> {
    const type = this.tipo()!;
    const ok = await this.alerts.confirm({
      tone: 'danger', iconName: 'trash',
      title: '¿Eliminar este tipo de producto?',
      message: `<strong>${esc(type)}</strong> no tiene productos. Dejará de aparecer en tu menú.`,
      primary: 'Eliminar'
    });
    if (!ok) return;
    try { await this.store.deleteProductType(type); } catch (e) { this.toasts.show((e as ApiError).message, 'bad'); return; }
    this.toasts.show(`Se eliminó “${type}”`);
    await this.data.go('/mi-negocio/productos');
  }
}
