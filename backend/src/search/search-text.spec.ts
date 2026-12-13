import { normalizeText } from '../common/text.js';
import { placeKey, splitPlace, stem, toSearchTokens } from './search-text.js';

describe('texto del buscador', () => {
  it('normaliza mayúsculas, tildes y espacios', () => {
    expect(normalizeText('  PANADERÍA   La  Ñapa ')).toBe('panaderia la napa');
  });

  it('lleva plurales a singular', () => {
    expect(stem('zapatos')).toBe('zapato');
    expect(stem('computadores')).toBe('computador');
    expect(stem('tortas')).toBe('torta');
    expect(stem('pan')).toBe('pan');
  });

  it('quita palabras vacías, signos y repetidas', () => {
    expect(toSearchTokens('¿Dónde venden zapatos, ZAPATOS y tenis?')).toEqual(['zapato', 'teni']);
    expect(toSearchTokens("'; DROP TABLE users; --")).toEqual(['drop', 'table', 'user']); // solo [a-z0-9]
  });

  it('separa la ubicación escrita', () => {
    expect(splitPlace('zapatos en Duitama')).toEqual({ what: 'zapatos', place: 'duitama' });
    expect(splitPlace('comida en Bogotá, D.C.')).toEqual({ what: 'comida', place: 'bogota' });
    expect(splitPlace('portátiles')).toEqual({ what: 'portátiles', place: null });
    expect(placeKey('Piendamó - Tunía')).toBe('piendamo tunia');
  });
});
