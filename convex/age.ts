/** Geboortejaar + maand. Geen dag, geen ID. Eigen verklaring, geen identiteitscontrole. */
export const MIN_USE_AGE = 13;
export const ADULT_AGE = 16;

export type AgeStatus = 'unknown' | 'under13' | 'minor' | 'adult';

export function ageInYears(year: number, month: number, now = Date.now()): number {
  const d = new Date(now);
  let age = d.getUTCFullYear() - year;
  if (d.getUTCMonth() + 1 < month) age -= 1;
  return age;
}

/**
 * Zonder maand telt de verjaardag dit kalenderjaar nog niet mee (leeftijd = verschil in jaren min 1).
 * Daardoor wordt niemand onder 16 te vroeg als 16+ gezien. Een ingevulde maand blijft leidend.
 */
export function ageStatus(year?: number, month?: number, now = Date.now()): AgeStatus {
  if (year === undefined || !Number.isInteger(year)) return 'unknown';
  if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) return 'unknown';
  const age = month === undefined ? new Date(now).getUTCFullYear() - year - 1 : ageInYears(year, month, now);
  if (age < MIN_USE_AGE) return 'under13';
  if (age < ADULT_AGE) return 'minor';
  return 'adult';
}

/**
 * True als de nieuwe opgave een eerdere geboorte claimt (meer toegang) dan de opgeslagen.
 * Een ontbrekende maand telt als de laatst mogelijke verjaardag in dat jaar, zodat later een maand
 * toevoegen (en zo jonger→ouder worden) niet kan.
 */
export function isEarlierBirth(prevYear: number, prevMonth: number | undefined, nextYear: number, nextMonth: number | undefined): boolean {
  const prev = prevMonth ?? 13;
  const next = nextMonth ?? 13;
  if (nextYear < prevYear) return true;
  if (nextYear === prevYear && next < prev) return true;
  return false;
}
