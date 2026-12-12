import { validCoords } from './coords';
import { readDeviceFix } from './locationFix';
import { readLocationAccess, requestWhileUsing } from './locationAccess';
import { OVERPASS_URL, overpassQuery, parseOverpass, type NearbyPlace } from './safePlaces';

export type PlaceLocate =
  | { kind: 'located'; lat: number; lng: number; stale: boolean }
  | { kind: 'permission' | 'settings' | 'services' | 'unavailable' };

export const PLACE_TIMEOUT_MS = 25_000;

function withDeadline<T>(promise: Promise<T>, delay: number, onTimeout?: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new Error('TIMEOUT'));
    }, delay);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Only after an explicit search tap by someone allowed to use location. Asks at most for foreground. */
export async function locateForPlaces(): Promise<PlaceLocate> {
  try {
    let access = await readLocationAccess();
    if (access === 'undetermined' || access === 'denied') access = await requestWhileUsing();
    if (access === 'services_off') return { kind: 'services' };
    if (access === 'blocked' || access === 'restricted') return { kind: 'settings' };
    if (access !== 'when_in_use' && access !== 'always') return { kind: 'permission' };
    const fix = await readDeviceFix({ skipPermissionCheck: true, timeoutMs: 12_000 });
    if (!fix.ok || !validCoords(fix.point.lat, fix.point.lng)) return { kind: 'unavailable' };
    return { kind: 'located', lat: fix.point.lat, lng: fix.point.lng, stale: fix.stale };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** One Overpass request. No second provider, and no call until a location fix exists. */
export async function fetchNearbyPlaces(lat: number, lng: number): Promise<NearbyPlace[]> {
  const body = `data=${encodeURIComponent(overpassQuery(lat, lng))}`;
  const ctrl = new AbortController();
  return withDeadline((async () => {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: ctrl.signal,
    });
    if (!response.ok) throw new Error('OVERPASS');
    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null || !('elements' in data) || !Array.isArray(data.elements)) {
      throw new Error('OVERPASS_INCOMPLETE');
    }
    if ('remark' in data && typeof data.remark === 'string' && data.remark.trim()) throw new Error('OVERPASS_INCOMPLETE');
    return parseOverpass({ elements: data.elements }, { lat, lng });
  })(), PLACE_TIMEOUT_MS, () => ctrl.abort());
}
