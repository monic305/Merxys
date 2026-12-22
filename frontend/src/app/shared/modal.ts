import {
  AfterViewInit, Component, DOCUMENT, ElementRef, Injectable, OnDestroy, booleanAttribute, inject, input, output, signal, viewChild
} from '@angular/core';
import { Icon } from './icon';

/** Cuenta las ventanas abiertas para bloquear el desplazamiento de la página detrás. */
@Injectable({ providedIn: 'root' })
export class ModalStack {
  private readonly body = inject(DOCUMENT).body;
  private open = 0;
  push(): void { if (this.open++ === 0) this.body.classList.add('no-scroll'); }
  pop(): void { if (--this.open <= 0) { this.open = 0; this.body.classList.remove('no-scroll'); } }
}

/**
 * Ventana (diálogo nativo): se abre al aparecer en la plantilla y avisa `closed` cuando la
 * persona la cierra (botón X, tecla Esc o clic fuera). Para cerrarla desde el código, quitarla
 * de la plantilla. Pie de botones: <footer class="modal-foot">…</footer> dentro.
 */
@Component({
  selector: 'mx-modal',
  imports: [Icon],
  host: { class: 'host-contents' },
  template: `
    <dialog #dlg [class]="'modal modal-' + size()" (click)="backdrop($event)" (close)="onClose()">
      @if (!bare()) {
        <header class="modal-head">
          <div><h2>{{ heading() }}</h2>@if (subtitle()) { <p>{{ subtitle() }}</p> }</div>
          <button type="button" class="icon-btn" (click)="close()" aria-label="Cerrar"><svg mxIcon="x"></svg></button>
        </header>
        <div class="modal-body"><ng-content /></div>
        <ng-content select="footer" />
      } @else {
        <ng-content select="[bare]" />
      }
    </dialog>`
})
export class Modal implements AfterViewInit, OnDestroy {
  private readonly stack = inject(ModalStack);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private shown = false;
  private closedByUser = false;

  readonly heading = input('');
  readonly subtitle = input('');
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  /** Sin encabezado ni márgenes: el contenido va en un elemento con el atributo `bare`. */
  readonly bare = input(false, { transform: booleanAttribute });
  readonly closed = output<void>();

  ngAfterViewInit(): void {
    const d = this.dlg().nativeElement;
    d.showModal();
    this.shown = true;
    this.stack.push();
    d.scrollTop = 0;
  }

  close(): void {
    const d = this.dlg().nativeElement;
    if (d.open) d.close();
  }

  protected backdrop(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement) this.close();
  }

  protected onClose(): void {
    if (this.closedByUser) return;
    this.closedByUser = true;
    this.release();
    this.closed.emit();
  }

  ngOnDestroy(): void {
    this.closedByUser = true; // quitarla de la plantilla no es un cierre de la persona
    const d = this.dlg().nativeElement;
    if (d.open) d.close();
    this.release();
  }

  private release(): void {
    if (this.shown) { this.shown = false; this.stack.pop(); }
  }
}

/* ---------- Alerta / confirmación (una a la vez, en App) ---------- */
export interface AlertOptions {
  tone?: 'danger' | 'success' | 'info';
  iconName?: string;
  title: string;
  /** Puede llevar HTML (negritas, enlaces mailto): escapar con esc() lo que venga de usuarios. */
  message: string;
  primary?: string;
  secondary?: string;
  secondaryHref?: string;
}

interface OpenAlert extends Required<Pick<AlertOptions, 'tone' | 'iconName' | 'title' | 'message' | 'primary'>> {
  secondary?: string;
  secondaryHref?: string;
  resolve: (ok: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class Alerts {
  readonly current = signal<OpenAlert | null>(null);

  alert(o: AlertOptions): Promise<boolean> {
    this.current()?.resolve(false);
    return new Promise(resolve => this.current.set({
      tone: 'danger', iconName: 'alert', primary: 'Entendido', ...o, resolve
    }));
  }

  confirm(o: AlertOptions): Promise<boolean> {
    return this.alert({ secondary: 'Cancelar', ...o });
  }

  done(ok: boolean): void {
    const a = this.current();
    if (!a) return;
    this.current.set(null);
    a.resolve(ok);
  }
}

@Component({
  selector: 'mx-alert-host',
  imports: [Modal, Icon],
  host: { class: 'host-contents' },
  template: `
    @if (alerts.current(); as a) {
      <mx-modal size="sm" bare (closed)="alerts.done(false)">
        <div bare class="alertbox" [class]="'alert-' + a.tone">
          <div class="alert-icon"><svg [mxIcon]="a.iconName" size="28"></svg></div>
          <h2>{{ a.title }}</h2>
          <p [innerHTML]="a.message"></p>
          <div class="alert-actions">
            @if (a.secondary) {
              @if (a.secondaryHref) { <a class="btn btn-soft" [href]="a.secondaryHref">{{ a.secondary }}</a> }
              @else { <button type="button" class="btn btn-soft" (click)="alerts.done(false)">{{ a.secondary }}</button> }
            }
            <button type="button" class="btn" [class.btn-primary]="a.tone === 'danger'" [class.btn-dark]="a.tone !== 'danger'"
              (click)="alerts.done(true)" autofocus>{{ a.primary }}</button>
          </div>
        </div>
      </mx-modal>
    }`
})
export class AlertHost {
  protected readonly alerts = inject(Alerts);
}

/* ---------- Toasts ---------- */
export type ToastTone = 'ok' | 'bad' | 'warn';
interface ToastItem { id: number; message: string; tone: ToastTone; in: boolean }

@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly items = signal<ToastItem[]>([]);
  private seq = 0;

  show(message: string, tone: ToastTone = 'ok'): void {
    const id = ++this.seq;
    this.items.update(l => [...l, { id, message, tone, in: false }]);
    const set = (v: boolean) => this.items.update(l => l.map(t => (t.id === id ? { ...t, in: v } : t)));
    requestAnimationFrame(() => requestAnimationFrame(() => set(true)));
    setTimeout(() => {
      set(false);
      setTimeout(() => this.items.update(l => l.filter(t => t.id !== id)), 300);
    }, 3200);
  }
}

@Component({
  selector: 'mx-toasts',
  imports: [Icon],
  host: { class: 'host-contents' },
  template: `
    <div class="toasts" role="status">
      @for (t of toasts.items(); track t.id) {
        <div class="toast" [class]="'toast-' + t.tone" [class.in]="t.in">
          <svg [mxIcon]="t.tone === 'ok' ? 'check' : t.tone === 'bad' ? 'x' : 'alert'" size="18"></svg><span>{{ t.message }}</span>
        </div>
      }
    </div>`
})
export class ToastsHost {
  protected readonly toasts = inject(Toasts);
}
