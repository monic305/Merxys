import { Component, ElementRef, booleanAttribute, computed, inject, input, model, numberAttribute, signal, viewChild } from '@angular/core';
import { Icon } from './icon';
import { Toasts } from './modal';

/** Lee una imagen del equipo y la comprime a JPEG (dataURL) con el lado mayor en `max` px. */
export function readImage(file: File, max = 1000, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Formato no válido'));
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#fff'; // fondo blanco para PNG transparentes (JPEG no tiene alfa)
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Administrador de fotos (portada del negocio y productos): arrastrar o elegir varias, quitar,
 * tocar para poner de primera y arrastrar para ordenar. Uso: <mx-photo-manager [(photos)]="lista" />
 */
@Component({
  selector: 'mx-photo-manager',
  imports: [Icon],
  host: { class: 'host-contents' },
  template: `
    <div class="dropzone" #drop tabindex="0" role="button" [attr.aria-label]="label()"
      [class.cover-drop]="cover()" [class.full]="full()" [class.busy]="busy()" [class.over]="over()"
      (click)="pick()" (keydown.enter)="pickKey($event)" (keydown.space)="pickKey($event)"
      (dragover)="dragOver($event)" (dragleave)="over.set(false)" (drop)="dropFiles($event)">
      <span class="dz-ico"><svg mxIcon="upload" size="20"></svg></span>
      <b>
        @if (full()) { Llegaste al máximo de fotos }
        @else if (photos().length) { Añade más fotos <em>({{ photos().length }}/{{ max() }})</em> }
        @else { Arrastra tus fotos aquí o <em>búscalas en tu equipo</em> }
      </b>
      <small>{{ hint() }}</small>
      @if (cover()) {
        <!-- La foto principal se ve dentro de la misma zona de subir (una sola tarjeta, sin vista previa aparte). -->
        <span class="cover-now" [hidden]="!photos().length">
          @if (photos()[0]; as first) { <img [src]="first" alt="Foto de portada principal"><em>Portada principal</em> }
        </span>
      }
    </div>
    <input #file type="file" accept="image/*" multiple hidden (change)="picked()">
    <div class="thumbs" (dragover)="thumbOver($event)" (drop)="thumbDrop($event)" (dragend)="dragEnd()">
      @for (src of photos(); track $index; let i = $index) {
        <div class="thumb" draggable="true" [class.dragging]="dragFrom() === i" [class.over]="overThumb() === i"
          [title]="i ? 'Toca para ponerla de primera · arrastra para ordenar' : firstLabel()"
          (click)="makeFirst(i)" (dragstart)="dragStart($event, i)" (dragenter)="overThumb.set(i)">
          <img [src]="src" [alt]="'Foto ' + (i + 1)">
          @if (i === 0) { <span class="thumb-badge">{{ firstLabel() }}</span> }
          <button type="button" (click)="remove($event, i)" [attr.aria-label]="'Quitar foto ' + (i + 1)"><svg mxIcon="x" size="14"></svg></button>
        </div>
      }
    </div>`
})
export class PhotoManager {
  private readonly toasts = inject(Toasts);
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  private readonly dropEl = viewChild.required<ElementRef<HTMLElement>>('drop');

  readonly photos = model.required<string[]>();
  readonly max = input(8, { transform: numberAttribute });
  readonly size = input(1000, { transform: numberAttribute });
  readonly quality = input(0.8, { transform: numberAttribute });
  readonly firstLabel = input('Portada');
  readonly label = input('Subir fotos');
  readonly hint = input('');
  /** Zona de la portada del negocio: muestra la foto principal dentro. */
  readonly cover = input(false, { transform: booleanAttribute });

  protected readonly full = computed(() => this.photos().length >= this.max());
  protected readonly busy = signal(false);
  protected readonly over = signal(false);
  protected readonly dragFrom = signal<number | null>(null);
  protected readonly overThumb = signal<number | null>(null);

  focus(): void { this.dropEl().nativeElement.focus(); }

  protected pick(): void { if (!this.full()) this.fileInput().nativeElement.click(); }
  protected pickKey(e: Event): void { e.preventDefault(); this.pick(); }

  protected picked(): void {
    const input = this.fileInput().nativeElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    void this.addFiles(files);
  }

  private hasFiles(e: DragEvent): boolean { return [...(e.dataTransfer?.types ?? [])].includes('Files'); }

  protected dragOver(e: DragEvent): void {
    if (!this.hasFiles(e)) return;
    e.preventDefault();
    this.over.set(true);
  }

  protected dropFiles(e: DragEvent): void {
    if (!this.hasFiles(e)) return;
    e.preventDefault();
    this.over.set(false);
    void this.addFiles([...(e.dataTransfer?.files ?? [])]);
  }

  private async addFiles(files: File[]): Promise<void> {
    const imgs = files.filter(x => x.type.startsWith('image/'));
    const room = this.max() - this.photos().length;
    if (!imgs.length || room <= 0) return;
    if (imgs.length > room) this.toasts.show(`Solo se agregaron ${room} de ${imgs.length} fotos (máximo ${this.max()})`, 'warn');
    this.busy.set(true);
    for (const img of imgs.slice(0, room)) {
      try {
        const data = await readImage(img, this.size(), this.quality());
        this.photos.update(l => [...l, data]);
      } catch {
        this.toasts.show(`No se pudo leer “${img.name}”`, 'bad');
      }
    }
    this.busy.set(false);
  }

  protected remove(e: Event, i: number): void {
    e.stopPropagation();
    this.photos.update(l => l.filter((_, k) => k !== i));
  }

  protected makeFirst(i: number): void {
    if (i > 0) this.photos.update(l => [l[i], ...l.filter((_, k) => k !== i)]);
  }

  protected dragStart(e: DragEvent, i: number): void {
    this.dragFrom.set(i);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  protected thumbOver(e: DragEvent): void {
    if (this.dragFrom() !== null) e.preventDefault();
  }

  protected thumbDrop(e: DragEvent): void {
    const from = this.dragFrom(), to = this.overThumb();
    if (from === null || to === null) return;
    e.preventDefault();
    this.photos.update(l => {
      const next = [...l];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
    this.dragEnd();
  }

  protected dragEnd(): void {
    this.dragFrom.set(null);
    this.overThumb.set(null);
  }
}
