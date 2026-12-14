import { readDeviceFix, type FixProblem } from './locationFix';

export type ConsentFix =
  | { locationConsent: true; lat: number; lng: number; accuracyM?: number; locationAt: number }
  | { locationConsent: false };

/** Payload safe to spread into Convex mutations, plus why a fix is missing. */
export async function readConsentedFix(): Promise<{
  fix: ConsentFix;
  problem: FixProblem | null;
  stale: boolean;
  source: 'fresh' | 'last_known' | null;
}> {
  const result = await readDeviceFix();
  if (!result.ok) return { fix: { locationConsent: false }, problem: result.problem, stale: false, source: null };
  return {
    fix: {
      locationConsent: true,
      lat: result.point.lat,
      lng: result.point.lng,
      ...(result.point.accuracyM !== undefined ? { accuracyM: result.point.accuracyM } : {}),
      locationAt: result.point.timestamp,
    },
    problem: null,
    stale: result.stale,
    source: result.source,
  };
}

/** Verse locatie alleen met vooraf gegeven toestemming. Trage GPS valt terug op de laatst bekende positie. */
export async function getConsentedLocation(): Promise<ConsentFix> {
  return (await readConsentedFix()).fix;
}
