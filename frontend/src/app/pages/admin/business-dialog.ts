import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { Store } from '../../core/store';
import { ApiError } from '../../core/api';
import type { Business, Product } from '../../core/models';
import { SUPPORT_EMAIL, esc } from '../../core/format';
import { Icon } from '../../shared/icon';
import { NgTemplateOutlet } from '@angular/common';
import { Avatar, Badge, CopPipe, FechaPipe, HacePipe, WebLink, WebPipe } from '../../shared/ui';
import { Alerts, Modal, Toasts, ToastTone } from '../../shared/modal';
import { AdminData } from './admin-data';

/** Ficha del negocio para el administrador + verificación (✓ existe / ✗ no existe). */
@Component({
  selector: 'mx-admin-business-dialog',
  imports: [NgTemplateOutlet, Icon, Avatar, Badge, CopPipe, FechaPipe, HacePipe, WebLink, WebPipe, Modal],
  host: { class: 'host-contents' },
  template: `
    @if (business(); as b) {
      @if (!editingLegal()) {
        <mx-modal size="lg" heading="Ficha del negocio" [subtitle]="'Registrado ' + (b.createdAt | hace) + ' · ' + (b.createdAt | fecha)" (closed)="done.emit()">
          <div class="detail-head">
            <span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="64"></span>
            <div>
              <h2>{{ b.name }}</h2>
              <p><span class="cell-cat"><svg [mxIcon]="cat().icon" size="16"></svg>{{ cat().name }}</span><span class="dot"></span>{{ b.city }}, {{ b.dept }} <span [mxBadge]="b.status"></span></p>
            </div>
          </div>

          <ng-template #legal>
            <div><dt><svg mxIcon="idcard" size="14"></svg>{{ legalLabel() }}</dt>
              <dd class="dd-edit">@if (legalValue()) { {{ legalValue() }} } @else { <span class="muted">No indicado</span> }
                <button type="button" class="act" [title]="'Corregir ' + legalLabel().toLowerCase()" [attr.aria-label]="'Corregir ' + legalLabel().toLowerCase()" (click)="editingLegal.set(true)"><svg mxIcon="edit" size="16"></svg></button></dd></div>
          </ng-template>
          <ng-template #web>
            <div><dt><svg mxIcon="globe" size="14"></svg>Página web</dt><dd>@if (b.website | web) { <mx-web-link [url]="b.website" /> } @else { <span class="muted">No indicada</span> }</dd></div>
          </ng-template>
          <ng-template #item let-label="label" let-value="value" let-ic="ic" let-full="full">
            <div [class.full]="full"><dt>@if (ic) { <svg [mxIcon]="ic" size="14"></svg> }{{ label }}</dt><dd>@if (value) { {{ value }} } @else { <span class="muted">No indicado</span> }</dd></div>
          </ng-template>

          @if (juridica()) {
            <h3 class="section-title">Persona jurídica</h3>
            <dl class="dl">
              <ng-container *ngTemplateOutlet="item; context: { label: 'Razón social', value: b.name, ic: 'store' }"></ng-container>
              <ng-container *ngTemplateOutlet="legal"></ng-container>
              <ng-container *ngTemplateOutlet="item; context: { label: 'Nombre del representante', value: b.owner, ic: 'user' }"></ng-container>
              <ng-container *ngTemplateOutlet="item; context: { label: 'Celular', value: b.phone, ic: 'phone' }"></ng-container>
              <ng-container *ngTemplateOutlet="item; context: { label: 'Correo', value: b.email, ic: 'mail' }"></ng-container>
              <ng-container *ngTemplateOutlet="web"></ng-container>
            </dl>
          } @else {
            <h3 class="section-title">Persona natural</h3>
            <dl class="dl">
              <ng-container *ngTemplateOutlet="item; context: { label: 'Nombre completo', value: b.owner, ic: 'user' }"></ng-container>
              <ng-container *ngTemplateOutlet="legal"></ng-container>
              <ng-container *ngTemplateOutlet="item; context: { label: 'Correo', value: b.email, ic: 'mail' }"></ng-container>
              <ng-container *ngTemplateOutlet="web"></ng-container>
              <ng-container *ngTemplateOutlet="item; context: { label: 'Celular', value: b.phone, ic: 'phone' }"></ng-container>
            </dl>
          }

          <h3 class="section-title">Negocio</h3>
          <dl class="dl">
            @if (!juridica()) { <ng-container *ngTemplateOutlet="item; context: { label: 'Nombre del negocio', value: b.name, ic: 'store' }"></ng-container> }
            <ng-container *ngTemplateOutlet="item; context: { label: 'Tipo de negocio', value: cat().name, ic: cat().icon }"></ng-container>
            <ng-container *ngTemplateOutlet="item; context: { label: 'Dirección', value: b.address + ' · ' + b.city + ', ' + b.dept, ic: 'pin', full: true }"></ng-container>
            <ng-container *ngTemplateOutlet="item; context: { label: 'Horario', value: b.hours, ic: 'clock', full: true }"></ng-container>
            <ng-container *ngTemplateOutlet="item; context: { label: 'Descripción', value: b.description, ic: '', full: true }"></ng-container>
          </dl>

          <h3 class="section-title">Productos publicados · {{ products().length }}</h3>
          @if (products().length) {
            <div class="mini-products">
              @for (p of products().slice(0, 10); track p.id) { <span class="pchip">{{ p.name }} <b>{{ p.price | cop }}</b></span> }
              @if (products().length > 10) { <span class="pchip more">+{{ products().length - 10 }}</span> }
            </div>
          } @else { <p class="muted small-note">Aún no ha publicado productos.</p> }

          @if (b.status === 'pendiente') {
            <div class="verify-box"><svg mxIcon="alert" size="18"></svg><div>Antes de decidir, confirma que el negocio exista: llama al celular,
              {{ juridica() ? 'consulta el NIT en el RUES' : 'confirma el nombre y la cédula del propietario' }} y revisa la dirección.
              Si marcas <b>No existe</b>, la cuenta del propietario quedará bloqueada.</div></div>
          }

          <footer class="modal-foot">
            @switch (b.status) {
              @case ('pendiente') {
                <span class="foot-note"><svg mxIcon="alert" size="16"></svg>¿El negocio existe?</span>
                <button type="button" class="btn btn-no" title="No existe: se bloquea la cuenta del propietario" (click)="reject()"><svg mxIcon="x" size="18"></svg>No existe</button>
                <button type="button" class="btn btn-ok" title="Sí existe: se publica en el buscador" (click)="act('approve', b.name + ' fue verificado y ya aparece en el buscador')"><svg mxIcon="check" size="18"></svg>Sí existe</button>
              }
              @case ('verificado') {
                <span class="foot-note"><svg mxIcon="shield" size="16"></svg>Verificado@if (b.verifiedAt) { el {{ b.verifiedAt | fecha }} }</span>
                <button type="button" class="btn btn-danger-ghost" (click)="reject()"><svg mxIcon="ban" size="18"></svg>Bloquear cuenta</button>
              }
              @case ('rechazado') {
                <span class="foot-note"><svg mxIcon="lock" size="16"></svg>Cuenta bloqueada</span>
                <button type="button" class="btn btn-soft" (click)="act('unblock', 'Cuenta desbloqueada. El negocio volvió a “Por verificar”')"><svg mxIcon="unlock" size="18"></svg>Desbloquear y revisar de nuevo</button>
              }
            }
          </footer>
        </mx-modal>
      } @else {
        <!-- Corregir NIT (persona jurídica) o cédula (persona natural) -->
        <mx-modal size="sm" [heading]="'Corregir ' + (juridica() ? 'NIT' : 'cédula')" [subtitle]="b.name + ' · ' + (juridica() ? 'persona jurídica' : 'persona natural')" (closed)="done.emit()">
          <form id="legalForm" class="stack" novalidate (submit)="$event.preventDefault(); saveLegal()">
            <label class="field"><span>{{ juridica() ? 'NIT' : 'Cédula' }}</span>
              <input #legalInput class="input" name="value" required inputmode="numeric" [attr.maxlength]="juridica() ? 15 : 12"
                [placeholder]="juridica() ? 'Ej. 900123456-7' : 'Solo números'" [value]="legalValue() || ''"></label>
            <div class="verify-box"><svg mxIcon="alert" size="18"></svg><div>Cambia este dato solo si confirmaste el correcto con un documento
              ({{ juridica() ? 'RUT o certificado del RUES' : 'cédula del propietario' }}). El dueño del negocio no puede modificarlo.</div></div>
            <p class="form-error" role="alert">{{ legalError() }}</p>
          </form>
          <footer class="modal-foot">
            <button type="button" class="btn btn-ghost" (click)="editingLegal.set(false)">Volver a la ficha</button>
            <button class="btn btn-primary" form="legalForm" [disabled]="saving()">Guardar</button>
          </footer>
        </mx-modal>
      }
    }`
})
export class AdminBusinessDialog {
  private readonly store = inject(Store);
  private readonly data = inject(AdminData);
  private readonly alerts = inject(Alerts);
  private readonly toasts = inject(Toasts);
  private readonly legalInput = viewChild<ElementRef<HTMLInputElement>>('legalInput');

