export type DurationKey = '7d' | '1m' | '3m' | '1y' | 'lifetime' | 'custom';

export const DURATIONS: { id: DurationKey; label: string }[] = [
  { id: '7d', label: '7 dagen' },
  { id: '1m', label: '1 maand' },
  { id: '3m', label: '3 maanden' },
  { id: '1y', label: '1 jaar' },
  { id: 'lifetime', label: 'Onbeperkt (levenslang)' },
  { id: 'custom', label: 'Eigen einddatum' },
];

export type RoleName = 'user' | 'staff' | 'admin';

export type StaffUserRow = {
  userId: string;
  displayName: string;
  email: string | null;
  role: RoleName;
  createdAt: number;
  restricted: boolean;
  premium: boolean;
  storeActive: boolean;
  storeExpiresAt: number | null;
  referralUntil: number | null;
  staffActive: boolean;
  staffLifetime: boolean;
  staffExpiresAt: number | null;
  staffNote: string | null;
};

export type GrantRow = {
  id: string;
  userId: string;
  displayName: string;
  email: string | null;
  lifetime: boolean;
  expiresAt: number | null;
  grantedAt: number;
  grantedByName: string;
  note: string | null;
  active: boolean;
  revokedAt: number | null;
};

export type LogRow = {
  id: string;
  at: number;
  action: 'grant' | 'extend' | 'revoke';
  actorName: string;
  targetName: string;
  lifetime: boolean;
  expiresAt: number | null;
  duration: string;
  note: string | null;
  reason: 'manual' | 'replaced' | null;
};

export const fmt = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

export function durationLabel(id: string) {
  if (id === 'replaced') return 'vervangen';
  if (id === 'revoke') return 'ingetrokken';
  return DURATIONS.find((d) => d.id === id)?.label ?? id;
}

export function endLabel(lifetime: boolean, expiresAt: number | null) {
  if (lifetime) return 'Onbeperkt';
  return expiresAt ? fmt(expiresAt) : '—';
}

export function planLabel(user: StaffUserRow) {
  if (user.storeActive && user.staffActive) return 'Betaald + staff-gift';
  if (user.storeActive) return 'Betaald';
  if (user.staffActive) return 'Staff-gift';
  if (user.referralUntil) return 'Uitnodiging';
  return 'Gratis';
}

export function planClass(user: StaffUserRow) {
  if (user.storeActive) return 'paid';
  if (user.staffActive) return 'gift';
  if (user.referralUntil) return 'referral';
  return 'free';
}

export function roleLabel(role: RoleName) {
  if (role === 'admin') return 'Beheerder';
  if (role === 'staff') return 'Staff';
  return 'Gebruiker';
}

const ACTION: Record<LogRow['action'], string> = { grant: 'Weggegeven', extend: 'Verlengd', revoke: 'Ingetrokken' };

export function actionLabel(row: LogRow) {
  if (row.action === 'revoke' && row.reason === 'replaced') return 'Ingetrokken (vervangen)';
  return ACTION[row.action];
}

export function staffError(error: unknown) {
  const data = (error as { data?: unknown } | null)?.data;
  const raw = typeof data === 'string' ? data : error instanceof Error ? error.message : '';
  if (raw.includes('NOT_AUTHENTICATED')) return 'Log opnieuw in.';
  if (raw.includes('FORBIDDEN')) return 'Geen toegang. Alleen staff en beheerders kunnen dit.';
  if (raw.includes('NOT_FOUND')) return 'Die gebruiker of dat cadeau is niet gevonden.';
  if (raw.includes('ALREADY_LIFETIME')) return 'Dit cadeau is al onbeperkt. Intrekken kan wel.';
  if (raw.includes('GRANT_INACTIVE')) return 'Dit cadeau is niet meer actief.';
  if (raw.includes('RATE_LIMITED')) return 'Te veel acties in een uur. Wacht even en probeer opnieuw.';
  if (raw.includes('BAD_REQUEST')) return 'Controleer de duur. Een eigen datum moet in de toekomst liggen, hooguit 10 jaar vooruit.';
  return 'Mislukt. Probeer opnieuw.';
}
