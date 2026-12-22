import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { Session } from '../../core/session';
import { ApiError } from '../../core/api';
import type { Business, Product } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Avatar, Badge, WebLink, WebPipe } from '../../shared/ui';
import { Modal } from '../../shared/modal';
import { ProductCard } from '../../shared/product-card';

/** Ficha del negocio en la misma ventana: portada con fotos (tipo red social), datos y productos. */
@Component({
  selector: 'div[mxBusinessView]',
  imports: [RouterLink, Icon, Avatar, Badge, WebLink, WebPipe, Modal, ProductCard],
  host: { class: 'ficha-inner' },
  template: `
    @if (loading()) {
      <div class="ficha-loading"><div class="cover cover-skeleton"></div><p class="muted">Cargando…</p></div>
    } @else if (failure(); as f) {
      <div class="empty"><div class="empty-ico"><svg mxIcon="store" size="26"></svg></div>
        <h3>{{ f.status === 404 ? 'Este negocio no está disponible' : 'No pudimos abrir la ficha' }}</h3>
        <p>{{ f.status === 404 ? 'Puede que aún esté en revisión o que ya no esté publicado.' : f.message }}</p>
        <button type="button" class="btn btn-soft" (click)="back.emit()"><svg mxIcon="arrowLeft" size="17"></svg>Volver</button></div>
    } @else if (business(); as b) {
      @if (mine()) {
        <div class="ficha-owner"><svg mxIcon="eye" size="18"></svg><span>Así ven tu ficha los clientes{{ b.status === 'verificado' ? '' : ' cuando sea verificada' }}.</span>
          <a class="btn btn-sm btn-soft" routerLink="/mi-negocio/perfil" fragment="portada"><svg mxIcon="image" size="16"></svg>Editar portada</a>
          <a class="btn btn-sm btn-ghost" routerLink="/mi-negocio">Volver a mi panel</a></div>
      }
      <section class="cover" [class.cover-empty]="!b.photos.length" aria-label="Fotos del negocio">
        @if (b.photos.length) {
          <div #track class="cover-track" tabindex="0" (scroll)="onScroll()" (keydown.arrowleft)="arrow($event, -1)" (keydown.arrowright)="arrow($event, 1)">
            @for (src of b.photos; track $index; let i = $index) {
              <button type="button" class="cover-slide" (click)="openPhoto(i)" [attr.aria-label]="'Ver foto ' + (i + 1) + ' de ' + b.photos.length">
                <img [src]="src" [alt]="b.name + ' · foto ' + (i + 1)" [attr.loading]="i ? 'lazy' : null"></button>
            }
          </div>
          @if (b.photos.length > 1) {
            <button type="button" class="cover-nav prev" aria-label="Foto anterior" (click)="goTo(slide() - 1)"><svg mxIcon="chevronLeft" size="20"></svg></button>
            <button type="button" class="cover-nav next" aria-label="Foto siguiente" (click)="goTo(slide() + 1)"><svg mxIcon="chevronRight" size="20"></svg></button>
            <div class="cover-dots">@for (src of b.photos; track $index; let i = $index) { <i [class.on]="i === slide()"></i> }</div>
            <span class="cover-count"><svg mxIcon="image" size="14"></svg><b>{{ slide() + 1 }}</b> / {{ b.photos.length }}</span>
          }
        } @else {
          <span class="cover-ico"><svg [mxIcon]="cat().icon" size="40"></svg></span>
        }
        <button type="button" class="icon-btn cover-back" aria-label="Volver" (click)="back.emit()"><svg mxIcon="arrowLeft"></svg></button>
      </section>

      <header class="ficha-head">
        <div class="ficha-avatar"><span mxAvatar [name]="b.name" [src]="b.logo" size="136"></span></div>
        <div class="ficha-title">
          <span class="result-cat"><svg [mxIcon]="cat().icon" size="14"></svg>{{ cat().name }}</span>
          <h1>{{ b.name }}</h1>
          <p class="muted"><svg mxIcon="pin" size="15"></svg>{{ b.city }}, {{ b.dept }}
            @if (b.status === 'verificado') { <span class="verified"><svg mxIcon="shield" size="14"></svg>Verificado</span> }
            @else { <span [mxBadge]="b.status"></span> }</p>
        </div>
        <div class="ficha-actions">
          <a class="btn btn-primary" [href]="'tel:+57' + b.phone"><svg mxIcon="phone" size="17"></svg>Llamar</a>
          <a class="btn btn-soft" [href]="'https://wa.me/' + whatsapp()" rel="noopener">WhatsApp</a>
          <a class="btn btn-soft" [href]="'mailto:' + b.email"><svg mxIcon="mail" size="17"></svg>Correo</a>
          @if (b.website | web; as site) {
            <a class="btn btn-soft" [href]="site" rel="noopener noreferrer nofollow"><svg mxIcon="globe" size="17"></svg>Página web</a>
          }
        </div>
      </header>

      <div class="ficha-grid">
        <aside class="ficha-side">
          <section class="ficha-box">
            <h2>Información</h2>
            <p class="ficha-desc">{{ b.description }}</p>
            <ul class="ficha-info">
              <li><svg mxIcon="pin" size="18"></svg><span>{{ b.address }} · {{ b.city }}, {{ b.dept }}</span></li>
              <li><svg mxIcon="clock" size="18"></svg><span>{{ b.hours || 'Horario no indicado' }}</span></li>
              <li><svg mxIcon="phone" size="18"></svg><span>{{ b.phone }}</span></li>
              <li><svg mxIcon="mail" size="18"></svg><span>{{ b.email }}</span></li>
              @if (b.website | web) { <li><svg mxIcon="globe" size="18"></svg><span><mx-web-link [url]="b.website" /></span></li> }
            </ul>
          </section>
          @if (b.photos.length) {
            <section class="ficha-box">
              <div class="ficha-box-head"><h2>Fotos</h2><span class="muted">{{ b.photos.length }}</span></div>
              <div class="ficha-photos">
                @for (src of b.photos.slice(0, 9); track $index; let i = $index) {
                  <button type="button" (click)="openPhoto(i)" [attr.aria-label]="'Ver foto ' + (i + 1)"><img [src]="src" alt="" loading="lazy"></button>
                }
              </div>
            </section>
          }
        </aside>

        <section class="ficha-box ficha-products">
          <div class="biz-products-head">
            <h2>Productos y servicios <span class="muted">{{ products().length }}</span></h2>
            @if (types().length > 1) {
              <div class="chips">
                @for (t of chipTypes(); track t) {
                  <button type="button" class="chip" [attr.aria-pressed]="type() === t" (click)="type.set(t)">{{ t }}</button>
                }
              </div>
            }
          </div>
          <div class="pgrid">
            @for (p of products(); track p.id) {
              <article mxProductCard [product]="p" [icon]="cat().icon" [hidden]="type() !== 'Todos' && (p.category || 'General') !== type()"></article>
            } @empty {
              <p class="muted">Este negocio aún no ha publicado productos.</p>
            }
          </div>
        </section>
      </div>
    }

    @if (photo() !== null && business(); as b) {
      <mx-modal size="xl" bare (closed)="photo.set(null)">
        <div bare class="lightbox" (keydown.arrowleft)="stepPhoto(-1)" (keydown.arrowright)="stepPhoto(1)">
          <img [src]="b.photos[photo()!]" [alt]="b.name + ' · foto ' + (photo()! + 1)">
          <button type="button" class="icon-btn lb-close" aria-label="Cerrar" (click)="photo.set(null)"><svg mxIcon="x"></svg></button>
          @if (b.photos.length > 1) {
            <button type="button" class="cover-nav prev" aria-label="Foto anterior" (click)="stepPhoto(-1)"><svg mxIcon="chevronLeft" size="20"></svg></button>
            <button type="button" class="cover-nav next" aria-label="Foto siguiente" (click)="stepPhoto(1)"><svg mxIcon="chevronRight" size="20"></svg></button>
          }
          <p class="lb-caption">{{ b.name }} · {{ photo()! + 1 }} de {{ b.photos.length }}</p>
        </div>
      </mx-modal>
    }`
})
export class BusinessView {
  private readonly store = inject(Store);
  private readonly session = inject(Session);
  private readonly title = inject(Title);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');

