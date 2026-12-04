import { safetyCodeShapeOk } from '../src/lib/localSafetyCode';

describe('local safety code', () => {
  it('accepts 4 to 8 letters or digits and nothing else', () => {
    expect(safetyCodeShapeOk('1234')).toBe(true);
    expect(safetyCodeShapeOk('Ab12')).toBe(true);
    expect(safetyCodeShapeOk('123')).toBe(false);
    expect(safetyCodeShapeOk('123456789')).toBe(false);
    expect(safetyCodeShapeOk('12 4')).toBe(false);
  });
});