import { Routes } from '@angular/router';
import { OwnerShell } from './owner-shell';
import { OwnerHome } from './owner-home';
import { OwnerProducts } from './owner-products';
import { OwnerProfile } from './owner-profile';

/** Panel del dueño del negocio (se descarga solo cuando se abre). */
export const OWNER_ROUTES: Routes = [
  {
    path: '', component: OwnerShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumen' },
      { path: 'resumen', component: OwnerHome },
      { path: 'productos', component: OwnerProducts },
      { path: 'productos/:tipo', component: OwnerProducts },
      { path: 'perfil', component: OwnerProfile },
      { path: '**', redirectTo: 'resumen' }
    ]
  }
];
