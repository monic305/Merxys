import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '../../core/store';
import type { Business, OwnerStats, Product, ProductType } from '../../core/models';

/** Cuenta jurídica creada antes de pedir el representante: hay que pedirle que lo escriba. */
export const PENDING_REPRESENTATIVE = 'Representante por registrar';
export const MAX_PHOTOS = 8;        // fotos por producto
export const MAX_COVER_PHOTOS = 8;  // fotos de portada del negocio

export const typeOf = (p: Product): string => p.category || 'General';
export const typeUrl = (t: string): string => '/mi-negocio/productos/' + encodeURIComponent(t);

/**
 * Datos del panel del dueño: copia local de lo que hay en el servidor. Se recarga en cada
 * navegación y después de cada cambio. Vive mientras el panel esté abierto (lo provee OwnerShell).
 */
@Injectable()
export class OwnerData {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  readonly business = signal<Business | null>(null);
  readonly products = signal<Product[]>([]);
  readonly productTypes = signal<ProductType[]>([]);
  readonly stats = signal<OwnerStats | null>(null);
  /** Texto del buscador de la barra superior (filtra "Mis productos"). */
  readonly q = signal('');
  /** Ventana de producto abierta: { product: null } = producto nuevo. */
  readonly productDialog = signal<{ product: Product | null; presetType: string } | null>(null);
  readonly typeDialog = signal(false);

  /** [[tipo de producto, cantidad], …] ordenado alfabéticamente (la API ya lo ordena); incluye los vacíos */
  readonly types = computed(() => this.productTypes().map(t => [t.name, t.productCount] as [string, number]));

  async reload(): Promise<void> {
    // Las estadísticas no son indispensables: si fallan, el panel se muestra igual.
    const [business, products, types, , stats] = await Promise.all([
      this.store.myBusiness(), this.store.myProducts(), this.store.myProductTypes(),
      this.store.loadCategories(), this.store.myStats().catch(() => null)
    ]);
    this.business.set(business);
    this.products.set(products);
    this.productTypes.set(types);
    this.stats.set(stats);
  }

  private fresh = false;

  /**
   * Después de un cambio: recarga los datos y va a la sección indicada. Se recarga ANTES de navegar
   * para que la nueva sección ya conozca, por ejemplo, el tipo de producto recién creado.
   */
  async go(url: string): Promise<void> {
    await this.reload();
    if (this.router.serializeUrl(this.router.parseUrl(url)) === this.router.url) return;
    this.fresh = true; // la navegación no necesita volver a pedir los datos
    await this.router.navigateByUrl(url);
    this.fresh = false;
  }

  /** true si los datos se acaban de recargar para la navegación en curso. */
  consumeFresh(): boolean {
    const f = this.fresh;
    this.fresh = false;
    return f;
  }

  /** Tipo de producto de la página actual (para proponerlo al añadir un producto). */
  currentType(): string {
    const m = /^\/mi-negocio\/productos\/([^?#]+)/.exec(this.router.url);
    return m ? decodeURIComponent(m[1]) : '';
  }

  openProduct(product: Product | null = null, presetType = this.currentType()): void {
    this.productDialog.set({ product, presetType });
  }
}
