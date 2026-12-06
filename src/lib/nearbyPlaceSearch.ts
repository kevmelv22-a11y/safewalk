import * as Location from 'expo-location';
import { validCoords } from './coords';
import { OVERPASS_URL, overpassQuery, parseOverpass, type NearbyPlace } from './safePlaces';

type LocationResult =
  | { kind: 'located'; lat: number; lng: number }
  | { kind: 'permission' | 'settings' | 'services' | 'unavailable' };

export const PLACE_TIMEOUT_MS = 25_000;

function withDeadline<T>(promise: Promise<T>, delay: number, onTimeout?: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new Error('TIMEOUT'));
    }, delay);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Only call after a permitted user's explicit search tap, never from a mount effect. */
export async function locateForPlaces(): Promise<LocationResult> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { kind: permission.canAskAgain ? 'permission' : 'settings' };
    if (!await Location.hasServicesEnabledAsync()) return { kind: 'services' };
    const position = await withDeadline(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), PLACE_TIMEOUT_MS);
    const { latitude, longitude } = position.coords;
    if (!validCoords(latitude, longitude)) return { kind: 'unavailable' };
    return { kind: 'located', lat: latitude, lng: longitude };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** No retry to a different provider and no request until an explicit, permitted location read succeeds. */
export async function fetchNearbyPlaces(lat: number, lng: number): Promise<NearbyPlace[]> {
  const body = 'data=' + encodeURIComponent(overpassQuery(lat, lng));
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
    if (typeof data !== 'object' || data === null || !('elements' in data) || !Array.isArray(data.elements)
      || ('remark' in data && typeof data.remark === 'string' && data.remark.trim())) throw new Error('OVERPASS_INCOMPLETE');
    return parseOverpass({ elements: data.elements }, { lat, lng });
  })(), PLACE_TIMEOUT_MS, () => ctrl.abort());
}
