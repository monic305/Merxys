import { normalizeText } from '../common/text.js';
import { expandToken, jsWordPattern, placeKey, splitPlace, sqlWordPattern, stem, toSearchTokens } from './search-text.js';

describe('texto del buscador', () => {
  it('normaliza mayúsculas, tildes y espacios, y conserva la ñ', () => {
    expect(normalizeText('  PANADERÍA   La  Ñapa ')).toBe('panaderia la ñapa');
    expect(normalizeText('Uñas')).toBe('uñas');
  });

  it('lleva plurales a singular', () => {
    expect(stem('zapatos')).toBe('zapato');
    expect(stem('computadores')).toBe('computador');
    expect(stem('uñas')).toBe('uña');
    expect(stem('pan')).toBe('pan');
  });

  it('quita palabras vacías, signos y repetidas', () => {
    expect(toSearchTokens('¿Dónde venden zapatos, ZAPATOS y tenis?')).toEqual(['zapato', 'teni']);
    expect(toSearchTokens("'; DROP TABLE users; --")).toEqual(['drop', 'table', 'user']); // solo letras y números
  });

  it('"uña" no es el artículo "una"; "unas" sola se entiende como uñas', () => {
    expect(toSearchTokens('uñas')).toEqual(['uña']);
    expect(toSearchTokens('unas')).toEqual(['uña']);
    expect(toSearchTokens('unas empanadas')).toEqual(['empanada']);
  });

  it('expande sinónimos', () => {
    expect(expandToken('uña')).toEqual(expect.arrayContaining(['uña', 'manicure', 'pedicure']));
    expect(expandToken('zapato')).toContain('calzado');
    expect(expandToken('guayo')).toEqual(['guayo']); // sin sinónimos
  });

  it('compara palabras completas, en singular o plural', () => {
    const pan = jsWordPattern('pan');
    expect(pan.test('pan artesanal')).toBe(true);
    expect(pan.test('panes de queso')).toBe(true);
    expect(pan.test('reparacion de pantallas')).toBe(false);
    const una = jsWordPattern('uña');
    expect(una.test('diseño de uñas')).toBe(true);
    expect(una.test('una tienda')).toBe(false);
    expect(jsWordPattern('narino').test('nariño')).toBe(true); // sin ñ también encuentra ñ
    expect(sqlWordPattern('pan')).toMatch(/^\\m\(\?:/);
  });

  it('separa la ubicación escrita', () => {
    expect(splitPlace('zapatos en Duitama')).toEqual({ what: 'zapatos', place: 'duitama' });
    expect(splitPlace('comida en Bogotá, D.C.')).toEqual({ what: 'comida', place: 'bogota' });
    expect(splitPlace('portátiles')).toEqual({ what: 'portátiles', place: null });
    expect(placeKey('Piendamó - Tunía')).toBe('piendamo tunia');
    expect(placeKey('Nariño')).toBe('narino');
  });
});
