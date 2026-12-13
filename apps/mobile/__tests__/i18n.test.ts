import en from '../src/i18n/locales/en.json';
import id from '../src/i18n/locales/id.json';

function flatten(record: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(record).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === 'object' && !Array.isArray(value)
      ? flatten(value as Record<string, unknown>, path)
      : [path];
  });
}

describe('i18n locales', () => {
  it('keeps id and en key sets in sync', () => {
    const idKeys = flatten(id).sort();
    const enKeys = flatten(en).sort();
    expect(idKeys).toEqual(enKeys);
  });

  it('ships the id locale as the default copy source', () => {
    expect(id.app.name).toBe('Scholaris');
    expect(id.nav.directory).toBeTruthy();
  });
});
