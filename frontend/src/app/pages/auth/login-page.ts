import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '../../core/store';
import { IS_LOCAL } from '../../core/format';
import { Icon } from '../../shared/icon';
import { Alerts } from '../../shared/modal';
import { BLOCKED_ALERT, PassToggle } from './auth-shared';

/** Accesos rápidos de demostración: solo en el entorno local (datos ficticios del seed). */
const DEMOS: [string, string, string][] = [
  ['Administrador', 'admin@merxys.co', 'admin1234'],
  ['Negocio verificado', 'tecno@demo.co', 'demo1234'],
  ['Negocio en revisión', 'gamer@demo.co', 'demo1234'],
  ['Usuario bloqueado', 'bloqueado@demo.co', 'demo1234']
];

@Component({
  selector: 'mx-login-page',
  imports: [RouterLink, Icon, PassToggle],
  host: { class: 'host-contents' },
  template: `
    <div class="auth">
      <aside class="auth-side">
        <a class="brand" routerLink="/" title="Ir al inicio"><img class="brand-logo" src="img/logo-merxys.png" alt="Merxys · Directorio virtual de comercio y servicios" width="900" height="251"></a>
        <div>
          <h2>Tu negocio, a un <em>clic</em> de quienes lo buscan.</h2>
          <p>Administra tus productos, actualiza tu perfil y deja que la gente de tu municipio te encuentre.</p>
        </div>
        <small>© 2026 Merxys · Colombia</small>
      </aside>

      <main class="auth-main">
        <div class="auth-top">
          <a class="back" routerLink="/"><svg mxIcon="arrowLeft" size="18"></svg>Volver al buscador</a>
        </div>
        <div class="auth-card">
          <h1>Inicia sesión</h1>
          <p class="muted">Ingresa con el correo de tu negocio.</p>

          <form #form class="stack" novalidate (submit)="$event.preventDefault(); submit()">
            <label class="field"><span>Correo electrónico</span>
              <div class="input-wrap"><svg mxIcon="mail" size="18"></svg>
                <input #email class="input" type="email" name="email" autocomplete="email" placeholder="tucorreo@negocio.co" required></div>
            </label>
            <label class="field"><span>Contraseña</span>
              <div class="input-wrap"><svg mxIcon="lock" size="18"></svg>
                <input #password class="input" type="password" name="password" autocomplete="current-password" placeholder="••••••••" required>
                <button mxPassToggle [input]="password"></button></div>
            </label>
            <p class="form-error" role="alert">{{ error() }}</p>
            <button class="btn btn-primary btn-lg btn-block" [disabled]="busy()">Ingresar</button>
          </form>

          <p class="auth-foot">¿Aún no tienes cuenta? <a routerLink="/registro">Registra tu negocio</a></p>

          @if (isLocal) {
            <div class="demo">
              <p><svg mxIcon="alert" size="18"></svg>Cuentas de demostración (solo en el entorno local)</p>
              <div class="demo-list">
                @for (d of demos; track d[1]) {
                  <button type="button" (click)="demo(d[1], d[2])"><b>{{ d[0] }}</b><span>{{ d[1] }}</span></button>
                }
              </div>
            </div>
          }
        </div>
      </main>
    </div>`
})
export class LoginPage {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly alerts = inject(Alerts);
  private readonly emailEl = viewChild.required<ElementRef<HTMLInputElement>>('email');
  private readonly passwordEl = viewChild.required<ElementRef<HTMLInputElement>>('password');

  /** ?bloqueado=1: la cuenta fue bloqueada mientras tenía la sesión abierta. */
  readonly bloqueado = input<string>();

  protected readonly isLocal = IS_LOCAL;
  protected readonly demos = DEMOS;
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  ngOnInit(): void {
    if (this.bloqueado() !== undefined) void this.alerts.alert(BLOCKED_ALERT);
  }

  protected demo(email: string, password: string): void {
    this.emailEl().nativeElement.value = email;
    this.passwordEl().nativeElement.value = password;
    void this.submit();
  }

  protected async submit(): Promise<void> {
    const email = this.emailEl().nativeElement.value.trim();
    const pass = this.passwordEl().nativeElement;
    this.error.set('');
    if (!email || !pass.value) { this.error.set('Escribe tu correo y contraseña.'); return; }
    this.busy.set(true); // evita envíos dobles mientras responde el servidor
    try {
      const res = await this.store.login(email, pass.value);
      if (res.ok) { await this.router.navigateByUrl(res.user.role === 'admin' ? '/admin' : '/mi-negocio'); return; }
      if (res.error === 'blocked') { void this.alerts.alert(BLOCKED_ALERT); return; }
      if (res.error === 'invalid') { this.error.set('Correo o contraseña incorrectos.'); pass.select(); return; }
      this.error.set(res.message || 'Ocurrió un error inesperado.');
    } finally {
      this.busy.set(false);
    }
  }
}
