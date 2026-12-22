import { Routes } from '@angular/router';
import { AdminShell } from './admin-shell';
import { AdminHome } from './admin-home';
import { AdminList } from './admin-list';
import { AdminProfile } from './admin-profile';

/** Panel del administrador (se descarga solo cuando se abre). */
export const ADMIN_ROUTES: Routes = [
  {
    path: '', component: AdminShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumen' },
      { path: 'resumen', component: AdminHome },
      { path: 'verificacion', component: AdminList, data: { mode: 'verificacion' } },
      { path: 'negocios', component: AdminList, data: { mode: 'todos' } },
      { path: 'bloqueados', component: AdminList, data: { mode: 'bloqueados' } },
      { path: 'categoria/:categoria', component: AdminList, data: { mode: 'categoria' } },
      { path: 'perfil', component: AdminProfile },
      { path: '**', redirectTo: 'resumen' }
    ]
  }
];
