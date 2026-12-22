import { inject } from '@angular/core';
import { RedirectFunction, Router, Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards';
import { SearchPage } from './pages/search/search-page';
import { LoginPage } from './pages/auth/login-page';
import { RegisterPage } from './pages/auth/register-page';
import { AboutPage } from './pages/info/about-page';
import { TermsPage } from './pages/info/terms-page';

/** Direcciones de la versión anterior (login.html, index.html?negocio=…): llevan a la nueva, con sus parámetros. */
const legacy = (to: string): RedirectFunction => ({ queryParams, fragment }) =>
  inject(Router).createUrlTree([to], { queryParams, fragment: fragment ?? undefined });

/**
 * Rutas de Merxys
 *   /                         buscador: inicio, resultados (?q=&cat=&lugar=) y ficha (?negocio=<id>)
 *   /login, /registro         acceso
 *   /mi-negocio/…             panel del dueño del negocio
 *   /admin/…                  panel del administrador
 *   /nosotros, /terminos      páginas informativas
 * La ficha sigue en /?negocio=<id> para que los enlaces ya compartidos funcionen y para que la
 * vista previa de WhatsApp y Facebook (middleware.js) la reconozca.
 */
export const routes: Routes = [
  { path: '', component: SearchPage },
  { path: 'login', component: LoginPage, canActivate: [guestGuard], title: 'Iniciar sesión · Merxys' },
  { path: 'registro', component: RegisterPage, canActivate: [guestGuard], title: 'Registra tu negocio · Merxys' },
  {
    path: 'mi-negocio', canActivate: [roleGuard('owner')], title: 'Mi negocio · Merxys',
    loadChildren: () => import('./pages/owner/owner.routes').then(m => m.OWNER_ROUTES)
  },
  {
    path: 'admin', canActivate: [roleGuard('admin')], title: 'Administrador · Merxys',
    loadChildren: () => import('./pages/admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },
  { path: 'nosotros', component: AboutPage, title: 'Sobre nosotros · Merxys' },
  { path: 'terminos', component: TermsPage, title: 'Términos y condiciones · Merxys' },

  // Versión anterior (HTML sin Angular)
  { path: 'index.html', redirectTo: legacy('/') },
  { path: 'login.html', redirectTo: legacy('/login') },
  { path: 'registro.html', redirectTo: legacy('/registro') },
  { path: 'negocio.html', redirectTo: legacy('/mi-negocio') },
  { path: 'admin.html', redirectTo: legacy('/admin') },
  { path: 'nosotros.html', redirectTo: legacy('/nosotros') },
  { path: 'terminos.html', redirectTo: legacy('/terminos') },

  { path: '**', redirectTo: '' }
];
