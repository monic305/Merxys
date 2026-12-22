import { Component, input, signal } from '@angular/core';
import type { Product } from '../core/models';
import { Icon } from './icon';
import { CopPipe } from './ui';

/**
 * Tarjeta de producto con sus fotos (flechas para pasarlas).
 * <article mxProductCard [product]="p" icon="comida"> <div class="pcard-tools">…</div> </article>
 */
@Component({
  selector: 'article[mxProductCard]',
  imports: [Icon, CopPipe],
  host: { class: 'pcard' },
  template: `
    <ng-content select=".pcard-tools" />
    <div class="pcard-media">
      @for (src of product().photos; track $index; let i = $index) {
        <img [src]="src" [alt]="product().name" [hidden]="i !== index()">
      } @empty {
        <span class="pcard-ph"><svg [mxIcon]="icon()" size="28"></svg></span>
      }
      @if (product().photos.length > 1) {
        <button type="button" class="pnav prev" aria-label="Foto anterior" (click)="step(-1)"><svg mxIcon="chevronLeft" size="16"></svg></button>
        <button type="button" class="pnav next" aria-label="Foto siguiente" (click)="step(1)"><svg mxIcon="chevronRight" size="16"></svg></button>
        <span class="pcount">{{ product().photos.length }} fotos</span>
      }
    </div>
    <div class="pcard-body">
      <span class="pcard-cat">{{ product().category || 'General' }}</span>
      <h4>{{ product().name }}</h4>
      <p>{{ product().description }}</p>
      <strong>{{ product().price | cop }}</strong>
    </div>`
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly icon = input('store');
  protected readonly index = signal(0);

  protected step(d: number): void {
    const n = this.product().photos.length;
    this.index.update(i => (i + d + n) % n);
  }
}
