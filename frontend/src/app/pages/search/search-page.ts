import { Component, DOCUMENT, DestroyRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Store } from '../../core/store';
import { useBodyClass } from '../../core/guards';
import type { PlaceDepartment, SearchResponse } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Avatar, CopPipe, WebPipe } from '../../shared/ui';
import { AuthLinks, PublicFooter } from '../../shared/public-chrome';
import { SUGGESTIONS, SearchRequest, Searchbox, rememberSearch } from './searchbox';
import { BusinessView } from './business-view';

/** Estado de la página, guardado en la dirección para poder compartirla. */
interface SearchState {
  q: string;
  cat: string;
  /** 'd:15' (todo un departamento) o 'm:15759' (un municipio), códigos DIVIPOLA */
  place: string;
  /** id del negocio cuya ficha está abierta ('' = inicio o resultados) */
  negocio: string;
}

/**
 * Buscador público. Tres vistas en la misma página (sin abrir ventanas nuevas):
 *   inicio      /
 *   resultados  /?q=…&cat=…&lugar=…
 *   ficha       /?negocio=<id>  (portada tipo red social)
 */
@Component({
  selector: 'mx-search-page',
  imports: [RouterLink, Icon, Avatar, CopPipe, WebPipe, AuthLinks, PublicFooter, Searchbox, BusinessView],
  host: { class: 'host-contents' },
  template: `
    <header class="topnav" [class.scrolled]="scrolled()">
      <a class="brand topnav-brand" routerLink="/" title="Ir al inicio"><img class="brand-logo" src="img/logo-merxys-corto.png" alt="Merxys" width="600" height="126"></a>
      <form mxSearchbox compact [q]="state().q" [place]="state().place" [places]="places()" (search)="onSearch($event, true)"></form>
      <nav mxAuthLinks avatar></nav>
    </header>

    <!-- Inicio tipo buscador -->
    <main class="home" [hidden]="searching() || !!state().negocio">
      <div class="home-inner">
        <h1 class="home-logo"><img class="brand-logo" src="img/logo-merxys.png" alt="Merxys · Directorio virtual de comercio y servicios" width="900" height="251"></h1>
        <p class="home-tagline">Encuentra negocios, productos y servicios cerca de ti</p>
        <form #homeBox mxSearchbox [q]="state().q" [place]="state().place" [places]="places()" (search)="onSearch($event, false)"></form>
        <div class="suggest" aria-label="Búsquedas sugeridas">
          @for (t of suggestions; track t) {
            <button type="button" class="suggest-item" (click)="go({ q: t, cat: '', place: '' })"><svg mxIcon="search" size="14"></svg>{{ t }}</button>
          }
        </div>
        <section class="shortcuts" aria-label="Explorar por categoría">
          <div class="shortcuts-grid">
            @if (ready()) {
              @for (c of store.categories(); track c.id) {
                <button type="button" class="shortcut" (click)="go({ q: '', cat: c.id, place: '' })">
                  <span class="shortcut-ico"><svg [mxIcon]="c.icon" size="22"></svg></span>
                  <span class="shortcut-name">{{ c.name }}</span>
                </button>
              }
            }
          </div>
        </section>
      </div>
    </main>

    <!-- Resultados -->
    <main class="results" [hidden]="!searching() || !!state().negocio">
      <nav class="tabs" aria-label="Categorías">
        @if (data(); as d) {
          <div class="tabs-inner">
            @for (t of tabs(); track t.id) {
              <button type="button" class="tab" [class.active]="state().cat === t.id" (click)="go({ cat: t.id })">
                <svg [mxIcon]="t.icon" size="16"></svg>{{ t.name }}@if (t.id) { <small>{{ t.count }}</small> }</button>
            }
          </div>
        }
      </nav>
      <div class="results-wrap">
        <section class="results-list">
          <p class="results-meta" aria-live="polite">
            @if (loadingResults()) { Buscando… }
            @else if (data(); as d) {
              {{ d.total }} {{ d.total === 1 ? 'negocio encontrado' : 'negocios encontrados' }}@if (state().q) { para <b>“{{ state().q }}”</b> }
              @else if (state().cat) { en <b>{{ store.category(state().cat).name }}</b> }@if (whereName()) { en <b>{{ whereName() }}</b> }
              @if (d.partial) { <span class="results-note">Ninguno tiene todas las palabras: estos coinciden con parte de tu búsqueda.</span> }
            }
          </p>
          <div>
            @if (searchError(); as message) {
              <div class="empty"><div class="empty-ico"><svg mxIcon="alert" size="26"></svg></div><h3>No pudimos buscar</h3><p>{{ message }}</p></div>
            } @else if (data(); as d) {
              @for (r of d.results; track r.business.id) {
                <article class="result">
                  <span mxAvatar [name]="r.business.name" [src]="r.business.logo || r.business.photo" size="44"></span>
                  <div class="result-body">
                    <div class="result-top">
                      <span class="result-cat"><svg [mxIcon]="r.category.icon" size="14"></svg>{{ r.category.name }}</span>
                      <span class="dot"></span>
                      <span>{{ r.business.city }}, {{ r.business.dept }}</span>
                      <span class="verified" title="Negocio verificado por Merxys"><svg mxIcon="shield" size="14"></svg>Verificado</span>
                    </div>
                    <h3><button type="button" class="result-title" (click)="openBusiness(r.business.id)">{{ r.business.name }}</button></h3>
                    <p class="result-desc">{{ r.business.description }}</p>
                    <!-- la API ya ordena primero los productos que coinciden (máx. 3) -->
                    @if (r.products.length) {
                      <div class="result-products">
                        @for (p of r.products; track p.id) { <span class="pchip" [class.hit]="p.matched">{{ p.name }} <b>{{ p.price | cop }}</b></span> }
                        @if (r.productCount > r.products.length) { <span class="pchip more">+{{ r.productCount - r.products.length }}</span> }
                      </div>
                    }
                    <div class="result-links">
                      <a [href]="'tel:+57' + r.business.phone"><svg mxIcon="phone" size="15"></svg>Llamar</a>
                      <a [href]="'mailto:' + r.business.email"><svg mxIcon="mail" size="15"></svg>Correo</a>
                      @if (r.business.website | web; as site) { <a [href]="site" rel="noopener noreferrer nofollow"><svg mxIcon="globe" size="15"></svg>Página web</a> }
                      <span><svg mxIcon="pin" size="15"></svg>{{ r.business.address }}</span>
                      <span><svg mxIcon="clock" size="15"></svg>{{ r.business.hours || 'Horario no indicado' }}</span>
                    </div>
                  </div>
                  @if (r.business.photo) {
                    <button type="button" class="result-thumb" (click)="openBusiness(r.business.id)" [attr.aria-label]="'Ver ' + r.business.name"><img [src]="r.business.photo" alt=""></button>
                  }
                </article>
              } @empty {
                <div class="empty">
                  <div class="empty-ico"><svg mxIcon="search" size="26"></svg></div>
                  <h3>No encontramos resultados</h3>
                  <p>Prueba con otra palabra, revisa la ortografía o busca en toda Colombia.</p>
                  <button type="button" class="btn btn-soft" (click)="go({ q: '', cat: '', place: '' })">Limpiar búsqueda</button></div>
              }
            }
          </div>
        </section>
        <aside class="results-aside">
          <div class="promo">
            <span class="promo-ico"><svg mxIcon="store" size="22"></svg></span>
            <h3>¿Tienes un negocio?</h3>
            <p>Haz que te encuentren quienes buscan lo que vendes. Es gratis.</p>
            <a class="btn btn-primary btn-sm" routerLink="/registro">Registrar mi negocio</a>
          </div>
        </aside>
      </div>
    </main>

    <!-- Ficha del negocio (misma ventana): portada con fotos, datos y productos -->
    <main class="ficha" [hidden]="!state().negocio">
      @if (state().negocio) { <div mxBusinessView [id]="state().negocio" (back)="closeBusiness()"></div> }
    </main>

    <footer mxPublicFooter></footer>`
})
export class SearchPage {
  protected readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly title = inject(Title);
  private readonly body = inject(DOCUMENT).body;
  private readonly homeBox = viewChild.required<Searchbox>('homeBox');

