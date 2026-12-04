import { i18n } from '../i18n';
/**
 * Eerlijke teksten voor "locatie nu sturen" en de volume-omhoog-snelkoppeling.
 *
 * Wat er echt gebeurt (convex/incidents.sendLiveLocationNow): één pushmelding met je huidige
 * locatie (kaartlink) naar je geaccepteerde vertrouwde contacten in de app. Geen sms/WhatsApp,
 * geen doorlopend delen. Volume-omhoog 2× werkt alleen op Android terwijl SafeWalk open op het
 * scherm staat (niet op de achtergrond, niet met scherm uit, niet op iOS).
 */
export const QUICK_LOCATION = {
  title: i18n.t('ui.quickTitle'),
  hint: i18n.t('ui.quickHint'),
  screenIntro: i18n.t('ui.quickIntro'),
  volumeAndroid: i18n.t('ui.quickAndroid'),
  volumeToggleOn: i18n.t('ui.quickVolOn'),
  volumeToggleOff: i18n.t('ui.quickVolOff'),
  volumeToggleHint: i18n.t('ui.quickVolHint'),
  shortcuts: i18n.t('ui.quickShortcuts'),
} as const;

export function volumeSentNote(sent: string | undefined | null): { kind: 'ok' | 'warn'; text: string } | null {
  if (sent == null) return null;
  if (sent === 'cooldown') return { kind: 'warn', text: i18n.t('ui.volCooldown') };
  if (sent === 'no_consent') return { kind: 'warn', text: i18n.t('ui.volNoConsent') };
  if (sent === 'failed') return { kind: 'warn', text: i18n.t('ui.volFailed') };
  if (/^\d+$/.test(sent)) {
    const n = Number(sent);
    return n > 0
      ? { kind: 'ok', text: i18n.t('ui.volSent', { n, who: n === 1 ? i18n.t('ui.quickOne') : i18n.t('ui.quickMany') }) }
      : { kind: 'warn', text: i18n.t('ui.volNone') };
  }
  return null;
}
