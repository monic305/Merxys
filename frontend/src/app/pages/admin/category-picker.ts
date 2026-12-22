import { Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from '@angular/core';
import type { CategoryStat } from '../../core/models';
import { norm } from '../../core/format';
import { Icon } from '../../shared/icon';

/**
 * Lista desplegable con buscador de tipos de negocio (menú lateral). Muestra solo el elegido;
 * al abrirla se escribe para filtrar y se elige con el mouse o con las flechas y Enter.
 */
@Component({
  selector: 'div[mxCategoryPicker]',
  imports: [Icon],
  host: { class: 'cat-picker' },
  template: `
    <button #btn type="button" class="side-link cat-picker-btn" [class.active]="!!current()" aria-haspopup="listbox" [attr.aria-expanded]="open()" (click)="toggle()">
      <svg [mxIcon]="current()?.icon || 'folder'" size="18"></svg><span>{{ current()?.name || 'Elegir tipo de negocio' }}</span>
      @if (current(); as c) { <small>{{ c.total }}</small> }<svg mxIcon="chevronDown" size="16" class="cat-chev"></svg>
    </button>
    <div class="cat-picker-pop" [hidden]="!open()">
      <label class="cat-picker-search"><svg mxIcon="search" size="16"></svg>
        <input #search type="search" placeholder="Buscar tipo de negocio" aria-label="Buscar tipo de negocio" autocomplete="off"
          [value]="q()" (input)="q.set($any($event.target).value); active.set(0)" (keydown)="key($event)"></label>
      <ul #list class="cat-picker-list" role="listbox" aria-label="Tipos de negocio" (mousedown)="$event.preventDefault()">
        @for (c of items(); track c.id; let i = $index) {
          <li role="option" [attr.aria-selected]="c.id === selected()" [class.hover]="i === active()" (click)="pick(c.id)">
            <svg [mxIcon]="c.icon" size="17"></svg><span>{{ c.name }}</span>
            <small>{{ c.total }}@if (c.pendientes) { · <b>{{ c.pendientes }} nuevo{{ c.pendientes === 1 ? '' : 's' }}</b> }</small></li>
        } @empty {
          <li class="cat-picker-none">Sin coincidencias</li>
        }
      </ul>
    </div>`
})
export class CategoryPicker {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly btn = viewChild.required<ElementRef<HTMLButtonElement>>('btn');
  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private readonly list = viewChild.required<ElementRef<HTMLUListElement>>('list');

  readonly categories = input.required<CategoryStat[]>();
  readonly selected = input('');
  readonly picked = output<string>();

  protected readonly open = signal(false);
  protected readonly q = signal('');
  protected readonly active = signal(0);
  protected readonly current = computed(() => this.categories().find(c => c.id === this.selected()));
  protected readonly items = computed(() => {
    const q = norm(this.q());
    return this.categories().filter(c => !q || norm(c.name).includes(q));
  });

  protected toggle(): void {
    if (this.open()) { this.open.set(false); return; }
    this.q.set('');
    this.active.set(Math.max(0, this.categories().findIndex(c => c.id === this.selected())));
    this.open.set(true);
    setTimeout(() => this.search().nativeElement.focus());
  }

  protected pick(id: string): void {
    this.open.set(false);
    this.picked.emit(id);
  }

  protected key(e: KeyboardEvent): void {
    const items = this.items();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.active.update(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(items.length, 1));
      setTimeout(() => this.list().nativeElement.querySelector('li.hover')?.scrollIntoView({ block: 'nearest' }));
    }
    if (e.key === 'Enter' && items[this.active()]) { e.preventDefault(); this.pick(items[this.active()].id); }
    if (e.key === 'Escape') { this.open.set(false); this.btn().nativeElement.focus(); }
  }

  @HostListener('document:click', ['$event'])
  protected outside(e: Event): void {
    if (this.open() && !(this.host.nativeElement as HTMLElement).contains(e.target as Node)) this.open.set(false);
  }
}
