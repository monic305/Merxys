import { normalizeText } from '../common/text.js';
import { SYNONYM_GROUPS } from './synonyms.js';

/** Palabras que no aportan a la búsqueda ("comida EN sogamoso", "busco DONDE venden..."). */
const STOP_WORDS = new Set([
  'a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'que', 'u', 'un', 'una', 'unos', 'unas', 'y',
  'busco', 'buscar', 'cerca', 'donde', 'mi', 'necesito', 'quiero', 'vende', 'venden', 'venta',
]);

/**
 * Quien escribe "unas" sin ñ casi siempre busca "uñas". Solo se interpreta así cuando
 * es lo único que escribió: en "unas empanadas", "unas" sigue siendo un artículo.
 */
const ALONE_MEANS: Record<string, string> = { una: 'uña', unas: 'uña' };

/** Letras que forman palabras (la ñ es una letra: "uña" y "una" son palabras distintas). */
const WORD = 'a-z0-9ñ';

/**
 * Raíz sencilla para plurales del español:
 * "zapatos" -> "zapato", "computadores" -> "computador", "uñas" -> "uña".
 */
export function stem(word: string): string {
  if (word.length > 4 && /[^aeiou]es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/**
 * Convierte el texto escrito en palabras de búsqueda: minúsculas, sin tildes (con ñ),
 * sin signos (solo letras y números), sin palabras vacías, en singular y sin repetidas.
 */
export function toSearchTokens(text: string): string[] {
  const words = normalizeText(text).split(new RegExp(`[^${WORD}]+`)).filter((w) => w.length >= 2);
  let tokens = words.filter((w) => !STOP_WORDS.has(w));
  if (!tokens.length) tokens = words.filter((w) => w in ALONE_MEANS).map((w) => ALONE_MEANS[w]);
  return [...new Set(tokens.map(stem))].slice(0, 8); // máximo 8 palabras por búsqueda
}

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const stems = group.map((w) => stem(normalizeText(w)));
  for (const s of stems) SYNONYMS.set(s, [...new Set([...(SYNONYMS.get(s) ?? []), ...stems])]);
}

/** La palabra buscada y sus sinónimos (en forma de raíz). */
export function expandToken(token: string): string[] {
  return SYNONYMS.get(token) ?? [token];
}

/**
 * Patrón que reconoce la palabra (o un sinónimo) como palabra COMPLETA, en singular o plural:
 * "pan" encuentra "pan" y "panes", pero no "pantallas". Quien escribe "n" también encuentra "ñ"
 * ("narino" -> "Nariño"); quien escribe "ñ" solo encuentra "ñ" ("uña" no es "una").
 * Las palabras solo tienen [a-z0-9ñ], así que el patrón no puede inyectar nada.
 */
function alternatives(token: string): string {
  return expandToken(token).map((w) => w.replace(/n/g, '[nñ]')).join('|');
}

/** Para PostgreSQL (operador ~): \m y \M marcan inicio y fin de palabra. */
export function sqlWordPattern(token: string): string {
  return `\\m(?:${alternatives(token)})(?:es|e|s)?\\M`;
}

/** El mismo patrón para JavaScript (marca qué productos explican la coincidencia). */
export function jsWordPattern(token: string): RegExp {
  return new RegExp(`(?:^|[^${WORD}])(?:${alternatives(token)})(?:es|e|s)?(?![${WORD}])`);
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

/**
 * Forma comparable de un nombre de lugar: "Bogotá, D.C." -> "bogota", "Nariño" -> "narino".
 * En los lugares la ñ se compara como n, porque mucha gente escribe "Narino".
 */
export function placeKey(name: string): string {
  return normalizeText(name).replace(/ñ/g, 'n').replace(/[^a-z0-9 ]/g, '').replace(/\s+dc$/, '').replace(/\s+/g, ' ').trim();
}
