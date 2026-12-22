import { AfterViewInit, Component, ElementRef, inject, input, output } from '@angular/core';
import { SUPPORT_EMAIL } from '../core/format';
import { Modal } from './modal';

/* ============================================================
   Merxys · Términos y condiciones y política de datos personales
   Un solo texto para la página /terminos y para la ventana del
   registro (que obliga a aceptarlos antes de crear la cuenta).
   Cambiar TERMS_VERSION cuando cambie el contenido.
   ============================================================ */

export const TERMS_VERSION = '21 de diciembre de 2026';

/** [id del ancla, título, contenido HTML fijo (no viene de usuarios)] */
export const TERMS_SECTIONS: [string, string, string][] = [
  ['objeto', '1. Qué es Merxys', `
    <p>Merxys es un directorio virtual de comercio y servicios de Colombia. Permite que cualquier persona busque negocios,
    productos y servicios por nombre, categoría y municipio, y que los dueños de negocios publiquen su información y su catálogo.</p>
    <p>Merxys no vende, no cobra, no entrega productos ni intermedia en pagos: cada compra o servicio se acuerda directamente
    entre el cliente y el negocio.</p>`],
  ['registro', '2. Registro y cuenta', `
    <ul>
      <li>Pueden registrarse personas naturales (con su cédula) y personas jurídicas (con su NIT y un representante). Cada cuenta corresponde a un solo negocio.</li>
      <li>Te comprometes a registrar datos verdaderos, completos y actualizados. La cédula o el NIT no se pueden cambiar desde tu panel; si hay un error, escríbenos.</li>
      <li>Un administrador de Merxys verifica que el negocio exista antes de publicarlo en el buscador. Mientras tanto puedes preparar tu catálogo.</li>
      <li>Eres responsable de tu contraseña y de lo que se haga con tu cuenta. Si crees que alguien más la conoce, cámbiala: al hacerlo se cierra la sesión en todos los dispositivos.</li>
    </ul>`],
  ['contenido', '3. Lo que publicas', `
    <ul>
      <li>Eres responsable de la información, los precios, las descripciones y las fotos que publiques de tu negocio y de tus productos.</li>
      <li>Solo puedes subir fotos propias o que tengas permiso de usar. No publiques fotos de personas sin su autorización.</li>
      <li>Al publicar, autorizas a Merxys a mostrar ese contenido en el buscador y en tu ficha pública, sin costo, mientras tu cuenta esté activa.</li>
      <li>No está permitido publicar productos o servicios ilegales, información falsa o engañosa, contenido ofensivo o discriminatorio, ni datos personales de terceros.</li>
    </ul>`],
  ['verificacion', '4. Verificación, bloqueo y retiro de contenido', `
    <p>Merxys puede no publicar, retirar contenido o bloquear una cuenta cuando el negocio no exista, los datos no sean verdaderos
    o se incumplan estos términos. Si tu cuenta es bloqueada, puedes pedir una revisión escribiendo a
    <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`],
  ['responsabilidad', '5. Responsabilidad', `
    <p>La información de cada negocio la publica su dueño. Merxys revisa que el negocio exista, pero no garantiza la calidad,
    el precio, la disponibilidad ni la entrega de los productos y servicios. Cualquier reclamo sobre una compra se dirige al
    negocio, de acuerdo con el Estatuto del Consumidor (Ley 1480 de 2011).</p>`],
  ['datos', '6. Tratamiento de datos personales', `
    <p>Merxys trata tus datos personales de acuerdo con la Ley 1581 de 2012 y el Decreto 1377 de 2013 (Ley de Habeas Data).
    Al aceptar estos términos autorizas su tratamiento para las finalidades descritas aquí.</p>
    <ul>
      <li><b>Qué datos:</b> nombre, correo, celular, cédula o NIT, y los datos de tu negocio (nombre, dirección, municipio, horario, página web, fotos y productos).</li>
      <li><b>Para qué:</b> crear y proteger tu cuenta, verificar que el negocio exista, mostrarlo en el buscador y contactarte sobre tu cuenta.</li>
      <li><b>Qué es público:</b> los datos del negocio, el celular y el correo de contacto. Tu cédula o NIT nunca se publican: solo los ven tú y el administrador.</li>
      <li><b>Seguridad:</b> tu contraseña se guarda cifrada (nadie, ni siquiera el administrador, puede leerla) y la conexión viaja cifrada (HTTPS).</li>
      <li><b>Tus derechos:</b> conocer, actualizar, rectificar y pedir que se eliminen tus datos, y revocar esta autorización. Escríbenos a
        <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>; respondemos en los plazos de la ley (10 días hábiles para consultas y 15 para reclamos).</li>
      <li><b>Estadísticas:</b> contamos cuántas veces se ven el buscador y cada ficha. Para no contar dos veces a la misma persona, el navegador guarda un número aleatorio que no te identifica. Estas cifras solo se muestran sumadas.</li>
    </ul>`],
  ['cookies', '7. Cookies y almacenamiento del navegador', `
    <p>Usamos una sola cookie, necesaria para mantener tu sesión iniciada. Es <i>HttpOnly</i> y <i>Secure</i>: viaja cifrada y
    ningún script de la página puede leerla. No usamos cookies de publicidad ni de rastreo de terceros. El navegador también
    guarda tus búsquedas recientes, solo en tu equipo.</p>`],
  ['cambios', '8. Cambios a estos términos', `
    <p>Podemos actualizar estos términos. Cuando el cambio sea importante te lo avisaremos en tu panel o por correo. Si sigues
    usando Merxys después del aviso, se entiende que aceptas la nueva versión.</p>`],
  ['ley', '9. Ley aplicable', `
    <p>Estos términos se rigen por las leyes de la República de Colombia.</p>`]
];

/** Texto de los términos, sección por sección (para la página y la ventana del registro). */
@Component({
  selector: 'mx-terms-text',
  host: { class: 'host-contents' },
  template: `
    @for (s of sections; track s[0]) {
      <section class="legal-section" [id]="s[0]"><h2>{{ s[1] }}</h2><div class="host-contents" [innerHTML]="s[2]"></div></section>
    }`
})
export class TermsText {
  protected readonly sections = TERMS_SECTIONS;
}

/**
 * Ventana con los términos en la misma página (el formulario de registro no se pierde).
 * Avisa `done(true)` si la persona toca "He leído y acepto" y `done(false)` si la cierra.
 */
@Component({
  selector: 'mx-terms-dialog',
  imports: [Modal, TermsText],
  host: { class: 'host-contents' },
  template: `
    <mx-modal size="lg" heading="Términos y condiciones" [subtitle]="'Y política de tratamiento de datos personales · Versión del ' + version"
      (closed)="done.emit(false)">
      <div class="legal legal-modal"><mx-terms-text /></div>
      <footer class="modal-foot">
        <button type="button" class="btn btn-ghost" (click)="done.emit(false)">Cerrar</button>
        <button type="button" class="btn btn-primary" (click)="done.emit(true)">He leído y acepto</button>
      </footer>
    </mx-modal>`
})
export class TermsDialog implements AfterViewInit {
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly version = TERMS_VERSION;
  /** Sección a mostrar al abrir (p. ej. 'datos'). */
  readonly section = input('');
  readonly done = output<boolean>();

  ngAfterViewInit(): void {
    const id = this.section();
    if (id) setTimeout(() => (this.host.nativeElement as HTMLElement).querySelector('#' + id)?.scrollIntoView({ block: 'start' }), 50);
  }
}
