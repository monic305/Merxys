/**
 * Normaliza texto para comparar y buscar: minúsculas, sin tildes y sin espacios sobrantes.
 * La ñ se CONSERVA: es una letra distinta ("uña" no es "una").
 * "  Panadería  LA Ñapa " -> "panaderia la ñapa"
 *
 * Debe producir lo mismo que la función SQL merxys_norm() (migración tipo_persona_busqueda).
 */
export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/ñ/g, 'ñ') // "n" + tilde combinada -> "ñ" (antes de quitar las demás tildes)
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Quita espacios dobles y de los extremos, sin cambiar mayúsculas ni tildes. */
export function cleanSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
