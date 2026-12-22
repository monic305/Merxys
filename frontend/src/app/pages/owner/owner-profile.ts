import { AfterViewInit, Component, ElementRef, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { ApiError } from '../../core/api';
import type { Category, Department, Municipality } from '../../core/models';
import { SUPPORT_EMAIL } from '../../core/format';
import { Icon } from '../../shared/icon';
import { Avatar, Badge, WebLink } from '../../shared/ui';
import { Toasts } from '../../shared/modal';
import { PhotoManager, readImage } from '../../shared/photos';
import { CategoryDialog } from '../../shared/category-dialog';
import { MAX_COVER_PHOTOS, OwnerData, PENDING_REPRESENTATIVE } from './owner-data';
import { StatusBanner } from './status-banner';

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Perfil del negocio: logo, fotos de portada, datos y contraseña.
 * Persona jurídica: razón social (nombre del negocio en el buscador) + representante + NIT.
 * Persona natural: nombre del negocio + nombre completo + cédula. NIT y cédula no se pueden cambiar.
 */
@Component({
  selector: 'mx-owner-profile',
  imports: [RouterLink, Icon, Avatar, Badge, WebLink, PhotoManager, CategoryDialog, StatusBanner],
  host: { class: 'host-contents' },
  template: `
    @if (data.business(); as b) {
      <mx-status-banner />
      <div class="page-head">
        <div><h1>Perfil del negocio</h1><p>Esta es la información que ven tus clientes en el buscador.</p></div>
        <div class="actions"><a class="btn btn-soft" routerLink="/" [queryParams]="{ negocio: b.id }"><svg mxIcon="eye" size="17"></svg>Ver ficha pública</a></div>
      </div>

      <div class="profile-grid">
        <section class="panel profile-card">
          <div class="profile-cover">@if (b.photos[0]) { <img [src]="b.photos[0]" alt=""> }</div>
          <span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="96"></span>
          <h2>{{ b.name }}</h2>
          <p>{{ cat().name }} · {{ b.city }}</p>
          <span [mxBadge]="b.status"></span>
          <ul class="profile-meta">
            <li><svg mxIcon="user" size="16"></svg><span>{{ b.owner }}</span></li>
            <li><svg mxIcon="mail" size="16"></svg><span>{{ b.email }}</span></li>
            <li><svg mxIcon="globe" size="16"></svg><span><mx-web-link [url]="b.website" fallback="Sin página web" /></span></li>
            <li><svg mxIcon="phone" size="16"></svg><span>{{ b.phone }}</span></li>
            <li><svg mxIcon="pin" size="16"></svg><span>{{ b.address }}</span></li>
            <li><svg mxIcon="clock" size="16"></svg><span>{{ b.hours || 'Sin horario' }}</span></li>
          </ul>
        </section>

        <div class="profile-main">
          <form class="panel" #form novalidate (submit)="$event.preventDefault(); save()" (reset)="onReset()">
            <div class="form-section">
              <h3>Logo</h3><p>Aparece en el buscador y en tu ficha. Usa una imagen cuadrada.</p>
              <div class="logo-edit">
                <span mxAvatar [name]="b.name" [src]="b.logo || b.photo" size="80"></span>
                <div class="btns">
                  <button type="button" class="btn btn-soft" (click)="logoFile.click()"><svg mxIcon="upload" size="17"></svg>{{ b.logo ? 'Cambiar logo' : 'Subir logo' }}</button>
                  @if (b.logo) { <button type="button" class="btn btn-danger-ghost" (click)="saveLogo(null, 'Logo eliminado')"><svg mxIcon="trash" size="17"></svg>Quitar</button> }
                </div>
                <input #logoFile type="file" accept="image/*" hidden (change)="pickLogo(logoFile)">
              </div>
            </div>

            <div class="form-section" id="portada">
              <h3>Fotos de portada</h3>
              <p>Fotos de tu local: la fachada, el interior, cómo llegar. Se ven arriba en tu ficha, como la portada de una red social, y la primera también aparece en los resultados del buscador. Hasta {{ maxCover }}.</p>
              <div class="cover-editor">
                <mx-photo-manager cover [(photos)]="cover" [max]="maxCover" size="1600" quality="0.8" firstLabel="Principal" label="Subir fotos de portada"
                  hint="JPG, PNG o WEBP · puedes elegir varias · toca una para ponerla de primera o arrástralas para ordenarlas" />
                <div class="cover-save">
                  <small>{{ coverState() }}</small>
                  <button type="button" class="btn btn-soft" [hidden]="!coverDirty()" (click)="cover.set(b.photos)">Deshacer</button>
                  <button type="button" class="btn btn-primary" [disabled]="!coverDirty() || coverSaving()" (click)="saveCover()"><svg mxIcon="check" size="17"></svg>Guardar portada</button>
                </div>
              </div>
            </div>

            <div class="form-section">
              <h3>Información del negocio</h3><p>Explica qué vendes y qué servicios ofreces: así te encuentran más fácil.</p>
              <div class="stack">
                <div class="grid-2">
                  <label class="field"><span>{{ juridica() ? 'Razón social' : 'Nombre del negocio' }}</span>
                    <input class="input" name="name" required [attr.maxlength]="juridica() ? 120 : 75" [attr.value]="b.name">
                    @if (juridica()) { <small>Es el nombre con el que tu empresa aparece en el buscador.</small> }</label>
                  <div class="field"><span>Tipo de negocio</span>
                    <select #categorySelect class="select" name="category" required aria-label="Tipo de negocio">
                      @for (c of store.categories(); track c.id) { <option [value]="c.id" [attr.selected]="c.id === b.category ? '' : null">{{ c.name }}</option> }
                    </select>
                    <small>¿No está el tuyo? <button type="button" class="link-btn" (click)="addingCategory.set(true)"><svg mxIcon="plus" size="14"></svg>Agregar otra categoría</button></small></div>
                </div>
                <label class="field"><span>Descripción</span>
                  <textarea class="textarea" name="description" required maxlength="400" (input)="descLength.set($any($event.target).value.length)">{{ b.description }}</textarea>
                  <small class="counter">{{ descLength() }}/400</small></label>
                <label class="field"><span>Horario de atención</span>
                  <input class="input" name="hours" maxlength="80" placeholder="Lun a sáb · 8:00 a. m. – 7:00 p. m." [attr.value]="b.hours"></label>
              </div>
            </div>

            <div class="form-section">
              <h3>{{ juridica() ? 'Empresa y contacto' : 'Propietario y contacto' }}</h3><p>Tus clientes podrán llamarte o escribirte. Con este correo también inicias sesión.</p>
              <div class="stack">
                <label class="field"><span>{{ juridica() ? 'Nombre del representante' : 'Nombre completo' }}</span>
                  <input class="input" name="owner" required maxlength="80" autocomplete="name" [attr.placeholder]="juridica() ? 'Ej. Carlos Andrés Pérez' : null" [attr.value]="ownerValue()"></label>
                <div class="grid-2">
                  <label class="field"><span>Correo electrónico</span><input class="input" type="email" name="email" required maxlength="120" [attr.value]="b.email"></label>
                  <label class="field"><span>Página web <small>· opcional</small></span>
                    <input class="input" type="text" name="website" inputmode="url" autocomplete="url" maxlength="200" placeholder="www.minegocio.com" [attr.value]="b.website"></label>
                </div>
                <small class="field-note">Si tu negocio tiene página web, tus clientes la verán junto a tu correo. Déjala vacía si no tienes.</small>
                <div class="grid-2">
                  <label class="field"><span>Celular</span><input class="input" type="tel" name="phone" inputmode="numeric" required maxlength="10" [attr.value]="b.phone"></label>
                </div>
              </div>
            </div>

            <div class="form-section">
              <h3>Ubicación</h3><p>Dónde pueden encontrarte.</p>
              <div class="stack">
                <div class="grid-2">
                  <label class="field"><span>Departamento</span>
                    <select class="select" name="departmentCode" required (change)="loadMunicipalities($any($event.target).value, '')">
                      @for (d of departments(); track d.code) { <option [value]="d.code" [attr.selected]="d.code === b.departmentCode ? '' : null">{{ d.name }}</option> }
                    </select></label>
                  <label class="field"><span>Municipio</span>
                    <select #munSelect class="select" name="municipalityCode" required [disabled]="munLoading()">
                      <option value="">Selecciona</option>
                      @for (m of municipalities(); track m.code) { <option [value]="m.code" [attr.selected]="m.code === munSelected() ? '' : null">{{ m.name }}</option> }
                    </select></label>
                </div>
                <label class="field"><span>Dirección</span><input class="input" name="address" required maxlength="100" [attr.value]="b.address"></label>
              </div>
            </div>

            <div class="form-section">
              <h3>Datos legales</h3>
              <p>Registrado como <b>{{ juridica() ? 'persona jurídica' : 'persona natural' }}</b>. Por seguridad, {{ juridica() ? 'el NIT no se puede modificar' : 'la cédula no se puede modificar' }}.
                Si hay un error, escríbenos a <a class="red" [href]="'mailto:' + supportEmail">{{ supportEmail }}</a>.</p>
              <div class="grid-2">
                <label class="field"><span>{{ juridica() ? 'NIT' : 'Cédula' }}</span>
                  <div class="input-wrap locked"><input class="input" [value]="(juridica() ? b.nit : b.cedula) || ''" readonly aria-readonly="true" title="Dato protegido"><span class="lock-ico"><svg mxIcon="lock" size="16"></svg></span></div></label>
              </div>
            </div>

            <p class="form-error form-error-pad" role="alert">{{ error() }}</p>
            <div class="form-bar">
              <button type="reset" class="btn btn-ghost">Descartar cambios</button>
              <button class="btn btn-primary" [disabled]="saving()">Guardar cambios</button>
            </div>
          </form>

          <form class="panel" #pwForm novalidate (submit)="$event.preventDefault(); changePassword()">
            <div class="form-section">
              <h3>Cambiar contraseña</h3>
              <p>Por seguridad, al cambiarla se cierra tu sesión en todos los demás dispositivos donde la tengas abierta (otro computador, un celular…). En este seguirás conectado.</p>
              <div class="stack">
                <label class="field"><span>Contraseña actual</span><input class="input" type="password" name="current" autocomplete="current-password" required maxlength="128"></label>
                <div class="grid-2">
                  <label class="field"><span>Nueva contraseña</span><input class="input" type="password" name="next" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="Mínimo 8 caracteres"></label>
                  <label class="field"><span>Repite la nueva contraseña</span><input class="input" type="password" name="confirm" autocomplete="new-password" required maxlength="128"></label>
                </div>
              </div>
            </div>
            <p class="form-error form-error-pad" role="alert">{{ pwError() }}</p>
            <div class="form-bar"><button class="btn btn-primary" [disabled]="pwSaving()"><svg mxIcon="lock" size="17"></svg>Cambiar contraseña</button></div>
          </form>
        </div>
      </div>

      @if (addingCategory()) { <mx-category-dialog (done)="categoryCreated($event)" /> }
    }`
})
export class OwnerProfile implements AfterViewInit {
  protected readonly data = inject(OwnerData);
  protected readonly store = inject(Store);
  private readonly toasts = inject(Toasts);
  private readonly route = inject(ActivatedRoute);
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');
  private readonly pwForm = viewChild.required<ElementRef<HTMLFormElement>>('pwForm');
  private readonly categorySelect = viewChild.required<ElementRef<HTMLSelectElement>>('categorySelect');
  private readonly munSelect = viewChild.required<ElementRef<HTMLSelectElement>>('munSelect');

  protected readonly maxCover = MAX_COVER_PHOTOS;
  protected readonly supportEmail = SUPPORT_EMAIL;
  protected readonly b = computed(() => this.data.business()!);
  protected readonly cat = computed(() => this.store.category(this.b().category));
  protected readonly juridica = computed(() => this.b().ownerKind === 'juridica');
  protected readonly ownerValue = computed(() => (this.b().owner === PENDING_REPRESENTATIVE ? '' : this.b().owner || ''));

  protected readonly error = signal('');
  protected readonly saving = signal(false);
  protected readonly pwError = signal('');
  protected readonly pwSaving = signal(false);
  protected readonly addingCategory = signal(false);
  protected readonly descLength = linkedSignal(() => this.b().description.length);

  /* Ubicación: departamentos y solo los municipios del departamento elegido (API) */
  protected readonly departments = signal<Department[]>([]);
  protected readonly municipalities = signal<Municipality[]>([]);
  protected readonly munSelected = signal('');
  protected readonly munLoading = signal(true);

  /* Fotos de portada: se ordenan aquí y se guardan con su propio botón (pueden pesar varios MB) */
  protected readonly cover = linkedSignal(() => this.b().photos);
  protected readonly coverSaving = signal(false);
  protected readonly coverDirty = computed(() => !sameList(this.cover(), this.b().photos));
  protected readonly coverState = computed(() => {
    if (this.coverSaving()) return 'Guardando…';
    if (this.coverDirty()) return 'Tienes cambios sin guardar';
    const n = this.b().photos.length;
    return n ? `${n} ${n === 1 ? 'foto publicada' : 'fotos publicadas'}` : 'Aún no tienes fotos de portada';
  });

  constructor() {
    const b = this.data.business()!;
    // Mientras llegan los departamentos, la lista muestra el del negocio
    this.departments.set([{ code: b.departmentCode, name: b.dept }]);
    this.store.departments().then(deps => this.departments.set(deps)).catch(() => this.toasts.show('No pudimos cargar los departamentos', 'bad'));
    void this.loadMunicipalities(b.departmentCode, b.municipalityCode);
  }

  ngAfterViewInit(): void {
    // Llegó desde "Editar portada" en la ficha: baja hasta las fotos de portada.
    if (this.route.snapshot.fragment === 'portada') setTimeout(() => document.getElementById('portada')?.scrollIntoView());
  }

  protected async loadMunicipalities(code: string, selected: string): Promise<void> {
    this.munLoading.set(true);
    try {
      const muns = await this.store.municipalities(code);
      this.munSelected.set(selected);
      this.municipalities.set(muns);
      setTimeout(() => { this.munSelect().nativeElement.value = selected; });
      this.munLoading.set(false);
    } catch {
      this.toasts.show('No pudimos cargar los municipios', 'bad');
    }
  }

  protected onReset(): void {
    const b = this.b();
    this.error.set('');
    setTimeout(() => {
      this.descLength.set(b.description.length);
      void this.loadMunicipalities(b.departmentCode, b.municipalityCode);
    });
  }

  /* Tipo de negocio que no está en la lista: el dueño lo crea y queda elegido (se guarda con "Guardar cambios") */
  protected categoryCreated(created: Category | null): void {
    this.addingCategory.set(false);
    if (!created) return;
    setTimeout(() => {
      const select = this.categorySelect().nativeElement;
      select.value = created.id;
      select.focus();
    });
    this.toasts.show(`Categoría “${created.name}” creada. Toca “Guardar cambios” para usarla en tu negocio.`);
  }

  /* Logo: se guarda al instante */
  protected async pickLogo(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    let logo: string;
    try { logo = await readImage(file, 400, 0.85); } catch { this.toasts.show('Ese archivo no es una imagen válida', 'bad'); return; }
    await this.saveLogo(logo, 'Logo actualizado');
  }

  protected async saveLogo(logoUrl: string | null, okMessage: string): Promise<void> {
    try {
      await this.store.updateMyBusiness({ logoUrl });
      this.toasts.show(okMessage);
      await this.data.reload();
    } catch (e) {
      const err = e as ApiError;
      this.toasts.show(err.status === 413 ? 'El logo pesa demasiado: usa una imagen más liviana' : err.message, 'bad');
    }
  }

  protected async saveCover(): Promise<void> {
    const photos = this.cover();
    this.coverSaving.set(true);
    try {
      await this.store.updateMyBusiness({ photos });
    } catch (e) {
      const err = e as ApiError;
      this.toasts.show(err.status === 413 ? 'Las fotos pesan demasiado: quita algunas o usa imágenes más livianas' : err.message, 'bad');
      return;
    } finally {
      this.coverSaving.set(false);
    }
    this.toasts.show(photos.length ? 'Portada actualizada' : 'Se quitaron las fotos de portada');
    await this.data.reload();
  }

  /* Contraseña: el servidor exige la actual y cierra las demás sesiones */
  protected async changePassword(): Promise<void> {
    const form = this.pwForm().nativeElement;
    const f = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    const current = f('current'), next = f('next'), confirm = f('confirm');
    this.pwError.set('');
    const fail = (message: string, el: HTMLInputElement) => { this.pwError.set(message); el.focus(); };
    if (!current.value) return fail('Escribe tu contraseña actual.', current);
    if (next.value.length < 8) return fail('La nueva contraseña debe tener mínimo 8 caracteres.', next);
    if (next.value !== confirm.value) return fail('Las dos contraseñas nuevas no coinciden.', confirm);
    if (next.value === current.value) return fail('La nueva contraseña debe ser distinta de la actual.', next);
    this.pwSaving.set(true);
    try { await this.store.changePassword(current.value, next.value); }
    catch (e) { this.pwError.set((e as ApiError).message); return; }
    finally { this.pwSaving.set(false); }
    form.reset();
    this.toasts.show('Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.');
  }

  /* Guardar datos (nunca NIT ni cédula: la API también lo impide) */
  protected async save(): Promise<void> {
    const form = this.form().nativeElement;
    const el = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    const b = this.b();
    this.error.set('');
    const d: Record<string, string> = {};
    for (const k of ['name', 'category', 'description', 'hours', 'owner', 'email', 'phone', 'website', 'departmentCode', 'municipalityCode', 'address']) d[k] = el(k).value.trim();
    const fail = (message: string, k: string) => { this.error.set(message); el(k).focus(); };
    for (const k of ['name', 'description', 'owner', 'email', 'phone', 'municipalityCode', 'address']) {
      if (!d[k]) return fail(`Completa: ${el(k).closest('.field')?.querySelector('span')?.textContent}.`, k);
    }
    if (!el('email').checkValidity()) return fail('Escribe un correo válido.', 'email');
    if (!/^3\d{9}$/.test(d['phone'])) return fail('Escribe un celular colombiano de 10 dígitos.', 'phone');
    // Página web opcional: la API completa "https://" y rechaza lo que no sea una dirección web.
    if (d['website'] && !/^(https?:\/\/)?[^\s/]+\.[^\s]{2,}$/i.test(d['website'])) return fail('Escribe una página web válida (ej. www.minegocio.com) o déjala vacía.', 'website');

    this.saving.set(true);
    try {
      // Propietario y correo de acceso pertenecen a la cuenta; el resto, al negocio.
      if (d['owner'] !== b.owner || d['email'] !== b.email) await this.store.updateProfile({ name: d['owner'], email: d['email'] });
      await this.store.updateMyBusiness({
        name: d['name'], categoryId: d['category'], description: d['description'], hours: d['hours'], website: d['website'],
        phone: d['phone'], departmentCode: d['departmentCode'], municipalityCode: d['municipalityCode'], address: d['address']
      });
    } catch (e) {
      this.error.set((e as ApiError).message);
      return;
    } finally {
      this.saving.set(false);
    }
    this.toasts.show('Perfil actualizado');
    await this.data.reload();
  }
}
