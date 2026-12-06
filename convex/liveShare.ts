// Live meekijken 2.0: pure regels (geen database), gedeeld door server, app en tests.

export const MAX_LINK_MS = 24 * 3600_000;
export const MIN_LINK_MS = 5 * 60_000;
export type LinkDuration = '15m' | '1h' | 'arrival' | '8h';
export const LINK_DURATIONS: LinkDuration[] = ['15m', '1h', 'arrival', '8h'];
export const LINK_DURATION_LABEL: Record<LinkDuration, string> = {
  '15m': '15 min', '1h': '1 uur', arrival: 'Tot aankomst', '8h': '8 uur',
};

/**
 * Vervaltijd van een link. 'arrival' volgt het einde van de reis (sessionExpiresAt); zonder reis 2 uur.
 * Altijd tussen 5 min en 24 uur vanaf nu.
 */
export function linkExpiry(duration: LinkDuration, now: number, sessionExpiresAt?: number): number {
  const ms = duration === '15m' ? 15 * 60_000 : duration === '1h' ? 3600_000 : duration === '8h' ? 8 * 3600_000
    : (sessionExpiresAt !== undefined ? sessionExpiresAt - now : 2 * 3600_000);
  return now + Math.min(Math.max(ms, MIN_LINK_MS), MAX_LINK_MS);
}

/** Toegangscode: precies 6 cijfers (makkelijk door te geven aan de telefoon). */
export const ACCESS_CODE_RE = /^\d{6}$/;
export const CODE_ATTEMPTS_PER_WINDOW = 5;
export const CODE_WINDOW_MS = 15 * 60_000;
/** Na zoveel foute pogingen in totaal is de link definitief op slot; maak dan een nieuwe. */
export const CODE_MAX_FAILURES = 20;

export function normalizeAccessCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const c = input.replace(/[\s-]/g, '');
  return ACCESS_CODE_RE.test(c) ? c : null;
}

/**
 * Privacy-check-in: kijkers zien tijdens de reis alleen de status. Locatie, batterij en route worden pas
 * zichtbaar bij een gemiste check-in (status 'alert' of check-in 'missed') of een SOS tijdens de reis.
 */
export function revealDetails(s: { privacyMode?: boolean; status: string; sosAt?: number }, checkInStatus?: string | null): boolean {
  if (!s.privacyMode) return true;
  return s.status === 'alert' || checkInStatus === 'missed' || s.sosAt !== undefined;
}

export const LOW_BATTERY_PCT = 15;
/** Zonder nieuw punt na zoveel tijd: "niet meer live" naar kijkers. */
export const NOT_LIVE_AFTER_MS = 10 * 60_000;
export const MAX_NOT_LIVE_SIGNALS = 3;

export function shouldSignalLowBattery(s: { lowBatteryAt?: number; privacyMode?: boolean }, pct: number | undefined): boolean {
  return pct !== undefined && pct <= LOW_BATTERY_PCT && s.lowBatteryAt === undefined && !s.privacyMode;
}

export function shouldSignalNotLive(s: { lastSeenAt?: number; notLiveAt?: number; notLiveCount?: number }, now: number): boolean {
  if (s.lastSeenAt === undefined || s.notLiveAt !== undefined) return false;
  if ((s.notLiveCount ?? 0) >= MAX_NOT_LIVE_SIGNALS) return false;
  return now - s.lastSeenAt > NOT_LIVE_AFTER_MS;
}

/** Recente route voor de kaart: hooguit `max` punten, gelijkmatig uitgedund, laatste punt altijd erbij. */
export function thinTrail<T>(points: T[], max = 120): T[] {
  if (points.length <= max) return points;
  const out: T[] = [];
  const step = (points.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]);
  return out;
}

/** "Navigeer naar mij": Google Maps (Android/web) en Apple Kaarten (iPhone). Alleen geldige coördinaten. */
export function navigationLinks(lat: number, lng: number): { google: string; apple: string } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const ll = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=walking`,
    apple: `https://maps.apple.com/?daddr=${ll}&dirflg=w`,
  };
}

// ───────── E-mailmeldingen voor kijkers zonder app ─────────
export type ViewerEvent = 'sos' | 'sos_cancelled' | 'missed' | 'arrived' | 'ended' | 'low_battery' | 'not_live';
export const MAX_SUBSCRIBERS_PER_LINK = 5;
export const MAX_EMAILS_PER_SUBSCRIPTION = 12;
/** Resend gratis: 100 per dag. Ruim eronder blijven, ook voor verificatiemails van accounts. */
export const DAILY_VIEWER_EMAIL_CAP = 80;
export const CONFIRM_TTL_MS = 24 * 3600_000;

