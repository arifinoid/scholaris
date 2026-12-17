import { routeId } from '../src/utils/routeId';

describe('routeId', () => {
  it('keeps a numeric id from in-app navigation', () => {
    expect(routeId(7)).toBe(7);
  });

  it('converts the string id a deep link delivers', () => {
    expect(routeId('7')).toBe(7);
  });

  it('returns undefined for a missing id, which means "create"', () => {
    expect(routeId(undefined)).toBeUndefined();
    expect(routeId(null)).toBeUndefined();
    expect(routeId('')).toBeUndefined();
  });

  it('returns undefined for a value that is not an id', () => {
    expect(routeId('abc')).toBeUndefined();
    expect(routeId(Number.NaN)).toBeUndefined();
  });
});
