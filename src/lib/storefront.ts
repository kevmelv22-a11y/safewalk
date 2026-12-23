/** Publieke winkelverwijzingen. Geen native modules: ook bruikbaar voor de meekijkpagina. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6840345427';
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=nl.safewalk.app';

export function storeForPlatform(os: string) {
  if (os === 'ios') return { name: 'App Store', url: APP_STORE_URL };
  if (os === 'android') return { name: 'Google Play', url: GOOGLE_PLAY_URL };
  return null;
}

/** Winkelpagina om een lopend abonnement te beheren of op te zeggen. */
export function manageSubscriptionsUrl(os: string): string | null {
  if (os === 'ios') return 'https://apps.apple.com/account/subscriptions';
  if (os === 'android') return 'https://play.google.com/store/account/subscriptions?package=nl.safewalk.app';
  return null;
}

export function storeForUserAgent(userAgent: string) {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return storeForPlatform('ios');
  if (/Android/i.test(userAgent)) return storeForPlatform('android');
  return null;
}
