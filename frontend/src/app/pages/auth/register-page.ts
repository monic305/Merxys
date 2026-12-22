import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import type { Department, Municipality } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Alerts, Toasts } from '../../shared/modal';
import { TermsDialog } from '../../shared/legal';
import { PassToggle } from './auth-shared';

type Person = '' | 'PERSONA_NATURAL' | 'PERSONA_JURIDICA';

/**
 * Registro en dos pasos. Persona natural: nombre completo + cédula. Persona jurídica: razón social + NIT.
 * Cada tipo de persona ve y envía solo sus campos (los deshabilitados no se validan ni se envían).
 * La validación aquí ayuda a la persona; el backend vuelve a validar todo.
 */
@Component({
  selector: 'mx-register-page',
  imports: [RouterLink, Icon, PassToggle, TermsDialog],
  host: { class: 'host-contents' },
  template: `
    <div class="auth">
      <aside class="auth-side">
        <a class="brand" routerLink="/" title="Ir al inicio"><img class="brand-logo" src="img/logo-merxys.png" alt="Merxys · Directorio virtual de comercio y servicios" width="900" height="251"></a>
        <div>
          <h2>Pon tu negocio en el <em>mapa</em> en dos minutos.</h2>
          <p>Regístrate gratis. Verificamos cada negocio para que quienes buscan confíen en lo que encuentran.</p>
          <ul class="auth-points">
            <li><svg mxIcon="check" size="18"></svg>Aparece en las búsquedas de tu municipio</li>
            <li><svg mxIcon="check" size="18"></svg>Publica productos con varias fotos y precios</li>
            <li><svg mxIcon="check" size="18"></svg>Sello de negocio verificado por Merxys</li>
          </ul>
        </div>
        <small>© 2026 Merxys · Colombia</small>
      </aside>

      <main class="auth-main">
        <div class="auth-top">
          <a class="back" routerLink="/"><svg mxIcon="arrowLeft" size="18"></svg>Volver al buscador</a>
          <a class="toplink toplink-strong" routerLink="/login">Iniciar sesión</a>
        </div>
        <div class="auth-card wide">
          <h1>Registra tu negocio</h1>
          <p class="muted">Completa los datos. Un administrador verificará que tu negocio exista.</p>

          <div class="steps" aria-hidden="true">
            <div class="step on"><i></i><span>1. Tus datos</span></div>
            <div class="step" [class.on]="step() === 2"><i></i><span>2. Tu negocio</span></div>
          </div>

          <form #form novalidate (submit)="$event.preventDefault(); submit()">
            <fieldset #step1 class="form-step stack" data-step="1" [hidden]="step() !== 1" style="border:0;padding:0;margin:0">
              <div class="person-type" role="radiogroup" aria-label="¿Cómo te registras?">
                <label class="type-card">
                  <input type="radio" name="role" value="PERSONA_NATURAL" required (change)="pickPerson('PERSONA_NATURAL')">
                  <span class="type-ico"><svg mxIcon="user" size="18"></svg></span>
                  <span class="type-text"><b>Persona natural</b>
                    <small>Soy emprendedor, comerciante o independiente y mi negocio está a mi nombre.</small></span>
                </label>
                <label class="type-card">
                  <input type="radio" name="role" value="PERSONA_JURIDICA" (change)="pickPerson('PERSONA_JURIDICA')">
                  <span class="type-ico"><svg mxIcon="store" size="18"></svg></span>
                  <span class="type-text"><b>Persona jurídica</b>
                    <small>Represento a una empresa o sociedad constituida legalmente con identidad jurídica propia.</small></span>
                </label>
              </div>

              <div class="stack" [hidden]="!person()">
                <!-- Persona natural -->
                <label class="field" [hidden]="!natural()"><span>Nombre completo</span>
                  <input class="input" name="ownerName" autocomplete="name" required maxlength="80" placeholder="Ej. María Fernanda Gómez" [disabled]="!natural()"></label>
                <label class="field" [hidden]="!natural()"><span>Número de cédula</span>
                  <input class="input" name="documentNumber" inputmode="numeric" required maxlength="12" placeholder="Sin puntos" [disabled]="!natural()"></label>
                <label class="field" [hidden]="!natural()"><span>Nombre del negocio</span>
                  <input class="input" name="businessName" required maxlength="75" placeholder="Ej. Asadero El Fogón" [disabled]="!natural()"></label>
                <!-- Persona jurídica -->
                <label class="field" [hidden]="!juridica()"><span>Razón social</span>
                  <input class="input" name="legalName" autocomplete="organization" required maxlength="120" placeholder="Ej. Inversiones El Fogón S.A.S." [disabled]="!juridica()">
                  <small>Es el nombre con el que tu empresa aparece en el buscador.</small></label>
                <label class="field" [hidden]="!juridica()"><span>NIT</span>
                  <input class="input" name="nit" required maxlength="15" placeholder="900123456-7" [disabled]="!juridica()"></label>
                <label class="field" [hidden]="!juridica()"><span>Nombre del representante</span>
                  <input class="input" name="representativeName" autocomplete="name" required maxlength="80" placeholder="Ej. Carlos Andrés Pérez" [disabled]="!juridica()"></label>
                <!-- Ambos -->
                <div class="grid-2">
                  <label class="field"><span>Correo electrónico</span>
                    <input class="input" name="email" type="email" autocomplete="email" required maxlength="120" placeholder="tucorreo@negocio.co"></label>
                  <label class="field"><span>Celular</span>
                    <input class="input" name="phone" type="tel" inputmode="numeric" required maxlength="10" placeholder="3001234567"></label>
                </div>
                <div class="note-lock"><svg mxIcon="lock" size="18"></svg><span>{{ juridica()
                  ? 'El NIT se usa para verificar tu empresa y no podrá modificarse después.'
                  : 'Tu cédula se usa para verificar tu negocio y no podrá modificarse después.' }}</span></div>
              </div>
              <p class="form-error" role="alert">{{ error1() }}</p>
              <div class="form-actions"><button type="button" class="btn btn-primary btn-lg" (click)="next()">Continuar</button></div>
            </fieldset>

            <fieldset #step2 class="form-step stack" data-step="2" [hidden]="step() !== 2" style="border:0;padding:0;margin:0">
              <label class="field"><span>Tipo de negocio</span>
                <select class="select" name="categoryId" required>
                  <option value="">Selecciona una categoría</option>
                  @for (c of store.categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
                </select></label>
              <label class="field"><span>Descripción</span>
                <textarea class="textarea" name="description" required maxlength="400" rows="3" placeholder="¿Qué vendes o qué servicios ofreces? Ej. manicure, pedicure y diseño de uñas"></textarea></label>
              <div class="grid-2">
                <label class="field"><span>Departamento</span>
                  <select class="select" name="departmentCode" required (change)="pickDepartment($any($event.target).value)">
                    <option value="">{{ deptStatus() }}</option>
                    @for (d of departments(); track d.code) { <option [value]="d.code">{{ d.name }}</option> }
                  </select></label>
                <label class="field"><span>Municipio</span>
                  <select class="select" name="municipalityCode" required [disabled]="!municipalities().length">
                    <option value="">{{ munStatus() }}</option>
                    @for (m of municipalities(); track m.code) { <option [value]="m.code">{{ m.name }}</option> }
                  </select></label>
              </div>
              <label class="field"><span>Dirección</span>
                <input class="input" name="address" required maxlength="100" placeholder="Cra. 11 # 14-32"></label>
              <label class="field"><span>Contraseña</span>
                <div class="input-wrap"><svg mxIcon="lock" size="18"></svg>
                  <input #password class="input" type="password" name="password" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="Mínimo 8 caracteres">
                  <button mxPassToggle [input]="password"></button></div>
              </label>
              <label class="terms-check">
                <input #terms type="checkbox" name="acceptTerms" required>
                <span>He leído y acepto los <button type="button" class="link-btn" (click)="openTerms($event, '')">términos y condiciones</button>
                  y la <button type="button" class="link-btn" (click)="openTerms($event, 'datos')">política de tratamiento de datos personales</button> de Merxys.</span>
              </label>
              <p class="form-error" role="alert">{{ error2() }}</p>
              <div class="form-actions">
                <button type="button" class="btn btn-soft btn-lg" (click)="show(1)">Atrás</button>
                <button class="btn btn-primary btn-lg" [disabled]="busy()">Crear mi cuenta</button>
              </div>
            </fieldset>
          </form>

          <p class="auth-foot">¿Ya tienes cuenta? <a routerLink="/login">Inicia sesión</a></p>
        </div>
      </main>
    </div>

    @if (termsOpen() !== null) {
      <mx-terms-dialog [section]="termsOpen()!" (done)="termsDone($event)" />
    }`
})
export class RegisterPage {
  protected readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly alerts = inject(Alerts);
  private readonly toasts = inject(Toasts);
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');
  private readonly step1 = viewChild.required<ElementRef<HTMLFieldSetElement>>('step1');
  private readonly step2 = viewChild.required<ElementRef<HTMLFieldSetElement>>('step2');
  private readonly terms = viewChild.required<ElementRef<HTMLInputElement>>('terms');