  protected readonly suggestions = SUGGESTIONS;
  protected readonly scrolled = signal(false);
  protected readonly ready = signal(false);
  protected readonly places = signal<PlaceDepartment[]>([]);
  protected readonly data = signal<SearchResponse | null>(null);
  protected readonly loadingResults = signal(false);
  protected readonly searchError = signal('');

  protected readonly state = toSignal(this.route.queryParamMap.pipe(map((p): SearchState => ({
    q: p.get('q') || '',
    cat: p.get('cat') || '',
    place: /^(d:\d{2}|m:\d{5})$/.test(p.get('lugar') || '') ? p.get('lugar')! : '',
    negocio: /^[0-9a-f-]{36}$/i.test(p.get('negocio') || '') ? p.get('negocio')! : ''
  }))), { requireSync: true });

  protected readonly searching = computed(() => { const s = this.state(); return !!(s.q || s.cat || s.place); });

  /** Nombre del lugar elegido ('m:15759' -> 'Sogamoso'). */
  private readonly placeNames = computed(() => {
    const names = new Map<string, string>();
    for (const d of this.places()) {
      names.set('d:' + d.code, d.name);
      for (const m of d.municipalities) names.set('m:' + m.code, m.name);
    }
    return names;
  });
  /** Filtro elegido o lugar escrito en la búsqueda ("comida en Sogamoso"). */
  protected readonly whereName = computed(() => this.placeNames().get(this.state().place) || this.data()?.place || '');

