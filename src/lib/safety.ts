import { i18n } from '../i18n';
// Pure, testbare veiligheidslogica (geen React / native imports).

export const STALE_AFTER_MS = 2 * 60_000;   // > 2 min geen update: waarschuwing
export const LOST_AFTER_MS = 10 * 60_000;   // > 10 min: "geen actuele locatie"

export type Freshness = 'fresh' | 'stale' | 'lost' | 'none';
export function locationFreshness(lastAt: string | number | Date | null | undefined, now = Date.now()): Freshness {
  if (!lastAt) return 'none';
  const age = now - new Date(lastAt).getTime();
  if (age > LOST_AFTER_MS) return 'lost';
  if (age > STALE_AFTER_MS) return 'stale';
  return 'fresh';
}

export function freshnessLabel(f: Freshness): string {
  switch (f) {
    case 'fresh': return i18n.t('ui.fresh');
    case 'stale': return i18n.t('ui.stale');
    case 'lost': return i18n.t('ui.lost');
    default: return i18n.t('ui.noneYet');
  }
}

export function accuracyLabel(m: number | null | undefined): string {
  if (m == null) return i18n.t('ui.accUnknown');
  const n = Math.round(m);
  if (m <= 20) return i18n.t('ui.accGood', { n });
  if (m <= 100) return i18n.t('ui.accMid', { n });
  return i18n.t('ui.accBad', { n });
}

export function timeAgo(at: string | number | Date | null | undefined, now = Date.now()): string {
  if (!at) return i18n.t('ui.agoNever');
  const s = Math.max(0, Math.round((now - new Date(at).getTime()) / 1000));
  if (s < 60) return i18n.t('ui.agoSec', { n: s });
  const m = Math.floor(s / 60);
  if (m < 60) return i18n.t('ui.agoMin', { n: m });
  return i18n.t('ui.agoHour', { h: Math.floor(m / 60), m: m % 60 });
}

export type CheckInPhase = 'running' | 'due' | 'grace' | 'overdue';
/** Fase van de check-in o.b.v. door de SERVER opgeslagen due_at en grace_minutes. */
export function checkInPhase(dueAt: string | number | Date, graceMinutes: number, now = Date.now()): CheckInPhase {
  const due = new Date(dueAt).getTime();
  if (now < due - 60_000) return 'running';
  if (now < due) return 'due';
  if (now < due + graceMinutes * 60_000) return 'grace';
  return 'overdue';
}