  protected readonly step = signal<1 | 2>(1);
  protected readonly person = signal<Person>('');
  protected readonly natural = computed(() => this.person() === 'PERSONA_NATURAL');
  protected readonly juridica = computed(() => this.person() === 'PERSONA_JURIDICA');
  protected readonly error1 = signal('');
  protected readonly error2 = signal('');
  protected readonly busy = signal(false);
  protected readonly termsOpen = signal<string | null>(null);

  protected readonly departments = signal<Department[]>([]);
  protected readonly deptStatus = signal('Cargando…');
  protected readonly municipalities = signal<Municipality[]>([]);
  protected readonly munStatus = signal('Primero elige el departamento');

  constructor() {
    // Tipos de negocio desde la API (incluye los que agregue el administrador)
    void this.store.loadCategories();
    // Departamento -> solo sus municipios (datos DIVIPOLA servidos por la API)
    this.store.departments()
      .then(deps => { this.departments.set(deps); this.deptStatus.set('Selecciona'); })
      .catch(() => { this.deptStatus.set('No se pudo cargar'); this.toasts.show('No pudimos cargar los departamentos. Recarga la página.', 'bad'); });
  }

  private field<T extends HTMLElement = HTMLInputElement>(name: string): T {
    return this.form().nativeElement.elements.namedItem(name) as unknown as T;
  }

