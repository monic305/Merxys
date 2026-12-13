/**
 * Normaliza texto para comparar y buscar: minúsculas, sin tildes y sin espacios sobrantes.
 * "  Panadería  LA Espiga " -> "panaderia la espiga"
 *
 * Debe producir lo mismo que la función SQL merxys_norm() (migración search_indexes).
 */
export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Quita espacios dobles y de los extremos, sin cambiar mayúsculas ni tildes. */
export function cleanSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