  /** Pestañas de categoría tipo "Todo / Imágenes / Noticias" (conteos calculados por la API). */
  protected readonly tabs = computed(() => {
    const counts = this.data()?.categoryCounts ?? {};
    const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
    const cat = this.state().cat;
    return [{ id: '', name: 'Todo', icon: 'search', count: totalAll },
      ...this.store.categories().map(c => ({ id: c.id, name: c.name, icon: c.icon, count: counts[c.id] || 0 }))]
      .filter(t => !t.id || t.count || t.id === cat);
  });

  /** La ficha se abrió desde los resultados: "Volver" usa el Atrás del navegador. */
  private fichaFromApp = false;
  private lastRequest = 0; // descarta respuestas viejas si la persona busca de nuevo antes de que lleguen

  constructor() {
    useBodyClass('public');
    this.store.recordVisit(); // estadística: una visita al buscador

    // Los tipos de negocio vienen de la API (también los que crea el administrador) y los lugares,
    // para que el título de los resultados traiga el nombre del municipio elegido.
    void Promise.all([
      this.store.loadCategories(),
      this.store.places().then(p => this.places.set(p)).catch(() => { /* sin conexión: se puede buscar en toda Colombia */ })
    ]).then(() => this.ready.set(true));

    effect(() => {
      const s = this.state();
      const onPage = this.searching() || !!s.negocio;
      this.body.classList.toggle('is-searching', onPage);
      if (!s.negocio) this.fichaFromApp = false;
      if (!this.ready() || s.negocio) return;
      untracked(() => void this.render(s));
    });
    inject(DestroyRef).onDestroy(() => this.body.classList.remove('is-searching'));
  }

  @HostListener('window:scroll') onScroll(): void { this.scrolled.set(scrollY > 4); }

  /* ---------- Navegación con dirección compartible ---------- */
  protected go(next: Partial<SearchState>, replace = false): void {
    const s = { ...this.state(), ...next };
    rememberSearch(s.q);
    void this.router.navigate([], {
      queryParams: { q: s.q || null, cat: s.cat || null, lugar: s.place || null, negocio: s.negocio || null },
      replaceUrl: replace
    });
  }

  protected onSearch(req: SearchRequest, compact: boolean): void {
    const cat = req.cat ?? (req.keepCat ? this.state().cat : '');
    if (!req.q && !req.place && !this.state().cat && !compact) { this.homeBox().focus(); return; }
    // La categoría elegida se conserva solo si se cambia el lugar; una búsqueda nueva busca en todo
    // (antes "pizza" después de tocar "Belleza" buscaba solo en Belleza y no encontraba nada).
    this.go({ q: req.q, place: req.place, cat });
  }

  /** Abre la ficha en esta misma ventana (el botón Atrás del navegador vuelve a los resultados). */
  protected openBusiness(id: string): void {
    this.go({ negocio: id });
    this.fichaFromApp = true;
  }

  protected closeBusiness(): void {
    if (this.fichaFromApp) { this.fichaFromApp = false; this.location.back(); }
    else this.go({ negocio: '' });
  }

  /* ---------- Resultados ---------- */
  private async render(s: SearchState): Promise<void> {
    if (!this.searching()) {
      this.title.setTitle('Merxys · Encuentra negocios cerca de ti');
      return;
    }
    const placeName = this.placeNames().get(s.place) || '';
    this.title.setTitle(`${s.q || (s.cat && this.store.category(s.cat).name) || placeName} · Merxys`);
    const request = ++this.lastRequest;
    this.loadingResults.set(true);
    this.searchError.set('');
    try {
      const [kind, code] = s.place.split(':');
      const data = await this.store.search(s.q, {
        departmentCode: kind === 'd' ? code : undefined,
        municipalityCode: kind === 'm' ? code : undefined,
        categoryId: s.cat || undefined
      });
      if (request !== this.lastRequest) return;
      this.data.set(data);
    } catch (e) {
      if (request !== this.lastRequest) return;
      this.data.set(null);
      this.searchError.set((e as Error).message);
    } finally {
      if (request === this.lastRequest) this.loadingResults.set(false);
    }
  }
}