  readonly id = input.required<string>();
  readonly back = output<void>();

  protected readonly loading = signal(true);
  protected readonly failure = signal<ApiError | null>(null);
  protected readonly business = signal<Business | null>(null);
  protected readonly products = signal<Product[]>([]);
  protected readonly type = signal('Todos');
  protected readonly slide = signal(0);
  protected readonly photo = signal<number | null>(null);

  protected readonly cat = computed(() => this.store.category(this.business()?.category));
  protected readonly types = computed(() => [...new Set(this.products().map(p => p.category || 'General'))]);
  protected readonly chipTypes = computed(() => ['Todos', ...this.types()]);
  protected readonly whatsapp = computed(() => '57' + String(this.business()?.phone ?? '').replace(/\D/g, ''));
  protected readonly mine = computed(() => !!this.business() && this.session.user()?.businessId === this.business()!.id);

  private request = 0;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    this.failure.set(null);
    this.type.set('Todos');
    this.slide.set(0);
    try {
      // La API solo entrega negocios verificados (o el propio, si el dueño tiene sesión)
      const { business, products } = await this.store.business(id);
      if (request !== this.request) return;
      this.business.set(business);
      this.products.set(products);
      this.title.setTitle(`${business.name} · Merxys`);
      this.store.recordVisit(business.id); // estadística: alguien vio esta ficha (el dueño no cuenta)
    } catch (e) {
      if (request !== this.request) return;
      this.failure.set(e as ApiError);
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  /* Portada: carrusel que se desliza con el dedo (scroll-snap) o con las flechas. */
  protected onScroll(): void {
    const t = this.track()?.nativeElement;
    if (t) this.slide.set(Math.round(t.scrollLeft / t.clientWidth));
  }

  protected goTo(i: number): void {
    const t = this.track()?.nativeElement;
    const count = this.business()?.photos.length ?? 0;
    if (t && count) t.scrollTo({ left: ((i + count) % count) * t.clientWidth, behavior: 'smooth' });
  }

  protected arrow(e: Event, d: number): void {
    if ((this.business()?.photos.length ?? 0) < 2) return;
    e.preventDefault();
    this.goTo(this.slide() + d);
  }

  /* Foto en grande (misma ventana), con flechas para pasar las demás. */
  protected openPhoto(i: number): void { this.photo.set(i); }

  protected stepPhoto(d: number): void {
    const n = this.business()?.photos.length ?? 0;
    this.photo.update(i => (i === null || !n ? i : (i + d + n) % n));
  }
}
