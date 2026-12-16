import { i18n } from '../i18n';
import { storeForPlatform } from './storefront';
/** Teksten voor "vrienden uitnodigen" (16+). Eén bron, zodat Premium-scherm, contacten en uitnodiging hetzelfde zeggen. */
export const REFERRAL_COPY = {
  title: i18n.t('ui.referralTitle'),
  explain: i18n.t('ui.referralExplain'),
};

export function inviteMessage(link: string, withReward: boolean, os: string = 'web'): string {
  const store = storeForPlatform(os);
  return [
    i18n.t('ui.inviteMsg1'),
    i18n.t('ui.inviteMsg2', { link }),
    store ? i18n.t('ui.inviteMsg3', { url: store.url }) : '',
    i18n.t('ui.inviteMsgFallback'),
    withReward ? i18n.t('ui.inviteMsg4') : '',
  ].filter(Boolean).join('\n');
}

export function referralResultCopy(outcome: string | null | undefined): string | null {
  if (outcome === 'rewarded') return i18n.t('ui.referralReward');
  return null;
}
