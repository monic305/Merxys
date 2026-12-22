import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SUPPORT_EMAIL } from '../../core/format';
import { useBodyClass } from '../../core/guards';
import { Icon } from '../../shared/icon';
import { PublicFooter } from '../../shared/public-chrome';
import { InfoTopnav } from './info-topnav';

@Component({
  selector: 'mx-about-page',
  imports: [RouterLink, Icon, PublicFooter, InfoTopnav],
  host: { class: 'host-contents' },
  template: `
    <header mxInfoTopnav [showAbout]="false"></header>

    <main class="about">
      <!-- Portada -->
      <section class="about-hero">
        <div class="about-hero-text">
          <span class="about-kicker">Sobre nosotros</span>
          <h1>Lo que buscas está <em>más cerca</em> de lo que crees.</h1>
          <p>Merxys es el directorio virtual de comercio y servicios que conecta a las personas con los negocios de su municipio:
            el restaurante de la esquina, la ferretería del barrio, la peluquería del centro.</p>
          <div class="about-cta">
            <a class="btn btn-primary btn-lg" routerLink="/"><svg mxIcon="search" size="18"></svg>Buscar negocios</a>
            <a class="btn btn-soft btn-lg" routerLink="/registro"><svg mxIcon="store" size="18"></svg>Registrar mi negocio</a>
          </div>
        </div>
        <div class="about-collage" aria-hidden="true">
          <img src="img/cafe.webp" alt="" width="320" height="400">
          <img src="img/flores.webp" alt="" width="320" height="260">
          <img src="img/barro.webp" alt="" width="320" height="260">
          <img src="img/unas.webp" alt="" width="320" height="400">
        </div>
      </section>

      <!-- Misión y visión -->
      <section class="about-section about-mv">
        <article>
          <div class="about-ico"><svg mxIcon="trend" size="22"></svg></div>
          <h2>Nuestra misión</h2>
          <p>Darle visibilidad digital a los pequeños y medianos negocios de Colombia, de forma gratuita y sencilla,
            para que quienes buscan un producto o servicio los encuentren con un clic.</p>
        </article>
        <article>
          <div class="about-ico"><svg mxIcon="globe" size="22"></svg></div>
          <h2>Nuestra visión</h2>
          <p>Ser el directorio de confianza de cada municipio del país: el lugar donde se consulta primero antes de
            salir a comprar, con información verificada y siempre al día.</p>
        </article>
      </section>

      <!-- Cómo funciona -->
      <section class="about-section">
        <h2 class="about-title">Así funciona</h2>
        <p class="about-sub">Tres pasos entre lo que necesitas y quien lo ofrece.</p>
        <ol class="about-steps">
          <li><span class="about-num">1</span><b>Busca</b><p>Escribe lo que necesitas, como “pizza en Duitama” o “veterinaria”, o explora por categoría y municipio.</p></li>
          <li><span class="about-num">2</span><b>Compara</b><p>Mira la ficha de cada negocio: fotos del lugar, productos con precio, horario y dirección.</p></li>
          <li><span class="about-num">3</span><b>Contacta</b><p>Llama, escribe por WhatsApp o visita el negocio. El trato es directo, sin intermediarios ni comisiones.</p></li>
        </ol>
      </section>

      <!-- Valores -->
      <section class="about-section">
        <h2 class="about-title">En qué creemos</h2>
        <div class="about-values">
          <article><div class="about-ico"><svg mxIcon="shield" size="22"></svg></div><h3>Confianza</h3>
            <p>Un administrador verifica cada negocio antes de publicarlo. Si aparece en Merxys, existe.</p></article>
          <article><div class="about-ico"><svg mxIcon="pin" size="22"></svg></div><h3>Lo local primero</h3>
            <p>Organizamos todo por departamento y municipio (DIVIPOLA del DANE) para que encuentres lo que tienes cerca.</p></article>
          <article><div class="about-ico"><svg mxIcon="store" size="22"></svg></div><h3>Para todos</h3>
            <p>Personas naturales y empresas publican gratis. No hace falta saber de tecnología para tener presencia en Internet.</p></article>
          <article><div class="about-ico"><svg mxIcon="lock" size="22"></svg></div><h3>Tus datos, protegidos</h3>
            <p>Contraseñas cifradas, conexión segura y cédula o NIT privados, según la Ley 1581 de 2012.</p></article>
        </div>
      </section>

      <!-- Para negocios -->
      <section class="about-band">
        <div>
          <h2>¿Tienes un negocio?</h2>
          <p>Regístrate en dos minutos, sube las fotos de tu local y tu catálogo, y empieza a aparecer en las búsquedas de tu municipio.
            En tu panel verás cuántas personas visitan tu ficha.</p>
        </div>
        <a class="btn btn-lg about-band-btn" routerLink="/registro">Registrar mi negocio gratis</a>
      </section>

      <section class="about-section about-contact">
        <h2 class="about-title">Hablemos</h2>
        <p class="about-sub">¿Tienes preguntas, sugerencias o encontraste un dato que no está bien? Escríbenos.</p>
        <a class="btn btn-soft btn-lg" [href]="'mailto:' + email"><svg mxIcon="mail" size="18"></svg>{{ email }}</a>
      </section>
    </main>

    <footer mxPublicFooter></footer>`
})
export class AboutPage {
  protected readonly email = SUPPORT_EMAIL;
  constructor() { useBodyClass('public', 'page'); }
}
