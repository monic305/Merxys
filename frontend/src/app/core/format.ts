/* ============================================================
   Merxys · Formatos y utilidades de texto
   ============================================================ */
import type { BusinessStatus } from './models';

export const SUPPORT_EMAIL = 'soporte@merxys.com';

/** En el computador se muestran las cuentas de demostración del login. */
export const IS_LOCAL = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname ?? '');

/** Minúsculas, sin tildes ni espacios extremos: para comparar y filtrar. */
export const norm = (t: unknown): string =>
  String(t ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Escapa texto que se inserta dentro de un mensaje con HTML (alertas y confirmaciones). */
export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const formatCOP = (n: unknown): string => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');

export const initials = (name: string | null | undefined): string =>
  String(name || '?').trim().split(/\s+/)
    .filter(w => !/^(el|la|los|las|de|del|y|&|dr\.?|dra\.?)$/i.test(w) && /[a-záéíóúñ0-9]/i.test(w))
    .slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

/** Página web del negocio: solo direcciones http(s) (la API ya lo valida); '' si no hay. */
export const webUrl = (url: string | null | undefined): string => (/^https?:\/\/[^\s]+$/i.test(url || '') ? url! : '');

/** "https://www.minegocio.com/" -> "www.minegocio.com" (texto visible del enlace). */
export const webLabel = (url: string | null | undefined): string => String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'hace un momento';
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `hace ${Math.floor(m)} min`;
  if (h < 24) return `hace ${Math.floor(h)} h`;
  if (d < 2) return 'ayer';
  if (d < 30) return `hace ${Math.floor(d)} días`;
  return formatDate(iso);
}

export const isRecent = (iso: string): boolean => Date.now() - new Date(iso).getTime() < 2 * 864e5;

export const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export const capitalize = (s: string): string => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

export const STATUS: Record<BusinessStatus, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'badge-wait' },
  verificado: { label: 'Verificado', cls: 'badge-ok' },
  rechazado: { label: 'Bloqueado', cls: 'badge-bad' }
};