export const isEmail = (e: unknown): e is string =>
  typeof e === 'string' && e.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(e.trim());

const hhmm = (t: number) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' });

export type EventDetails = {
  what: string; // "Reis naar Thuis" / "Timer: Date"
  at: number;
  lat?: number; lng?: number; locationAt?: number;
  batteryPct?: number;
  ride?: string; // al geformatteerde ritregel, optioneel
};

const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Onderwerp + tekst per gebeurtenis. Geen naam (de meekijkpagina toont ook geen naam), geen 112-belofte. Dutch when lang is omitted. */
export function viewerEmail(ev: ViewerEvent, d: EventDetails, unsubUrl: string, lang?: string): { subject: string; text: string; html: string } {
  const loc = d.lat !== undefined && d.lng !== undefined
    ? `Laatst bekende locatie${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: https://maps.google.com/?q=${d.lat.toFixed(6)},${d.lng.toFixed(6)}` : 'Er is geen recente locatie bekend.';
  const batt = typeof d.batteryPct === 'number' ? ` Batterij: ${d.batteryPct}%.` : '';
  const ride = d.ride ? ` ${d.ride}` : '';
  const urgent = 'Probeer direct contact op te nemen. Bij direct gevaar: neem contact op met de hulpdiensten voor de plek waar het gevaar is. SafeWalk belt zelf geen hulpdiensten.';
  const m: Record<ViewerEvent, [string, string]> = {
    sos: ['🆘 SOS via SafeWalk', `De persoon die deze SafeWalk-meekijklink met je deelde, heeft om ${hhmm(d.at)} SOS geactiveerd (${d.what}). ${loc}${batt}${ride} ${urgent}`],
    sos_cancelled: ['✅ SOS ingetrokken', `De SOS van ${hhmm(d.at)} is ingetrokken: volgens de gebruiker is alles goed (${d.what}).`],
    missed: ['⚠️ Check-in gemist via SafeWalk', `Er is niet op tijd bevestigd dat alles goed is (${d.what}, ${hhmm(d.at)}). ${loc}${batt}${ride} ${urgent}`],
    arrived: ['✅ Veilig aangekomen', `Om ${hhmm(d.at)} is bevestigd: veilig aangekomen (${d.what}). De locatie wordt niet meer gedeeld. Je krijgt voor deze link geen e-mails meer.`],
    ended: ['Delen gestopt', `Het delen is om ${hhmm(d.at)} gestopt of verlopen (${d.what}), zonder bevestiging van aankomst. Twijfel je? Neem zelf contact op. Je krijgt voor deze link geen e-mails meer.`],
    low_battery: ['🔋 Batterij bijna leeg', `De telefoon meldde om ${hhmm(d.at)} een batterij van ${d.batteryPct ?? '?'}% (${d.what}). Valt de telefoon straks uit, dan stopt de live locatie.`],
    not_live: ['📡 Niet meer live', `Sinds ${hhmm(d.at)} komt er geen nieuwe locatie meer binnen (${d.what}). Dat kan door geen bereik, een lege batterij of een uitgezette telefoon. Twijfel je? Neem contact op.`],
  };
  const [subject, body] = (!lang || lang === 'nl') ? m[ev] : localizedViewer(lang, ev, d, loc, batt, ride, urgent);
  const footer = (!lang || lang === 'nl')
    ? `Je krijgt deze e-mail omdat je je hiervoor hebt aangemeld op een SafeWalk-meekijkpagina. Afmelden: ${unsubUrl}`
    : `You get this email because you signed up on a SafeWalk follow-along page. Unsubscribe: ${unsubUrl}`;
  const text = `${body}\n\n${footer}\n\n– SafeWalk (Vonk Byte)`;
  const linked = escHtml(body).replace(/https:\/\/maps\.google\.com\/\?q=[0-9.,-]+/g, (u) => `<a href="${u}">${u}</a>`);
  const html = (!lang || lang === 'nl')
    ? `<p>${linked}</p><p style="color:#64748b;font-size:13px">Je krijgt deze e-mail omdat je je hiervoor hebt aangemeld op een SafeWalk-meekijkpagina. <a href="${escHtml(unsubUrl)}">Afmelden</a></p><p>– SafeWalk (Vonk Byte)</p>`
    : `<p>${linked}</p><p style="color:#64748b;font-size:13px">You get this email because you signed up on a SafeWalk follow-along page. <a href="${escHtml(unsubUrl)}">Unsubscribe</a></p><p>– SafeWalk (Vonk Byte)</p>`;
  return { subject, text, html };
}

