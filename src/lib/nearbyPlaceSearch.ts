import { classifyConnection } from './connectionStatus';
import { validCoords } from './coords';
import { readDeviceFix } from './locationFix';
import { readLocationAccess, requestWhileUsing } from './locationAccess';
import {
  OVERPASS_USER_AGENT, overpassMirrors, overpassQuery, parseOverpass, readOverpassPayload, type NearbyPlace,
} from './safePlaces';

export type PlaceLocate =
  | { kind: 'located'; lat: number; lng: number; stale: boolean }
  | { kind: 'permission' | 'settings' | 'services' | 'unavailable' };

/** Eén mirror mag iets langer doen dan de query-timeout (12s), zodat een traag maar geldig antwoord nog aankomt. */
export const MIRROR_TIMEOUT_MS = 14_000;
export const PLACES_OVERALL_MS = 28_000;

export class PlacesSearchError extends Error {
  readonly code: 'OFFLINE' | 'UNREACHABLE' | 'BAD_COORDS';
  constructor(code: 'OFFLINE' | 'UNREACHABLE' | 'BAD_COORDS') {
    super(code);
    this.name = 'PlacesSearchError';
    this.code = code;
  }
}

export type FetchPlacesOptions = {
  mirrors?: readonly string[];
  timeoutMs?: number;
  overallMs?: number;
  fetchImpl?: typeof fetch;
  online?: () => Promise<boolean>;
  now?: () => number;
};

async function deviceIsOnline(): Promise<boolean> {
  try {
    const NetInfo = (await import('@react-native-community/netinfo')).default;
    const snap = await NetInfo.fetch();
    return classifyConnection({
      isConnected: snap.isConnected,
      isInternetReachable: snap.isInternetReachable,
      type: snap.type,
    }) === 'online';
  } catch {
    return true;
  }
}

async function queryMirror(fetchImpl: typeof fetch, url: string, body: string, timeoutMs: number) {
  const ctrl = new AbortController();
  const response = await withDeadline(fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json',
      'User-Agent': OVERPASS_USER_AGENT,
    },
    body,
    signal: ctrl.signal,
  }), timeoutMs, () => ctrl.abort());
  if (!response.ok) throw new Error('OVERPASS_HTTP');
  const text = await response.text();
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('OVERPASS_BODY'); }
  const read = readOverpassPayload(data);
  if (!read.ok) throw new Error('OVERPASS_BODY');
  return read;
}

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

/**
 * Probeert mirrors na elkaar tot er plekken zijn. Een gezonde lege lijst (echt niets in de buurt)
 * wordt bewaard, maar een volgende mirror mag die nog verbeteren. De zoekcoördinaat wordt niet opgeslagen.
 */
export async function fetchNearbyPlaces(lat: number, lng: number, options: FetchPlacesOptions = {}): Promise<NearbyPlace[]> {
  if (!validCoords(lat, lng)) throw new PlacesSearchError('BAD_COORDS');
  const online = options.online ?? deviceIsOnline;
  if (!(await online())) throw new PlacesSearchError('OFFLINE');
  const mirrors = options.mirrors ?? overpassMirrors(lat, lng);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? MIRROR_TIMEOUT_MS;
  const now = options.now ?? Date.now;
  const deadline = now() + (options.overallMs ?? PLACES_OVERALL_MS);
  const body = `data=${encodeURIComponent(overpassQuery(lat, lng))}`;
  let empty: NearbyPlace[] | null = null;
  for (const url of mirrors) {
    const budget = Math.min(timeoutMs, deadline - now());
    if (budget < 500) break;
    try {
      const read = await queryMirror(fetchImpl, url, body, budget);
      const places = parseOverpass({ elements: read.elements }, { lat, lng });
      if (places.length > 0) return places;
      if (read.healthy) empty = places;
    } catch { /* volgende mirror */ }
  }
  if (empty) return empty;
  if (!(await online())) throw new PlacesSearchError('OFFLINE');
  throw new PlacesSearchError('UNREACHABLE');
}
