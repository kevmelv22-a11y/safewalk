/** Duur van een staff-gift. Zelfde Premium-entitlement als de winkel; alleen de looptijd verschilt. */
export const STAFF_TIER = 'premium' as const;
export const STAFF_DURATIONS = ['7d', '1m', '3m', '1y', 'lifetime', 'custom'] as const;
export type StaffDuration = (typeof STAFF_DURATIONS)[number];

const DAY = 24 * 60 * 60 * 1000;
const MS = {
  '7d': 7 * DAY,
  '1m': 30 * DAY,
  '3m': 90 * DAY,
  '1y': 365 * DAY,
} as const;

/** Langste einddatum die staff mag zetten (vanaf nu). */
export const STAFF_MAX_MS = 10 * 365 * DAY;

export type GrantWindow = { lifetime: true; expiresAt?: undefined } | { lifetime: false; expiresAt: number };
export type WindowResult = GrantWindow | { error: 'BAD_REQUEST' | 'ALREADY_LIFETIME' };

export function staffGrantActive(
  g: { revokedAt?: number; lifetime: boolean; expiresAt?: number },
  now = Date.now(),
) {
  return g.revokedAt === undefined && (g.lifetime || (g.expiresAt !== undefined && g.expiresAt > now));
}

function timedEnd(now: number, base: number, duration: Exclude<StaffDuration, 'lifetime' | 'custom'>, cap: number): WindowResult {
  const expiresAt = base + MS[duration];
  if (expiresAt <= now || expiresAt > cap) return { error: 'BAD_REQUEST' };
  return { lifetime: false, expiresAt };
}

/** Nieuwe gift, gerekend vanaf `now`. */
export function grantWindow(now: number, duration: StaffDuration, customExpiresAt?: number): WindowResult {
  const cap = now + STAFF_MAX_MS;
  if (duration === 'lifetime') return { lifetime: true };
  if (duration === 'custom') {
    if (customExpiresAt === undefined || !Number.isFinite(customExpiresAt)) return { error: 'BAD_REQUEST' };
    if (customExpiresAt <= now || customExpiresAt > cap) return { error: 'BAD_REQUEST' };
    return { lifetime: false, expiresAt: customExpiresAt };
  }
  return timedEnd(now, now, duration, cap);
}

/**
 * Verlengen telt bij de huidige einddatum (of bij nu als die al voorbij is).
 * Een levenslang cadeau kan niet nog eens verlengd worden.
 * Een eigen datum moet ná de huidige einddatum liggen.
 */
export function extendWindow(
  now: number,
  current: { lifetime: boolean; expiresAt?: number },
  duration: StaffDuration,
  customExpiresAt?: number,
): WindowResult {
  if (current.lifetime) return { error: 'ALREADY_LIFETIME' };
  const cap = now + STAFF_MAX_MS;
  const base = Math.max(now, current.expiresAt ?? now);
  if (duration === 'lifetime') return { lifetime: true };
  if (duration === 'custom') {
    if (customExpiresAt === undefined || !Number.isFinite(customExpiresAt)) return { error: 'BAD_REQUEST' };
    if (customExpiresAt <= base || customExpiresAt > cap) return { error: 'BAD_REQUEST' };
    return { lifetime: false, expiresAt: customExpiresAt };
  }
  return timedEnd(now, base, duration, cap);
}

export function cleanNote(note: string | undefined): string | undefined {
  const trimmed = note?.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, 300);
}
