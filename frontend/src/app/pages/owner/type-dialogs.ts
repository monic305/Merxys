import { AfterViewInit, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Store } from '../../core/store';
import { ApiError } from '../../core/api';
import { capitalize, norm, plural } from '../../core/format';
import { Modal, Toasts } from '../../shared/modal';
import { OwnerData, typeUrl } from './owner-data';

/** Agregar un tipo de producto (botón "+" del menú). */
@Component({
  selector: 'mx-type-dialog',
  imports: [Modal],
  host: { class: 'host-contents' },
  template: `
    <mx-modal size="sm" heading="Agregar tipo de producto"
      subtitle="Organiza tu catálogo: por ejemplo “Bebidas”, “Postres” o “Servicio técnico”. Luego añade productos en él."
      (closed)="done.emit()">
      <form id="typeForm" class="stack" novalidate (submit)="$event.preventDefault(); save()">
        <label class="field"><span>Nombre del tipo de producto</span>
          <input #nameInput class="input" name="name" maxlength="40" required placeholder="Ej. Bebidas"></label>
        <p class="form-error" role="alert">{{ error() }}</p>
      </form>
      <footer class="modal-foot">
        <button type="button" class="btn btn-ghost" (click)="done.emit()">Cancelar</button>
        <button class="btn btn-primary" form="typeForm" [disabled]="saving()">Agregar</button>
      </footer>
    </mx-modal>`
})
export class TypeDialog implements AfterViewInit {
  private readonly store = inject(Store);
  private readonly data = inject(OwnerData);
  private readonly toasts = inject(Toasts);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  readonly done = output<void>();
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  ngAfterViewInit(): void { this.nameInput().nativeElement.focus(); }

  protected async save(): Promise<void> {
    this.error.set('');
    const input = this.nameInput().nativeElement;
    const name = capitalize(input.value.replace(/\s+/g, ' ').trim());
    if (!name) { this.error.set('Escribe un nombre.'); return input.focus(); }
    const same = this.data.types().find(([n]) => norm(n) === norm(name));
    if (same) { this.error.set(`Ya tienes el tipo “${same[0]}”.`); return input.focus(); }
    this.saving.set(true);
    try { await this.store.createProductType(name); }
    catch (e) { this.error.set((e as ApiError).message); return; }
    finally { this.saving.set(false); }
    this.done.emit();
    this.toasts.show(`Tipo de producto “${name}” creado`);
    await this.data.go(typeUrl(name));
  }
}

/** Renombrar un tipo de producto (si coincide con otro existente, se unen en uno solo). */
@Component({
  selector: 'mx-rename-type-dialog',
  imports: [Modal],
  host: { class: 'host-contents' },
  template: `
    <mx-modal size="sm" heading="Renombrar tipo de producto" [subtitle]="subtitle()" (closed)="done.emit()">
      <form id="renameForm" class="stack" novalidate (submit)="$event.preventDefault(); save()">
        <label class="field"><span>Nuevo nombre</span>
          <input #nameInput class="input" name="name" maxlength="40" required [value]="type()"></label>
        <p class="form-error" role="alert">{{ error() }}</p>
      </form>
      <footer class="modal-foot">
        <button type="button" class="btn btn-ghost" (click)="done.emit()">Cancelar</button>
        <button class="btn btn-primary" form="renameForm" [disabled]="saving()">Guardar</button>
      </footer>
    </mx-modal>`
})
export class RenameTypeDialog implements AfterViewInit {
  private readonly store = inject(Store);
  private readonly data = inject(OwnerData);
  private readonly toasts = inject(Toasts);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  readonly type = input.required<string>();
  readonly done = output<void>();
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  protected readonly subtitle = computed(() => {
    const count = this.data.types().find(([n]) => n === this.type())?.[1] ?? 0;
    return count ? `Se actualizará en ${plural(count, 'producto', 'productos')}.` : 'Aún no tiene productos.';
  });

  ngAfterViewInit(): void { this.nameInput().nativeElement.select(); }

  protected async save(): Promise<void> {
    const type = this.type();
    const name = this.nameInput().nativeElement.value.trim();
    if (!name) { this.error.set('Escribe un nombre.'); return; }
    const final = this.data.types().map(([n]) => n).find(n => n !== type && norm(n) === norm(name)) || capitalize(name);
    this.saving.set(true);
    try { await this.store.renameProductType(type, final); }
    catch (e) { this.error.set((e as ApiError).message); return; }
    finally { this.saving.set(false); }
    this.done.emit();
    this.toasts.show(`Tipo de producto renombrado a “${final}”`);
    await this.data.go(typeUrl(final));
  }
}
