import { esc, formatCOP, initials, isRecent, norm, plural, timeAgo, webLabel, webUrl } from './format';

describe('format', () => {
  it('norm quita tildes, mayúsculas y espacios para comparar', () => {
    expect(norm('  Peluquería ÁNGEL ')).toBe('peluqueria angel');
    expect(norm(null)).toBe('');
  });

  it('esc escapa el HTML de los mensajes', () => {
    expect(esc('<b>"Tío" & \'Tía\'</b>')).toBe('&lt;b&gt;&quot;Tío&quot; &amp; &#39;Tía&#39;&lt;/b&gt;');
  });

  it('formatCOP redondea y separa miles como en Colombia', () => {
    expect(formatCOP(12500.4)).toBe('$12.500');
    expect(formatCOP('no es número')).toBe('$0');
  });

  it('initials ignora artículos y títulos', () => {
    expect(initials('Lichigo Doña Rosa')).toBe('LD');
    expect(initials('Dr. Iván Pardo')).toBe('IP');
    expect(initials('La Tienda de la esquina')).toBe('TE');
    expect(initials('')).toBe('?');
  });

  it('webUrl solo acepta direcciones http(s)', () => {
    expect(webUrl('https://minegocio.co')).toBe('https://minegocio.co');
    expect(webUrl('javascript:alert(1)')).toBe('');
    expect(webUrl(null)).toBe('');
    expect(webLabel('https://www.minegocio.com/')).toBe('www.minegocio.com');
  });

  it('timeAgo e isRecent usan la hora actual', () => {
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
    expect(timeAgo(ago(10_000))).toBe('hace un momento');
    expect(timeAgo(ago(5 * 60_000))).toBe('hace 5 min');
    expect(timeAgo(ago(3 * 3_600_000))).toBe('hace 3 h');
    expect(timeAgo(ago(30 * 3_600_000))).toBe('ayer');
    expect(timeAgo(ago(9 * 86_400_000))).toBe('hace 9 días');
    expect(isRecent(ago(86_400_000))).toBe(true);
    expect(isRecent(ago(3 * 86_400_000))).toBe(false);
  });

  it('plural elige singular o plural', () => {
    expect(plural(1, 'negocio', 'negocios')).toBe('1 negocio');
    expect(plural(4, 'negocio', 'negocios')).toBe('4 negocios');
  });
});
