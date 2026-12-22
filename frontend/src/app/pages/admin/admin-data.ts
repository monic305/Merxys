import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '../../core/store';
import type { AdminStats } from '../../core/models';

/**
 * Datos del panel del administrador: estadísticas (se recargan en cada cambio de sección),
 * filtros de las tablas y la ventana del negocio abierta. Lo provee AdminShell.
 */
@Injectable()
export class AdminData {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  readonly stats = signal<AdminStats | null>(null);
  /** Sube cada vez que se recargan los datos: las vistas vuelven a pedir sus listas. */
  readonly version = signal(0);
  /** Texto del buscador de la barra superior (filtra las tablas). */
  readonly q = signal('');
  /** Negocio abierto en la ventana de detalle. */
  readonly openBusiness = signal<string | null>(null);
  readonly categoryDialog = signal(false);

  async reload(): Promise<void> {
    this.stats.set(await this.store.stats());
    this.version.update(v => v + 1);
  }

  go(url: string): Promise<boolean> { return this.router.navigateByUrl(url); }
}