function localizedViewer(lang: string, ev: ViewerEvent, d: EventDetails, loc: string, batt: string, ride: string, urgentNl: string): [string, string] {
  const when = hhmm(d.at);
  const urgent = lang === 'en' ? 'Try to make contact now. In immediate danger: contact the emergency services for the place where the danger is. SafeWalk does not call emergency services.'
    : lang === 'de' ? 'Nimm jetzt Kontakt auf. Bei unmittelbarer Gefahr: kontaktiere den Notdienst am Ort der Gefahr. SafeWalk ruft selbst keinen Notdienst an.'
    : lang === 'fr' ? 'Contacte tout de suite. En danger immédiat : contacte les secours du lieu où se trouve le danger. SafeWalk n’appelle pas les secours.'
    : lang === 'es' ? 'Contacta ahora. Si hay peligro inmediato: contacta con los servicios de emergencia del lugar donde está el peligro. SafeWalk no llama a los servicios de emergencia.'
    : lang === 'tr' ? 'Hemen iletişime geç. Yakın tehlike varsa tehlikenin bulunduğu bölgenin acil servislerine ulaş. SafeWalk acil servisleri kendisi aramaz.'
    : lang === 'ar' ? 'تواصل الآن. عند الخطر المباشر: اتصل بخدمات الطوارئ في مكان الخطر. SafeWalk لا تتصل بخدمات الطوارئ بنفسها.'
    : lang === 'pl' ? 'Skontaktuj się od razu. Przy bezpośrednim zagrożeniu skontaktuj się ze służbami ratunkowymi właściwymi dla miejsca zagrożenia. SafeWalk sam nie dzwoni do służb ratunkowych.'
    : urgentNl;
  const maps = d.lat !== undefined && d.lng !== undefined ? `https://maps.google.com/?q=${d.lat.toFixed(6)},${d.lng.toFixed(6)}` : null;
  const where = maps ? (
    lang === 'en' ? `Last known location${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : lang === 'de' ? `Letzter Standort${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : lang === 'fr' ? `Dernier lieu${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''} : ${maps}`
      : lang === 'es' ? `Última ubicación${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : lang === 'tr' ? `Son konum${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : lang === 'ar' ? `آخر موقع${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : lang === 'pl' ? `Ostatnia lokalizacja${d.locationAt ? ` (${hhmm(d.locationAt)})` : ''}: ${maps}`
      : loc
  ) : (
    lang === 'en' ? 'There is no recent location.' : lang === 'de' ? 'Es ist kein aktueller Standort bekannt.'
      : lang === 'fr' ? 'Aucun lieu récent n’est connu.' : lang === 'es' ? 'No hay una ubicación reciente.'
        : lang === 'tr' ? 'Güncel bir konum yok.' : lang === 'ar' ? 'لا يوجد موقع حديث.' : lang === 'pl' ? 'Brak aktualnej lokalizacji.' : loc);
  const table: Record<string, Record<ViewerEvent, [string, string]>> = {
    en: {
      sos: ['🆘 SOS via SafeWalk', `The person who shared this SafeWalk link started SOS at ${when} (${d.what}). ${where}${batt}${ride} ${urgent}`],
      sos_cancelled: ['✅ SOS cancelled', `The SOS at ${when} was cancelled: they say everything is fine (${d.what}).`],
      missed: ['⚠️ Missed check-in via SafeWalk', `Safety was not confirmed in time (${d.what}, ${when}). ${where}${batt}${ride} ${urgent}`],
      arrived: ['✅ Arrived safely', `At ${when} they confirmed a safe arrival (${d.what}). Location is no longer shared. No more emails for this link.`],
      ended: ['Sharing stopped', `Sharing stopped or expired at ${when} (${d.what}), without an arrival confirmation. If unsure, make contact yourself. No more emails for this link.`],
      low_battery: ['🔋 Battery almost empty', `At ${when} the phone reported ${d.batteryPct ?? '?'}% battery (${d.what}). If it switches off, live location stops.`],
      not_live: ['📡 No longer live', `No new location since ${when} (${d.what}). That can be no signal, an empty battery, or a switched-off phone.`],
    },
  };
  const pack = table[lang] ?? table.en;
  if (lang !== 'en' && lang !== 'nl') {
    const subjects: Record<string, Record<ViewerEvent, string>> = {
      de: { sos: '🆘 SOS über SafeWalk', sos_cancelled: '✅ SOS zurückgezogen', missed: '⚠️ Check-in verpasst über SafeWalk', arrived: '✅ Sicher angekommen', ended: 'Teilen gestoppt', low_battery: '🔋 Akku fast leer', not_live: '📡 Nicht mehr live' },
      fr: { sos: '🆘 SOS via SafeWalk', sos_cancelled: '✅ SOS annulé', missed: '⚠️ Check-in manqué via SafeWalk', arrived: '✅ Arrivé en sécurité', ended: 'Partage arrêté', low_battery: '🔋 Batterie presque vide', not_live: '📡 Plus en direct' },
      es: { sos: '🆘 SOS vía SafeWalk', sos_cancelled: '✅ SOS cancelado', missed: '⚠️ Check-in perdido vía SafeWalk', arrived: '✅ Llegada segura', ended: 'Compartir detenido', low_battery: '🔋 Batería casi vacía', not_live: '📡 Ya no en vivo' },
      tr: { sos: '🆘 SafeWalk SOS', sos_cancelled: '✅ SOS iptal', missed: '⚠️ SafeWalk check-in kaçtı', arrived: '✅ Güvenle vardı', ended: 'Paylaşım durdu', low_battery: '🔋 Pil neredeyse bitti', not_live: '📡 Artık canlı değil' },
      ar: { sos: '🆘 استغاثة عبر SafeWalk', sos_cancelled: '✅ أُلغيت الاستغاثة', missed: '⚠️ فات التأكيد عبر SafeWalk', arrived: '✅ وصل بأمان', ended: 'توقفت المشاركة', low_battery: '🔋 البطارية أوشكت على النفاد', not_live: '📡 لم يعد مباشراً' },
      pl: { sos: '🆘 SOS przez SafeWalk', sos_cancelled: '✅ SOS cofnięte', missed: '⚠️ Brak potwierdzenia przez SafeWalk', arrived: '✅ Bezpieczny przyjazd', ended: 'Udostępnianie zatrzymane', low_battery: '🔋 Bateria prawie pusta', not_live: '📡 Już nie na żywo' },
    };
    const sub = subjects[lang]?.[ev] ?? pack[ev][0];
    return [sub, pack[ev][1]];
  }
  return pack[ev];
}

/** Bewust zonder reisdetails: het adres is nog niet bevestigd en kan van iemand anders zijn. */
export function confirmEmail(confirmUrl: string): { subject: string; text: string; html: string } {
  const body = `Iemand (hopelijk jij) wil e-mails ontvangen over een SafeWalk-meekijklink: bij SOS, een gemiste check-in, aankomst, een bijna lege batterij of als de locatie niet meer live is.`;
  const text = `${body}\n\nBevestig hier (24 uur geldig): ${confirmUrl}\n\nNiet aangevraagd? Negeer deze e-mail; je krijgt dan niets.\n\n– SafeWalk (Vonk Byte)`;
  const html = `<p>${escHtml(body)}</p><p><a href="${escHtml(confirmUrl)}" style="display:inline-block;background:#7856ff;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:700">Meldingen bevestigen</a></p><p style="color:#64748b;font-size:13px">24 uur geldig. Niet aangevraagd? Negeer deze e-mail; je krijgt dan niets.</p><p>– SafeWalk (Vonk Byte)</p>`;
  return { subject: 'Bevestig SafeWalk-meldingen', text, html };
}

/**
 * Tijdstip van een locatiepunt naar milliseconden.
 * Sommige toestellen sturen seconden of microseconden; zonder deze omzetting valt het punt
 * buiten het uurvenster en toont de meekijkpagina geen plek.
 */
export function recordedAtMs(raw: number, now = Date.now()): number {
  if (!Number.isFinite(raw) || raw <= 0) return now;
  const ms = raw < 1e11 ? raw * 1000 : raw > 1e14 ? Math.round(raw / 1000) : raw;
  return Math.min(ms, now);
}

/** Wat de reis heet in teksten: "Reis naar Thuis" of "Timer: Date". */
export const sessionWhat = (s: { kind?: string; destinationLabel: string }) =>
  s.kind === 'timer' ? `Timer: ${s.destinationLabel}`
    : s.kind === 'share' ? (s.destinationLabel || 'Locatie delen')
    : `Reis naar ${s.destinationLabel}`;
