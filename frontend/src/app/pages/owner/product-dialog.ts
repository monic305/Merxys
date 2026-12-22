import { AfterViewInit, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '../../core/store';
import { ApiError } from '../../core/api';
import type { Product } from '../../core/models';
import { PRODUCT_EXAMPLES } from '../../core/categories';
import { capitalize, norm } from '../../core/format';
import { Modal, Toasts } from '../../shared/modal';
import { PhotoManager } from '../../shared/photos';
import { MAX_PHOTOS, OwnerData, typeOf, typeUrl } from './owner-data';

const priceText = (digits: string) => (digits ? Number(digits).toLocaleString('es-CO') : '');

/** Ventana: añadir / editar producto. */
@Component({
  selector: 'mx-product-dialog',
  imports: [Modal, PhotoManager],
  host: { class: 'host-contents' },
  template: `
    <mx-modal size="md" [heading]="product() ? 'Editar producto' : 'Nuevo producto'"
      [subtitle]="product() ? 'Actualiza la información que ven tus clientes.' : 'Añade un producto o servicio a tu catálogo.'"
      (closed)="done.emit()">
      <form id="productForm" class="stack" novalidate (submit)="$event.preventDefault(); save()">
        <div class="field">
          <span>Fotos <small>· hasta {{ maxPhotos }}, la primera es la portada</small></span>
          <mx-photo-manager #gallery [(photos)]="photos" [max]="maxPhotos" size="1000" quality="0.8" firstLabel="Portada"
            label="Subir fotos del producto" hint="JPG, PNG o WEBP · puedes elegir varias a la vez · arrástralas para ordenarlas" />
        </div>
        <label class="field"><span>Nombre del producto</span>
          <input #nameInput class="input" name="name" required maxlength="80" [placeholder]="'Ej. ' + example()" [value]="name()" (input)="name.set($any($event.target).value)"></label>
        <div class="grid-2">
          <label class="field"><span>Precio</span>
            <div class="input-wrap"><span class="prefix">$</span>
              <input #priceInput class="input" name="price" inputmode="numeric" required maxlength="13" placeholder="0" [value]="price()" (input)="typePrice($any($event.target))"></div></label>
          <label class="field"><span>Tipo de producto</span>
            <input #typeInput class="input" name="category" required maxlength="40" list="typeList" [placeholder]="'Ej. ' + (cat().productTypes[0] || 'General')"
              [value]="type()" (input)="type.set($any($event.target).value)">
            <datalist id="typeList">@for (s of suggestions(); track s) { <option [value]="s"></option> }</datalist></label>
        </div>
        <div class="suggest-types" aria-label="Tipos de producto sugeridos">
          @for (s of suggestions(); track s) {
            <button type="button" [class.on]="isType(s)" (click)="type.set(s)">{{ s }}</button>
          }
        </div>
        <label class="field"><span>Descripción</span>
          <textarea class="textarea" name="description" maxlength="500" placeholder="Características, tamaño, materiales, qué incluye…"
            [value]="description()" (input)="description.set($any($event.target).value)"></textarea>
          <small class="counter">{{ description().length }}/500</small></label>
        <p class="form-error" role="alert">{{ error() }}</p>
      </form>
      <footer class="modal-foot">
        <button type="button" class="btn btn-ghost" (click)="done.emit()">Cancelar</button>
        <button class="btn btn-primary" type="submit" form="productForm" [disabled]="saving()">{{ product() ? 'Guardar cambios' : 'Publicar producto' }}</button>
      </footer>
    </mx-modal>`
})
export class ProductDialog implements AfterViewInit {
  private readonly store = inject(Store);
  private readonly data = inject(OwnerData);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  private readonly priceInput = viewChild.required<ElementRef<HTMLInputElement>>('priceInput');
  private readonly typeInput = viewChild.required<ElementRef<HTMLInputElement>>('typeInput');
  private readonly gallery = viewChild.required<PhotoManager>('gallery');

  readonly product = input<Product | null>(null);
  readonly presetType = input('');
  readonly done = output<void>();

  protected readonly maxPhotos = MAX_PHOTOS;
  protected readonly photos = signal<string[]>([]);
  protected readonly name = signal('');
  protected readonly price = signal('');
  protected readonly type = signal('');
  protected readonly description = signal('');
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  protected readonly cat = computed(() => this.store.category(this.data.business()?.category));
  protected readonly example = computed(() => PRODUCT_EXAMPLES[this.cat().id] || 'Nombre del producto');
  private readonly existing = computed(() => this.data.types().map(([n]) => n));
  protected readonly suggestions = computed(() => [...new Set([...this.existing(), ...this.cat().productTypes])]);

  ngOnInit(): void {
    const p = this.product();
    this.photos.set(p ? [...p.photos] : []);
    this.name.set(p?.name || '');
    this.price.set(p ? Number(p.price).toLocaleString('es-CO') : '');
    this.type.set(p ? typeOf(p) : this.presetType());
    this.description.set(p?.description || '');
  }

  ngAfterViewInit(): void {
    if (this.product()) this.nameInput().nativeElement.focus();
    else this.gallery().focus();
  }

  protected isType(s: string): boolean { return norm(s) === norm(this.type()); }

  protected typePrice(el: HTMLInputElement): void {
    const digits = el.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
    this.price.set(priceText(digits));
    el.value = this.price(); // el valor se reformatea aunque la señal no cambie
  }

  protected async save(): Promise<void> {
    this.error.set('');
    const p = this.product();
    const name = this.name().trim();
    const price = Number(this.price().replace(/\D/g, ''));
    let category = this.type().trim();
    const description = this.description().trim();
    if (!name) { this.error.set('Escribe el nombre del producto.'); return this.nameInput().nativeElement.focus(); }
    if (!price) { this.error.set('Escribe el precio del producto.'); return this.priceInput().nativeElement.focus(); }
    if (!category) { this.error.set('Elige o escribe un tipo de producto para organizar tu catálogo.'); return this.typeInput().nativeElement.focus(); }
    category = this.existing().find(n => norm(n) === norm(category)) || capitalize(category);

    this.saving.set(true);
    try {
      await this.store.saveProduct({ ...(p ? { id: p.id } : {}), name, price, category, description, photos: this.photos() });
    } catch (e) {
      const err = e as ApiError;
      this.error.set(err.status === 413 ? 'Las fotos pesan demasiado. Quita algunas o usa imágenes más livianas.' : err.message);
      return;
    } finally {
      this.saving.set(false);
    }
    this.done.emit();
    this.toasts.show(p ? 'Producto actualizado' : 'Producto publicado');
    await this.data.go(this.router.url.startsWith('/mi-negocio/resumen') ? '/mi-negocio/resumen' : typeUrl(category));
  }
}
