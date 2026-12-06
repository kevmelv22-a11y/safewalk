/** Publieke winkelverwijzingen. Geen native modules: ook bruikbaar voor de meekijkpagina. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6840345427';
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=nl.safewalk.app';

export function storeForPlatform(os: string) {
  if (os === 'ios') return { name: 'App Store', url: APP_STORE_URL };
  if (os === 'android') return { name: 'Google Play', url: GOOGLE_PLAY_URL };
  return null;
}

export function storeForUserAgent(userAgent: string) {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return storeForPlatform('ios');
  if (/Android/i.test(userAgent)) return storeForPlatform('android');
  return null;
}
