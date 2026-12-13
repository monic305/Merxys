import { normalizeText } from '../common/text.js';

/** Palabras que no aportan a la búsqueda ("comida EN sogamoso", "busco DONDE venden..."). */
const STOP_WORDS = new Set([
  'a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'que', 'u', 'un', 'una', 'unos', 'unas', 'y',
  'busco', 'buscar', 'cerca', 'donde', 'mi', 'necesito', 'quiero', 'vende', 'venden', 'venta',
]);

/**
 * Raíz sencilla para plurales del español, suficiente para búsquedas parciales:
 * "zapatos" -> "zapato", "computadores" -> "computador", "tortas" -> "torta".
 */
export function stem(word: string): string {
  if (word.length > 4 && /[^aeiou]es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/**
 * Convierte el texto escrito en palabras de búsqueda: minúsculas, sin tildes,
 * sin signos (solo [a-z0-9], así son seguras dentro de un LIKE), sin palabras vacías,
 * en singular y sin repetidas.
 */
export function toSearchTokens(text: string): string[] {
  const words = normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .map(stem);
  return [...new Set(words)].slice(0, 8); // máximo 8 palabras por búsqueda
}

/**
 * Separa una ubicación escrita en la búsqueda: "zapatos en Duitama" -> { what: "zapatos", place: "duitama" }.
 * Solo reconoce la forma "<qué> en <dónde>"; si el lugar no existe, el servicio lo trata como texto.
 */
export function splitPlace(text: string): { what: string; place: string | null } {
  const match = /^(.*)\s+en\s+(.+)$/i.exec(text.trim());
  if (!match) return { what: text, place: null };
  return { what: match[1], place: placeKey(match[2]) };
}

/** Forma comparable de un nombre de lugar: "Bogotá, D.C." -> "bogota". */
export function placeKey(name: string): string {
  return normalizeText(name).replace(/[^a-z0-9 ]/g, '').replace(/\s+dc$/, '').replace(/\s+/g, ' ').trim();
}
