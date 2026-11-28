import appJson from '../app.json';
import { appleErrorMessage, appleSignInParams, isAppleCancel } from '../src/lib/appleSignIn';
import { socialDividerVisible } from '../src/lib/socialLogin';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildConfig } = require('../app.config');

describe('Inloggen met Apple: parameters', () => {
  it('stuurt token + ruwe nonce; naam alleen als Apple die (eerste keer) meegeeft', () => {
    expect(appleSignInParams({ identityToken: 'tok', fullName: { givenName: ' Kevin ', familyName: 'Van Engelen' } }, 'raw'))
      .toEqual({ idToken: 'tok', nonce: 'raw', givenName: 'Kevin', familyName: 'Van Engelen' });
    expect(appleSignInParams({ identityToken: 'tok', fullName: { givenName: null, familyName: null } }, 'raw')).toEqual({ idToken: 'tok', nonce: 'raw' });
    expect(appleSignInParams({ identityToken: 'tok' }, 'raw')).toEqual({ idToken: 'tok', nonce: 'raw' });
    expect(appleSignInParams({ identityToken: 'tok', authorizationCode: 'code123' }, 'raw')).toEqual({ idToken: 'tok', nonce: 'raw', authorizationCode: 'code123' });
  });
  it('zonder token: fout', () => {
    expect(() => appleSignInParams({ identityToken: null }, 'raw')).toThrow('APPLE_NO_TOKEN');
  });
  it('annuleren geeft geen foutmelding, andere fouten wel', () => {
    expect(isAppleCancel({ code: 'ERR_REQUEST_CANCELED' })).toBe(true);
    expect(appleErrorMessage({ code: 'ERR_REQUEST_CANCELED' })).toBeNull();
    expect(appleErrorMessage(new Error('x'))).toMatch(/Apple is mislukt/);
  });
  it('"of met e-mail" alleen bij een zichtbare knop', () => {
    expect(socialDividerVisible({ apple: false, google: false })).toBe(false);
    expect(socialDividerVisible({ apple: true, google: false })).toBe(true);
    expect(socialDividerVisible({ apple: false, google: true })).toBe(true);
  });
});

describe('Inloggen met Apple: app-configuratie', () => {
  it('plugin + usesAppleSignIn staan aan voor het eigen team (nl.safewalk.app)', () => {
    expect(appJson.expo.plugins).toContain('expo-apple-authentication');
    expect(appJson.expo.ios.usesAppleSignIn).toBe(true);
    expect(appJson.expo.ios.bundleIdentifier).toBe('nl.safewalk.app');
  });
  it('ad-hoc-profiel (oud team) krijgt geen Sign in with Apple-entitlement', () => {
    const base = { ...appJson.expo, ios: { ...appJson.expo.ios, entitlements: { 'com.apple.developer.applesignin': ['Default'] } } };
    const out = buildConfig(base, { SAFEWALK_IOS_ADHOC: '1' });
    expect(out.ios.usesAppleSignIn).toBeUndefined();
    expect(out.ios.entitlements['com.apple.developer.applesignin']).toBeUndefined();
    expect(out.plugins).not.toContain('expo-apple-authentication');
    expect(out.plugins).toContain('./plugins/withoutAppleSignIn');
    const prod = buildConfig(appJson.expo, {});
    expect(prod.ios.usesAppleSignIn).toBe(true);
    expect(prod.plugins).toContain('expo-apple-authentication');
  });
});
