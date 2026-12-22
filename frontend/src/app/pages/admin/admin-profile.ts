import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Store } from '../../core/store';
import { Session } from '../../core/session';
import { ApiError } from '../../core/api';
import { Icon } from '../../shared/icon';
import { Avatar } from '../../shared/ui';
import { Toasts } from '../../shared/modal';
import { readImage } from '../../shared/photos';
import { AdminData } from './admin-data';

/** Perfil del administrador: foto, nombre, correo y contraseña. */
@Component({
  selector: 'mx-admin-profile',
  imports: [Icon, Avatar],
  host: { class: 'host-contents' },
  template: `
    @if (user(); as u) {
      <div class="page-head"><div><h1>Mi perfil</h1><p>Datos de tu cuenta de administrador.</p></div></div>
      <div class="profile-grid">
        <section class="panel profile-card">
          <span mxAvatar [name]="u.name" [src]="u.avatar" size="88"></span>
          <h2>{{ u.name }}</h2>
          <p>{{ u.email }}</p>
          <span class="badge badge-bad"><i></i>Administrador</span>
          @if (data.stats(); as s) {
            <ul class="profile-meta">
              <li><svg mxIcon="shield" size="16"></svg><span>{{ s.verificados }} negocios verificados</span></li>
              <li><svg mxIcon="inbox" size="16"></svg><span>{{ s.pendientes }} por verificar</span></li>
              <li><svg mxIcon="ban" size="16"></svg><span>{{ s.bloqueados }} cuentas bloqueadas</span></li>
            </ul>
          }
        </section>

        <form class="panel" #form novalidate (submit)="$event.preventDefault(); save()">
          <div class="form-section">
            <h3>Foto de perfil</h3><p>Se muestra en tu panel. Usa una imagen cuadrada.</p>
            <div class="logo-edit">
              <span mxAvatar [name]="u.name" [src]="u.avatar" size="80"></span>
              <div class="btns">
                <button type="button" class="btn btn-soft" (click)="avatarFile.click()"><svg mxIcon="upload" size="17"></svg>{{ u.avatar ? 'Cambiar foto' : 'Subir foto' }}</button>
                @if (u.avatar) { <button type="button" class="btn btn-danger-ghost" (click)="saveAvatar(null, 'Foto de perfil eliminada')"><svg mxIcon="trash" size="17"></svg>Quitar</button> }
              </div>
              <input #avatarFile type="file" accept="image/*" hidden (change)="pickAvatar(avatarFile)">
            </div>
          </div>
          <div class="form-section">
            <h3>Datos personales</h3><p>Con este correo inicias sesión.</p>
            <div class="grid-2">
              <label class="field"><span>Nombre</span><input class="input" name="name" required maxlength="80" [value]="u.name"></label>
              <label class="field"><span>Correo</span><input class="input" type="email" name="email" required maxlength="120" [value]="u.email"></label>
            </div>
          </div>
          <div class="form-section">
            <h3>Cambiar contraseña</h3><p>Déjalo vacío si no quieres cambiarla. Al cambiarla se cierra tu sesión en los demás dispositivos.</p>
            <div class="grid-2">
              <label class="field"><span>Contraseña actual</span><input class="input" type="password" name="current" autocomplete="current-password"></label>
              <label class="field"><span>Nueva contraseña</span><input class="input" type="password" name="next" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Mínimo 8 caracteres"></label>
            </div>
          </div>
          <p class="form-error form-error-pad" role="alert">{{ error() }}</p>
          <div class="form-bar"><button class="btn btn-primary" [disabled]="saving()">Guardar cambios</button></div>
        </form>
      </div>
    }`
})
export class AdminProfile {
  protected readonly data = inject(AdminData);
  private readonly store = inject(Store);
  private readonly session = inject(Session);
  private readonly toasts = inject(Toasts);
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');

  protected readonly user = computed(() => this.session.user());
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  /* Foto de perfil: se guarda al instante (igual que el logo del negocio) */
  protected async pickAvatar(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    let photo: string;
    try { photo = await readImage(file, 320, 0.85); } catch { this.toasts.show('Ese archivo no es una imagen válida', 'bad'); return; }
    await this.saveAvatar(photo, 'Foto de perfil actualizada');
  }

  protected async saveAvatar(avatarUrl: string | null, okMessage: string): Promise<void> {
    try {
      await this.store.updateProfile({ avatarUrl }); // actualiza la sesión: el menú y esta página cambian solos
      this.toasts.show(okMessage);
    } catch (e) {
      const err = e as ApiError;
      this.toasts.show(err.status === 413 ? 'La foto pesa demasiado: usa una imagen más liviana' : err.message, 'bad');
    }
  }

  protected async save(): Promise<void> {
    const form = this.form().nativeElement;
    const f = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    const u = this.user()!;
    this.error.set('');
    const name = f('name').value.trim(), email = f('email').value.trim();
    const current = f('current'), next = f('next');
    const fail = (message: string, el: HTMLInputElement) => { this.error.set(message); el.focus(); };
    if (!name) return fail('Escribe tu nombre.', f('name'));
    if (!f('email').checkValidity() || !email) return fail('Escribe un correo válido.', f('email'));
    if (next.value) {
      if (!current.value) return fail('Escribe tu contraseña actual.', current);
      if (next.value.length < 8) return fail('La nueva contraseña debe tener mínimo 8 caracteres.', next);
    }
    this.saving.set(true);
    try {
      if (name !== u.name || email !== u.email) await this.store.updateProfile({ name, email });
      if (next.value) await this.store.changePassword(current.value, next.value); // el servidor verifica la actual
      this.toasts.show(next.value ? 'Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.' : 'Perfil actualizado');
      current.value = '';
      next.value = '';
      await this.data.reload();
    } catch (e) {
      this.error.set((e as ApiError).message);
    } finally {
      this.saving.set(false);
    }
  }
}
