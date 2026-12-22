import { Component, ElementRef, booleanAttribute, computed, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import type { PlaceDepartment } from '../../core/models';
import { norm } from '../../core/format';
import { Icon } from '../../shared/icon';

/* ---------- Recomendaciones ---------- */
export const SUGGESTIONS = ['comida en Sogamoso', 'portátiles', 'veterinaria', 'ferretería en Sogamoso', 'barbería en Duitama'];
const RECENT_KEY = 'merxys.recent.v1';

/** Últimas búsquedas de este navegador (solo una comodidad: si el navegador no deja guardar, no pasa nada). */
export function recentSearches(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as string[]; } catch { return []; }
}
export function rememberSearch(q: string): void {
  if (!q) return;
  const list = [q, ...recentSearches().filter(x => norm(x) !== norm(q))].slice(0, 5);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}

export interface SearchRequest { q: string; place: string; cat?: string; keepCat?: boolean }

/**
 * Caja de búsqueda con filtro de lugar. La grande (portada) y la compacta (barra de resultados).
 * En la compacta, con el cuadro vacío aparece un menú de recomendaciones y búsquedas recientes.
 */
@Component({
  selector: 'form[mxSearchbox]',
  imports: [Icon],
  host: {
    class: 'searchbox',
    '[class.searchbox-compact]': 'compact()',
    role: 'search',
    autocomplete: 'off',
    '(submit)': 'submit($event)'
  },
  template: `
    <span class="sb-ico"><svg mxIcon="search" [size]="compact() ? 18 : 20"></svg></span>
    <input #input class="sb-input" type="search" name="q" aria-label="¿Qué estás buscando?"
      [placeholder]="compact() ? 'Buscar en Merxys' : 'Busca “comida en Sogamoso”, portátiles, veterinarias…'"
      [value]="text()" (input)="typed($any($event.target).value)"
      (focus)="focused()" (blur)="suggestOpen.set(false)" (keydown.escape)="suggestOpen.set(false)">
    <button type="button" class="sb-clear" aria-label="Borrar búsqueda" [hidden]="!text()" (click)="clear()"><svg mxIcon="x" size="18"></svg></button>
    <span class="sb-sep"></span>
    <label class="sb-place" [class.has-place]="!!placeValue()" [title]="placeTitle()"><svg mxIcon="pin" size="18"></svg>
      <select name="place" aria-label="Departamento o municipio" (change)="pickPlace($any($event.target).value)">
        <option value="" [selected]="!placeValue()">Toda Colombia</option>
        @for (d of places(); track d.code) {
          <optgroup [label]="d.name">
            <option [value]="'d:' + d.code" [selected]="placeValue() === 'd:' + d.code">Todo {{ d.name }}</option>
            @for (m of d.municipalities; track m.code) {
              <option [value]="'m:' + m.code" [selected]="placeValue() === 'm:' + m.code">{{ m.name }}</option>
            }
          </optgroup>
        }
      </select>
    </label>
    <button class="sb-go" aria-label="Buscar"><svg [mxIcon]="compact() ? 'search' : 'arrowRight'" size="18"></svg></button>
    @if (compact()) {
      <div class="sb-suggest" [hidden]="!suggestOpen()" (mousedown)="$event.preventDefault()">
        @if (recent().length) {
          <p class="sb-suggest-title">Búsquedas recientes</p>
          @for (q of recent(); track q) {
            <button type="button" class="sb-suggest-item" (click)="choose(q)"><svg mxIcon="clock" size="16"></svg><span>{{ q }}</span></button>
          }
        }
        <p class="sb-suggest-title">Te recomendamos buscar</p>
        @for (q of tips(); track q) {
          <button type="button" class="sb-suggest-item" (click)="choose(q)"><svg mxIcon="search" size="16"></svg><span>{{ q }}</span></button>
        }
      </div>
    }`
})
export class Searchbox {
  private readonly inputEl = viewChild.required<ElementRef<HTMLInputElement>>('input');

  readonly compact = input(false, { transform: booleanAttribute });
  /** Búsqueda actual (de la dirección de la página). */
  readonly q = input('');
  readonly place = input('');
  readonly places = input<PlaceDepartment[]>([]);
  readonly search = output<SearchRequest>();

  protected readonly text = linkedSignal(() => this.q());
  protected readonly placeValue = linkedSignal(() => this.place());
  protected readonly suggestOpen = signal(false);
  protected readonly recent = signal<string[]>([]);
  protected readonly tips = computed(() => SUGGESTIONS.filter(t => !this.recent().some(r => norm(r) === norm(t))));

  /** En el celular el filtro de lugar es solo un ícono: el título dice cuál está elegido. */
  protected readonly placeTitle = computed(() => {
    const v = this.placeValue();
    if (!v) return 'Ubicación: toda Colombia';
    const [kind, code] = v.split(':');
    for (const d of this.places()) {
      if (kind === 'd' && d.code === code) return 'Ubicación: Todo ' + d.name;
      const m = d.municipalities.find(x => x.code === code);
      if (kind === 'm' && m) return 'Ubicación: ' + m.name;
    }
    return 'Ubicación';
  });

  private showSuggest(): void {
    if (!this.compact()) return;
    this.recent.set(recentSearches());
    this.suggestOpen.set(true);
  }

  protected focused(): void { if (!this.text().trim()) this.showSuggest(); }

  protected typed(v: string): void {
    this.text.set(v);
    if (v.trim()) this.suggestOpen.set(false); else this.showSuggest();
  }

  // En la barra de resultados, limpiar el buscador muestra las recomendaciones.
  // (En la portada ya están visibles debajo del buscador.)
  protected clear(): void {
    this.text.set('');
    this.inputEl().nativeElement.focus();
    this.showSuggest();
  }

  protected choose(q: string): void {
    this.suggestOpen.set(false);
    this.text.set(q);
    this.search.emit({ q, place: '', cat: '' });
    this.inputEl().nativeElement.blur();
  }

  protected pickPlace(v: string): void {
    this.placeValue.set(v);
    if (!this.compact() && !this.text().trim()) return;
    this.submit();
  }

  protected submit(e?: Event): void {
    e?.preventDefault();
    this.suggestOpen.set(false);
    const q = this.text().trim();
    this.search.emit({ q, place: this.placeValue(), keepCat: this.compact() && q === this.q() });
  }

  focus(): void { this.inputEl().nativeElement.focus(); }
}
