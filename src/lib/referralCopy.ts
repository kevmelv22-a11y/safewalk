import { i18n } from '../i18n';
/** Teksten voor "vrienden uitnodigen" (16+). Eén bron, zodat Premium-scherm, contacten en uitnodiging hetzelfde zeggen. */
export const REFERRAL_COPY = {
  title: i18n.t('ui.referralTitle'),
  explain: i18n.t('ui.referralExplain'),
};

/** Downloadlink voor wie SafeWalk nog niet heeft (Google Play-vermelding). */
export const DOWNLOAD_URL = 'https://play.google.com/store/apps/details?id=nl.safewalk.app';

export function inviteMessage(link: string, withReward: boolean): string {
  return [
    i18n.t('ui.inviteMsg1'),
    i18n.t('ui.inviteMsg2', { link }),
    i18n.t('ui.inviteMsg3', { url: DOWNLOAD_URL }),
    withReward ? i18n.t('ui.inviteMsg4') : '',
  ].filter(Boolean).join('\n');
}

export function referralResultCopy(outcome: string | null | undefined): string | null {
  if (outcome === 'rewarded') return i18n.t('ui.referralReward');
  return null;
}
