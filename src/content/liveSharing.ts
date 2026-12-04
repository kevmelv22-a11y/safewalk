import { i18n } from '../i18n';
// Teksten voor live delen, meekijklink, privacy-check-in en schudden. Eén plek, zodat app, tests en Play-teksten gelijk blijven.
// Bewust geen "gegarandeerd veilig": SafeWalk helpt, maar is geen hulpdienst.

export const DISCLOSURE = {
  title: i18n.t('ui.discTitle'),
  points: [
    i18n.t('ui.disc1'),
    i18n.t('ui.disc2'),
    i18n.t('ui.disc3'),
    i18n.t('ui.disc4'),
    i18n.t('ui.disc5'),
    i18n.t('ui.disc6'),
  ],
  privacyPoint: i18n.t('ui.discPrivacy'),
  accept: i18n.t('ui.discAccept'),
  cancel: i18n.t('common.cancel'),
} as const;

export const LINK_KEY_WARNING = i18n.t('ui.linkKey');
export const CODE_HINT = i18n.t('ui.codeHint');
export const PRIVACY_HINT = i18n.t('ui.privacyHint');
export const LINK_ONLY_HINT = i18n.t('ui.linkOnly');
export const VIEWER_ALERTS_HINT = i18n.t('ui.viewerAlerts');

export const SHAKE = {
  title: 'Schudden voor SOS',
  hint: 'Schud je telefoon een paar keer krachtig. Je krijgt dan eerst 5 seconden om te annuleren voordat SOS wordt verstuurd. Werkt alleen terwijl SafeWalk open is en je scherm aan staat.',
  detected: 'Schudden herkend',
} as const;

export const TIMER_LABELS = ['Date', i18n.t('ui.timerWalk'), i18n.t('ui.timerRun'), i18n.t('ui.timerTaxi'), i18n.t('ui.timerMeet'), i18n.t('ui.timerOut')];
export const TIMER_MINUTES = [15, 30, 45, 60, 90, 120, 180];

export function modeLabel(mode: 'background' | 'foreground' | null): string {
  if (mode === 'background') return i18n.t('ui.shareBg');
  if (mode === 'foreground') return i18n.t('ui.modeFg');
  return i18n.t('ui.modeOff');
}
