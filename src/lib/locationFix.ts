import * as Location from 'expo-location';
import { validCoords } from './coords';
import { readLocationAccess, type LocationAccess } from './locationAccess';

export const FIX_TIMEOUT_MS = 12_000;
export const FIX_SHORT_MS = 4_000;
export const FIX_RECENT_MS = 2 * 60_000;
export const FIX_STALE_MS = 5 * 60_000;

export type RawPoint = {
  lat: number;
  lng: number;
  accuracyM?: number;
  timestamp: number;
};

export type FixProblem = 'permission' | 'blocked' | 'services' | 'timeout' | 'unavailable';

export type DeviceFix =
  | { ok: true; point: RawPoint; source: 'fresh' | 'last_known'; stale: boolean }
  | { ok: false; problem: FixProblem };

type PositionLike = {
  coords?: { latitude?: number; longitude?: number; accuracy?: number | null };
  timestamp?: number;
} | null | undefined;

export function toRawPoint(pos: PositionLike, now = Date.now()): RawPoint | null {
  const lat = pos?.coords?.latitude;
  const lng = pos?.coords?.longitude;
  if (!validCoords(lat, lng) || typeof lng !== 'number') return null;
  const accuracy = pos?.coords?.accuracy;
  const timestamp = typeof pos?.timestamp === 'number' && Number.isFinite(pos.timestamp) && pos.timestamp > 0 ? pos.timestamp : now;
  return {
    lat,
    lng,
    ...(typeof accuracy === 'number' && Number.isFinite(accuracy) ? { accuracyM: accuracy } : {}),
    timestamp,
  };
}

/** Fresh GPS wins. A missing fresh fix falls back to the last known point instead of hanging. */
export function chooseFix(fresh: RawPoint | null, last: RawPoint | null, now: number, staleAfterMs = FIX_STALE_MS): DeviceFix {
  const point = fresh ?? last;
  if (!point) return { ok: false, problem: 'timeout' };
  const source = fresh ? 'fresh' as const : 'last_known' as const;
  return { ok: true, point, source, stale: source === 'last_known' && now - point.timestamp > staleAfterMs };
}

export function problemForAccess(access: LocationAccess): FixProblem | null {
  if (access === 'when_in_use' || access === 'always') return null;
  if (access === 'services_off') return 'services';
  if (access === 'blocked' || access === 'restricted') return 'blocked';
  return 'permission';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  return Promise.race([promise.then((value) => value).catch(() => null), timeout]).finally(() => { clearTimeout(timer); });
}

export async function readDeviceFix(opts: {
  timeoutMs?: number;
  shortMs?: number;
  recentMs?: number;
  staleAfterMs?: number;
  /** Trip resume and SOS already decided not to prompt. */
  skipPermissionCheck?: boolean;
} = {}): Promise<DeviceFix> {
  if (!opts.skipPermissionCheck) {
    const problem = problemForAccess(await readLocationAccess().catch(() => 'undetermined' as const));
    if (problem) return { ok: false, problem };
  } else if (typeof Location.hasServicesEnabledAsync === 'function') {
    const on = await Location.hasServicesEnabledAsync().catch(() => true);
    if (!on) return { ok: false, problem: 'services' };
  }

  const now = Date.now();
  const lastPromise = typeof Location.getLastKnownPositionAsync === 'function'
    ? Location.getLastKnownPositionAsync().catch(() => null)
    : Promise.resolve(null);
  const last = toRawPoint(await lastPromise, now);
  const recent = !!last && now - last.timestamp <= (opts.recentMs ?? FIX_RECENT_MS);
  const timeout = recent ? (opts.shortMs ?? FIX_SHORT_MS) : (opts.timeoutMs ?? FIX_TIMEOUT_MS);
  const accuracy = Location.Accuracy?.Balanced ?? Location.Accuracy?.High;
  const fresh = toRawPoint(
    await withTimeout(Location.getCurrentPositionAsync(accuracy === undefined ? {} : { accuracy }), timeout),
    Date.now(),
  );
  const chosen = chooseFix(fresh, last, Date.now(), opts.staleAfterMs ?? FIX_STALE_MS);
  return chosen.ok ? chosen : { ok: false, problem: 'timeout' };
}