  readonly id = input.required<string>();
  readonly done = output<void>();

  protected readonly business = signal<Business | null>(null);
  protected readonly products = signal<Product[]>([]);
  protected readonly editingLegal = signal(false);
  protected readonly legalError = signal('');
  protected readonly saving = signal(false);

  protected readonly cat = computed(() => this.store.category(this.business()?.category));
  protected readonly juridica = computed(() => this.business()?.ownerKind === 'juridica');
  protected readonly legalLabel = computed(() => (this.juridica() ? 'NIT' : 'Cédula'));
  protected readonly legalValue = computed(() => (this.juridica() ? this.business()?.nit : this.business()?.cedula));

  constructor() {
    effect(() => { const id = this.id(); untracked(() => void this.load(id)); });
    // Al abrir la corrección, el dato queda seleccionado para reescribirlo.
    effect(() => { const el = this.legalInput(); if (el) setTimeout(() => el.nativeElement.select()); });
  }

  private async load(id: string): Promise<void> {
    try {
      const { business, products } = await this.store.adminBusiness(id);
      this.business.set(business);
      this.products.set(products);
    } catch (e) {
      this.toasts.show((e as ApiError).message, 'bad');
      this.done.emit();
    }
  }

  /** Ejecuta la acción en el servidor; si falla, muestra el motivo y no cambia nada en pantalla. */
  protected async act(action: 'approve' | 'reject' | 'unblock', message: string, tone: ToastTone = 'ok'): Promise<void> {
    try { await this.store[action](this.id()); } catch (e) { this.toasts.show((e as ApiError).message, 'bad'); return; }
    this.done.emit();
    this.toasts.show(message, tone);
    await this.data.reload();
  }