export function formatCountdown(ms: number): string {
  const neg = ms < 0; const t = Math.abs(Math.round(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const body = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  return neg ? `-${body}` : body;
}

/** Valideert invoer voor een nieuwe sessie. Geeft Nederlandse foutmelding of null. */
export function validateSessionInput(i: { destination: string; arrival: Date; viewerIds: string[] }, now = Date.now()): string | null {
  if (!i.destination.trim()) return i18n.t('ui.valDest');
  if (i.destination.length > 120) return i18n.t('ui.valLong');
  if (i.arrival.getTime() <= now + 60_000) return i18n.t('ui.valPast');
  if (i.arrival.getTime() > now + 12 * 3600_000) return i18n.t('ui.valMax');
  if (i.viewerIds.length === 0) return i18n.t('ui.valWho');
  return null;
}

/** Zoals validateSessionInput, maar zonder app-contact mag ook, mits er een meekijklink bij komt. */
export function validateStartInput(i: { destination: string; arrival: Date; viewerIds: string[]; withLink: boolean }, now = Date.now()): string | null {
  if (i.withLink && i.viewerIds.length === 0) {
    const r = validateSessionInput({ ...i, viewerIds: ['link'] }, now);
    return r;
  }
  if (!i.withLink && i.viewerIds.length === 0) return i18n.t('ui.valLink');
  return validateSessionInput(i, now);
}

/** Validatie voor langdurig delen: 1–24 uur, contact of meekijklink verplicht. */
export function validateShareInput(i: { arrival: Date; viewerIds: string[]; withLink: boolean }, now = Date.now()): string | null {
  if (i.arrival.getTime() <= now + 60_000) return i18n.t('ui.valFuture');
  if (i.arrival.getTime() > now + 24 * 3600_000) return i18n.t('ui.val24');
  if (!i.withLink && i.viewerIds.length === 0) return i18n.t('ui.valLink');
  return null;
}

/** Haalt het uitnodigingstoken uit een link (safewalk://invite/<token> of https://.../invite/<token>) of los token. */
export function parseInviteToken(input: string): string | null {
  const m = input.trim().match(/(?:invite\/|token=)?([a-f0-9]{64})\b/i);
  return m ? m[1].toLowerCase() : null;
}

export { haversineMeters, roughEtaMs } from '../../convex/geo';

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
/** ETA-label; bewust geen uitspraak over veiligheid van de route. */
export function etaLabel(etaMs: number): string {
  const min = Math.max(1, Math.round(etaMs / 60_000));
  return min < 60 ? i18n.t('ui.etaWalk', { n: min }) : i18n.t('ui.etaWalkH', { h: Math.floor(min / 60), m: min % 60 });
}
/** Kies een passende verwachte reistijd (min) uit de presets o.b.v. ruwe ETA + marge. */
export function suggestMinutes(etaMs: number, presets = [10, 20, 30, 45, 60, 90]): number {
  const need = etaMs / 60_000 * 1.2 + 3;
  return presets.find((p) => p >= need) ?? presets[presets.length - 1];
}

/** Eerlijke statuslabels: alleen 'verstuurd', 'mislukt' of 'onbekend' – nooit 'gelezen' of 'gegarandeerd'. */
const DELIVERY_KEYS: Record<string, string> = {
  queued: 'ui.delQueued', sent: 'ui.delSent', delivered: 'ui.delDelivered',
  failed: 'ui.delFailed', no_token: 'ui.delNoToken', unknown: 'ui.delUnknown',
};
export const deliveryLabel: Record<string, string> = new Proxy({} as Record<string, string>, {
  get: (_target, prop) => (typeof prop === 'string' && DELIVERY_KEYS[prop] ? i18n.t(DELIVERY_KEYS[prop]) : undefined),
});
export const deliveryIcon = (s: string) => (s === 'delivered' || s === 'sent' ? '✅' : s === 'queued' ? '⏳' : s === 'unknown' ? '❔' : '❌');
const KIND_KEYS: Record<string, string> = {
  sos: 'ui.kindMissed', missed_check_in: 'ui.kindMissed', trip_started: 'ui.notifyTrip', almost_arrived: 'ui.kindAlmost',
  check_in_required: 'ui.kindRequired', trip_ended: 'ui.kindEnded', motion_check: 'ui.kindMotion',
  low_battery: 'ui.kindBattery', not_live: 'ui.kindNotLive', home_checked_in: 'ui.kindHome',
};
export const notificationKindLabel: Record<string, string> = new Proxy({} as Record<string, string>, {
  get: (_target, prop) => {
    if (prop === 'sos') return 'SOS';
    return typeof prop === 'string' && KIND_KEYS[prop] ? i18n.t(KIND_KEYS[prop]) : undefined;
  },
});

export function mapErrorNl(msg: string | undefined): string {
  if (!msg) return i18n.t('errors.fallback');
  if (msg.includes('E2E_ENVELOPE_MISSING')) return i18n.t('ui.eE2E_ENVELOPE_MISSING');
  if (msg.includes('E2E_KEY_MISMATCH')) return i18n.t('ui.eE2E_KEY_MISMATCH');
  if (msg.includes('E2E_NO_LOCAL_KEY')) return i18n.t('ui.eE2E_NO_LOCAL_KEY');
  if (msg.includes('NO_CSPRNG')) return i18n.t('ui.eNO_CSPRNG');
  if (msg.includes('E2E_REQUIRED')) return i18n.t('ui.eE2E_REQUIRED');
  if (msg.includes('DEK_MISSING')) return i18n.t('ui.eDEK_MISSING');
  if (msg.includes('DECRYPT_FAILED')) return i18n.t('ui.eDECRYPT_FAILED');
  if (msg.includes('RECORDING_TOO_LARGE')) return i18n.t('ui.eRECORDING_TOO_LARGE');
  if (msg.includes('CONTACT_LIMIT')) return 'Gratis account: maximaal 2 vertrouwde contacten.';
  if (msg.includes('INVITATION_INVALID')) return i18n.t('ui.eINVITATION_INVALID');
  if (msg.includes('INVITATION_SELF')) return i18n.t('ui.eINVITATION_SELF');
  if (msg.includes('NO_VIEWERS')) return i18n.t('ui.valLink');
  if (msg.includes('LOCATION_CONSENT_REQUIRED')) return i18n.t('ui.eLOCATION_CONSENT_REQUIRED');
  if (msg.includes('SESSION_CLOSED')) return i18n.t('ui.eSESSION_CLOSED');
  if (msg.includes('VIEWER_NOT_TRUSTED')) return i18n.t('ui.eVIEWER_NOT_TRUSTED');
  if (msg.includes('PREMIUM_REQUIRED')) return 'Deze functie is onderdeel van Premium.';
  if (msg.includes('RESTRICTED')) return i18n.t('ui.eRESTRICTED');
  if (msg.includes('RATE_LIMITED')) return i18n.t('ui.eRATE_LIMITED');
  if (msg.includes('INVALID_ARRIVAL')) return i18n.t('ui.eINVALID_ARRIVAL');
  if (msg.includes('INVALID_SHARE')) return i18n.t('ui.val24');
  if (msg.includes('EXTENSION_NOT_ALLOWED')) return i18n.t('ui.eEXTENSION_NOT_ALLOWED');
  if (msg.includes('INVALID_EXTEND')) return i18n.t('ui.eINVALID_EXTEND');
  if (msg.includes('TOO_MANY_CHECKINS')) return i18n.t('ui.eTOO_MANY_CHECKINS');
  if (msg.includes('CHECKIN_NOT_FOUND')) return i18n.t('ui.eCHECKIN_NOT_FOUND');
  if (msg.includes('CHECKIN_CLOSED')) return i18n.t('ui.eCHECKIN_CLOSED');
  if (msg.includes('INVALID_DUE')) return i18n.t('ui.eINVALID_DUE');
  if (msg.includes('INVALID_LABEL')) return i18n.t('ui.eINVALID_LABEL');
  if (msg.includes('INVALID_LOCATION')) return i18n.t('ui.eINVALID_LOCATION');
  if (msg.includes('EMAIL_NOT_CONFIGURED')) return i18n.t('ui.eEMAIL_NOT_CONFIGURED');
  if (msg.includes('EMAIL_SEND_FAILED')) return i18n.t('ui.eEMAIL_SEND_FAILED');
  if (msg.includes('AGE_REQUIRED')) return 'Vul eerst je geboortejaar in. Zonder leeftijd blijven delen, opnames, contacten, aankopen en de assistent uit.';
  if (msg.includes('AGE_UNDER_13')) return 'SafeWalk is niet bruikbaar onder 13 jaar.';
  if (msg.includes('AGE_PARENT_REQUIRED')) return 'Van 13 tot en met 15 jaar blijven die functies dicht, tot een ouder of voogd je koppelt via kindermodus. Een vinkje of code van jou telt niet als ouder.';
  if (msg.includes('AGE_LOCKED')) return i18n.t('ui.eAGE_LOCKED');
  if (msg.includes('AGE_INVALID')) return i18n.t('ui.eAGE_INVALID');
  if (msg.includes('INVITE_SELF')) return i18n.t('ui.eINVITE_SELF');
  if (msg.includes('INVITE_INVALID')) return i18n.t('ui.eINVITE_INVALID');
  if (msg.includes('ALREADY_LINKED')) return i18n.t('ui.eALREADY_LINKED');
  if (msg.includes('CHILD_MUST_BE_MINOR')) return i18n.t('ui.eCHILD_MUST_BE_MINOR');
  if (msg.includes('CHILD_LIMIT')) return i18n.t('ui.eCHILD_LIMIT');
  if (msg.includes('CONSENT_REQUIRED')) return i18n.t('ui.eCONSENT_REQUIRED');
  if (msg.includes('PIN_NOT_SET')) return i18n.t('ui.ePIN_NOT_SET');
  if (msg.includes('PIN_INVALID')) return i18n.t('ui.ePIN_INVALID');
  if (msg.includes('PIN_SAME_AS_DURESS') || msg.includes('DURESS_SAME_AS_PIN')) return i18n.t('ui.ePIN_SAME');
  if (msg.includes('PIN_WRONG') || msg.includes('PIN_REQUIRED')) return 'Onjuiste code. Probeer opnieuw.';
  if (msg.includes('WEAK_PASSWORD')) return i18n.t('ui.eWEAK_PASSWORD');
  if (/invalid code|could not verify|InvalidAccountId|InvalidSecret/i.test(msg)) return i18n.t('ui.eBAD_CODE');
  if (isNetworkError(msg)) return 'Geen verbinding met de server. Controleer je internet en probeer het opnieuw.';
  if (/Server Error|Uncaught|\[CONVEX|\[Request ID/i.test(msg)) return 'Er ging iets mis op de server. Probeer het opnieuw.';
  return msg;
}

/** Herkent netwerk-/time-outfouten (geen serverantwoord), los van de exacte bibliotheektekst. */
export function isNetworkError(msg: string | undefined): boolean {
  return !!msg && /network|Failed to fetch|fetch failed|offline|TIMEOUT|timed out|Connection lost|WebSocket/i.test(msg);
}

/**
 * Foutmelding bij het controleren van de veiligheidscode. Een netwerkfout is GEEN foute code:
 * dan is er niets gecontroleerd en moet de gebruiker dat eerlijk zien.
 */
export function pinErrorNl(code: string): string {
  if (code.includes('RATE_LIMITED')) return i18n.t('errors.pinRate');
  if (code.includes('PIN_WRONG') || code.includes('PIN_REQUIRED')) return i18n.t('errors.pinWrong');
  if (isNetworkError(code) || code.includes('NOT_AUTHENTICATED')) return i18n.t('errors.pinNetwork');
  return i18n.t('errors.pinFailed', { detail: mapErrorNl(code) });
}

/** Normaliseert een ingevoerde OTP-code (spaties/streepjes eruit) en controleert 6 cijfers. */
export function normalizeCode(input: string): string | null {
  const c = input.replace(/[\s-]/g, '');
  return /^\d{6}$/.test(c) ? c : null;
}

export const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export type SharingStatus = { live: boolean; kind: 'ok' | 'warn' | 'danger'; text: string; lastAt: number | null };
/**
 * Eerlijke deelstatus voor de eigenaar van een reis: draait er op deze telefoon echt een
 * locatiewatcher, en hoe vers is het laatste punt dat de server heeft?
 */
export function sharingStatus(watching: boolean, lastAt: number | null, now = Date.now(), mode: 'background' | 'foreground' | null = 'foreground'): SharingStatus {
  if (!watching) {
    return { live: false, kind: 'danger', lastAt,
      text: i18n.t('ui.shareOff') };
  }
  const bg = mode === 'background';
  const f = locationFreshness(lastAt, now);
  if (f === 'fresh') return { live: true, kind: 'ok', lastAt, text: bg
    ? i18n.t('ui.shareBg')
    : i18n.t('ui.shareFg') };
  if (f === 'none') return { live: true, kind: 'warn', lastAt, text: i18n.t('ui.shareWait') };
  return { live: true, kind: 'warn', lastAt, text: bg
    ? i18n.t('ui.shareOldBg')
    : i18n.t('ui.shareOldFg') };
}

/** Titel + uitleg voor een melding, per soort. */
export function alertTitle(kind: string, clientRef?: string | null): { title: string; explain: string } {
  switch (kind) {
    case 'sos': return { title: i18n.t('alerts.sosTitle'), explain: i18n.t('alerts.sosExplain') };
    case 'missed_check_in':
      if (clientRef?.startsWith('home-')) return { title: i18n.t('alerts.homeTitle'), explain: i18n.t('alerts.homeExplain') };
      return { title: i18n.t('alerts.missedTitle'), explain: i18n.t('alerts.missedExplain') };
    case 'unsafe': return { title: i18n.t('alerts.unsafeTitle'), explain: i18n.t('alerts.unsafeExplain') };
    case 'wrong_pin': return { title: i18n.t('alerts.duressTitle'), explain: i18n.t('alerts.duressExplain') };
    case 'come_quick':
      return clientRef?.startsWith('live-')
        ? { title: i18n.t('alerts.liveTitle'), explain: i18n.t('alerts.liveExplain') }
        : { title: i18n.t('alerts.comeTitle'), explain: i18n.t('alerts.comeExplain') };
    case 'arrived_safe': return { title: i18n.t('alerts.arrivedTitle'), explain: i18n.t('alerts.arrivedExplain') };
    default: return { title: i18n.t('alerts.generic'), explain: '' };
  }
}