  protected pickPerson(p: Person): void {
    this.person.set(p);
    this.error1.set('');
    // Espera a que se habiliten los campos de ese tipo de persona para enfocar el primero
    setTimeout(() => this.field(p === 'PERSONA_JURIDICA' ? 'legalName' : 'ownerName').focus());
  }

  protected async pickDepartment(code: string): Promise<void> {
    this.municipalities.set([]);
    this.munStatus.set(code ? 'Cargando…' : 'Primero elige el departamento');
    if (!code) return;
    try {
      const muns = await this.store.municipalities(code);
      this.munStatus.set('Selecciona');
      this.municipalities.set(muns);
    } catch {
      this.munStatus.set('No se pudo cargar');
    }
  }

  protected show(n: 1 | 2): void {
    this.step.set(n);
    setTimeout(() => (n === 1 ? this.step1() : this.step2()).nativeElement.querySelector<HTMLElement>('input,select,textarea')?.focus());
  }

  protected next(): void {
    if (this.validate(1)) this.show(2);
  }

  private validate(n: 1 | 2): boolean {
    const fieldset = (n === 1 ? this.step1() : this.step2()).nativeElement;
    const setError = n === 1 ? this.error1 : this.error2;
    setError.set('');
    const fail = (message: string, el: HTMLElement) => { setError.set(message); el.focus(); return false; };
    for (const el of fieldset.querySelectorAll<HTMLInputElement>('input,select,textarea')) {
      if (el.disabled) continue;
      if (!el.checkValidity() || (el.required && !el.value.trim())) {
        const label = el.closest('.field')?.querySelector('span')?.textContent || 'Este campo';
        return fail(
          el.type === 'radio' ? 'Elige si te registras como persona natural o persona jurídica.'
            : el.type === 'checkbox' ? 'Para crear tu cuenta debes aceptar los términos y condiciones.'
            : el.type === 'email' && el.value ? 'Escribe un correo válido.'
            : el.name === 'password' && el.value ? 'La contraseña debe tener mínimo 8 caracteres.'
            : `Completa: ${label}.`, el);
      }
    }
    if (n === 1) {
      const doc = this.field('documentNumber'), nit = this.field('nit'), phone = this.field('phone');
      if (!doc.disabled && !/^\d{6,12}$/.test(doc.value)) return fail('La cédula debe tener solo números (6 a 12 dígitos).', doc);
      if (!nit.disabled && !/^\d{6,12}-?\d?$/.test(nit.value.replace(/[.\s]/g, ''))) return fail('Revisa el NIT (ej. 900123456-7).', nit);
      if (!/^3\d{9}$/.test(phone.value)) return fail('Escribe un celular colombiano de 10 dígitos.', phone);
    }
    return true;
  }

  /* Términos y condiciones: se leen en una ventana de esta misma página (el formulario no se pierde).
     "He leído y acepto" marca la casilla; la API rechaza el registro si no está marcada. */
  protected openTerms(e: Event, section: string): void {
    e.preventDefault();
    this.termsOpen.set(section);
  }

  protected termsDone(accepted: boolean): void {
    this.termsOpen.set(null);
    if (accepted) { this.terms().nativeElement.checked = true; this.error2.set(''); }
  }

  protected async submit(): Promise<void> {
    if (!this.validate(1)) { this.show(1); return; }
    if (!this.validate(2)) return;
    const data: Record<string, string | boolean> = {};
    for (const [k, v] of new FormData(this.form().nativeElement)) data[k] = k === 'password' ? String(v) : String(v).trim();
    data['acceptTerms'] = this.terms().nativeElement.checked; // la casilla llega como "on": la API espera true
    this.busy.set(true);
    try {
      const res = await this.store.register(data);
      if (!res.ok) { this.error2.set(res.error); return; }
      await this.alerts.alert({
        tone: 'success', iconName: 'check',
        title: '¡Tu negocio fue registrado!',
        message: 'Un administrador verificará tus datos. Mientras tanto ya puedes entrar a tu panel y subir tus productos.',
        primary: 'Ir a mi panel'
      });
      await this.router.navigateByUrl('/mi-negocio');
    } finally {
      this.busy.set(false);
    }
  }
}