  protected async reject(): Promise<void> {
    const b = this.business()!;
    const ok = await this.alerts.confirm({
      tone: 'danger', iconName: 'ban',
      title: '¿Bloquear esta cuenta?',
      message: `Marcarás <strong>${esc(b.name)}</strong> como un negocio que no existe. La cuenta de <strong>${esc(b.owner)}</strong> quedará bloqueada y, cuando intente ingresar, verá un aviso para comunicarse a <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.`,
      primary: 'Sí, bloquear'
    });
    if (ok) await this.act('reject', `Se bloqueó la cuenta de ${b.owner}`, 'bad');
  }

  protected async saveLegal(): Promise<void> {
    const b = this.business()!;
    const juridica = this.juridica();
    const input = this.legalInput()!.nativeElement;
    this.legalError.set('');
    const value = juridica ? input.value.replace(/[.\s]/g, '') : input.value.trim();
    if (juridica && !/^\d{6,12}-?\d?$/.test(value)) { this.legalError.set('Revisa el NIT (ej. 900123456-7).'); return input.focus(); }
    if (!juridica && !/^\d{6,12}$/.test(value)) { this.legalError.set('La cédula debe tener solo números (6 a 12 dígitos).'); return input.focus(); }
    this.saving.set(true);
    try { await this.store.updateLegalId(b.id, juridica ? { nit: value } : { documentNumber: value }); }
    catch (e) { this.legalError.set((e as ApiError).message); return; }
    finally { this.saving.set(false); }
    this.toasts.show(`${juridica ? 'NIT' : 'Cédula'} actualizado${juridica ? '' : 'a'}`);
    this.editingLegal.set(false);
    await this.load(b.id);    // vuelve a la ficha con el dato nuevo
    await this.data.reload(); // refresca las tablas (el buscador del panel también usa NIT y cédula)
  }
}
