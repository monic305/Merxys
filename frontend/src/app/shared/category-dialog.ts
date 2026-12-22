import { AfterViewInit, Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/store';
import { ApiError } from '../core/api';
import type { Category } from '../core/models';
import { norm } from '../core/format';
import { Modal } from './modal';

/**
 * Nueva categoría (tipo de negocio). La usan el administrador y el dueño del negocio.
 * Avisa `done` con la categoría creada o con null si se cancela.
 */
@Component({
  selector: 'mx-category-dialog',
  imports: [Modal, FormsModule],
  host: { class: 'host-contents' },
  template: `
    <mx-modal size="sm" heading="Agregar categoría"
      subtitle="Si tu tipo de negocio no está en la lista, agrégalo. Quedará disponible en el registro, en los perfiles y en el buscador."
      (closed)="done.emit(null)">
      <form id="categoryForm" class="stack" novalidate (ngSubmit)="save()">
        <label class="field"><span>Nombre</span>
          <input #nameInput class="input" name="name" required maxlength="60" placeholder="Ej. Mascotas" [(ngModel)]="name"></label>
        <label class="field"><span>Otros nombres <small>· opcional</small></span>
          <input class="input" name="keywords" maxlength="300" placeholder="Ej. tienda de mascotas, accesorios" [(ngModel)]="keywords">
          <small>Palabras con las que la gente busca esta categoría. Buscar una de ellas mostrará todos sus negocios.</small></label>
        <p class="form-error" role="alert">{{ error() }}</p>
      </form>
      <footer class="modal-foot">
        <button type="button" class="btn btn-ghost" (click)="done.emit(null)">Cancelar</button>
        <button class="btn btn-primary" form="categoryForm" [disabled]="saving()">Agregar</button>
      </footer>
    </mx-modal>`
})
export class CategoryDialog implements AfterViewInit {
  private readonly store = inject(Store);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  readonly done = output<Category | null>();

  protected name = '';
  protected keywords = '';
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  ngAfterViewInit(): void { this.nameInput().nativeElement.focus(); }

  protected async save(): Promise<void> {
    this.error.set('');
    const name = this.name.replace(/\s+/g, ' ').trim();
    const keywords = this.keywords.trim();
    const focus = () => this.nameInput().nativeElement.focus();
    if (!name) { this.error.set('Escribe el nombre de la categoría.'); return focus(); }
    const same = this.store.categories().find(c => norm(c.name) === norm(name));
    if (same) { this.error.set(`Ya existe la categoría “${same.name}”: elígela en la lista.`); return focus(); }
    this.saving.set(true);
    try {
      this.done.emit(await this.store.createCategory(name, keywords));
    } catch (e) {
      this.error.set((e as ApiError).message);
    } finally {
      this.saving.set(false);
    }
  }
}
