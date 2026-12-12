import { chooseFix, problemForAccess, toRawPoint } from '../src/lib/locationFix';

describe('location fix fallback', () => {
  const now = 1_700_000_000_000;
  const fresh = { lat: 52.37, lng: 4.89, accuracyM: 8, timestamp: now };
  const last = { lat: 52.36, lng: 4.88, accuracyM: 40, timestamp: now - 60_000 };

  test('fresh GPS wins over last known', () => {
    expect(chooseFix(fresh, last, now)).toEqual({ ok: true, point: fresh, source: 'fresh', stale: false });
  });

  test('timeout falls back to last known and marks an old point stale', () => {
    expect(chooseFix(null, last, now, 30_000)).toEqual({ ok: true, point: last, source: 'last_known', stale: true });
    const recent = chooseFix(null, { ...last, timestamp: now - 10_000 }, now, 30_000);
    expect(recent.ok && recent.stale).toBe(false);
  });

  test('no point is a timeout, invalid coordinates are dropped', () => {
    expect(chooseFix(null, null, now)).toEqual({ ok: false, problem: 'timeout' });
    expect(toRawPoint({ coords: { latitude: 99, longitude: 0 }, timestamp: now })).toBeNull();
    expect(toRawPoint({ coords: { latitude: 52.1, longitude: 4.2, accuracy: 12 }, timestamp: now })?.lat).toBe(52.1);
  });

  test('permission states map to a fix problem without a GPS call', () => {
    expect(problemForAccess('services_off')).toBe('services');
    expect(problemForAccess('blocked')).toBe('blocked');
    expect(problemForAccess('restricted')).toBe('blocked');
    expect(problemForAccess('denied')).toBe('permission');
    expect(problemForAccess('undetermined')).toBe('permission');
    expect(problemForAccess('when_in_use')).toBeNull();
    expect(problemForAccess('always')).toBeNull();
  });
});
