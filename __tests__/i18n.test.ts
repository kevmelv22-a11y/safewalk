import AsyncStorage from '@react-native-async-storage/async-storage';
import { i18n, resources } from '../src/i18n';
import { APP_LANGS, isRtlLanguage, resolveLanguage, type AppLang } from '../src/i18n/languages';
import { rtlRestartNeeded } from '../src/i18n/rtl';
import { emergencyDirectory, showsDutchHelplines } from '../src/i18n/emergency';
import { LANG_PREF_KEY, loadLanguagePreference, resolveRegion, saveLanguagePreference, saveRegionPreference } from '../src/i18n/prefs';
import { openEmergencyNumber } from '../src/lib/dial112';

const BANNED = [
  /gegarandeerd veilig/i,
  /guaranteed(ly)? safe/i,
  /garantiert sicher/i,
  /sécurité garantie/i,
  /totalement sûr/i,
  /garantizado(?:s)? segur/i,
  /garanti güvenli/i,
  /gwarantowan\w* bezpiecze/i,
  /آمن مضمون/,
];

function leaves(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) leaves(v, out);
  }
  return out;
}

function paths(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => {
    const next = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' ? paths(v, next) : [next];
  });
}

describe('language switching', () => {
  afterEach(async () => {
    await i18n.changeLanguage('nl');
    await AsyncStorage.clear();
  });

  it('defaults to Dutch and switches immediately', async () => {
    expect(i18n.t('settings.title')).toBe('Instellingen');
    await i18n.changeLanguage('en');
    expect(i18n.t('settings.title')).toBe('Settings');
    await i18n.changeLanguage('de');
    expect(i18n.t('settings.title')).toBe('Einstellungen');
    await i18n.changeLanguage('ar');
    expect(i18n.t('settings.title')).toBe('الإعدادات');
    await i18n.changeLanguage('nl');
    expect(i18n.t('settings.title')).toBe('Instellingen');
  });

  it('resolves the system language and falls back to Dutch', () => {
    expect(resolveLanguage('system', 'en-US')).toBe('en');
    expect(resolveLanguage('system', 'pl')).toBe('pl');
    expect(resolveLanguage('system', 'ja')).toBe('nl');
    expect(resolveLanguage('system', null)).toBe('nl');
    expect(resolveLanguage('tr', 'en')).toBe('tr');
  });

  it('persists the language preference', async () => {
    await saveLanguagePreference('fr');
    expect(await AsyncStorage.getItem(LANG_PREF_KEY)).toBe('fr');
    expect(await loadLanguagePreference()).toBe('fr');
    await saveLanguagePreference('system');
    expect(await loadLanguagePreference()).toBe('system');
  });

  it('uses Sign in with Google, not a vague continue-to host', () => {
    const nl = resources.nl.translation as { flow: { auth: { google: string } } };
    expect(nl.flow.auth.google).toBe('Inloggen met Google');
    for (const lang of APP_LANGS) {
      const label = (resources[lang].translation as { flow: { auth: { google: string } } }).flow.auth.google;
      expect(label.toLowerCase()).not.toMatch(/doorgaan naar|supabase/);
    }
  });

  it('keeps the same keys in every language and avoids safety promises', () => {
    const nlKeys = paths(resources.nl.translation).sort();
    for (const lang of APP_LANGS) {
      expect(paths(resources[lang].translation).sort()).toEqual(nlKeys);
      const blob = leaves(resources[lang].translation).join('\n');
      for (const banned of BANNED) expect(blob).not.toMatch(banned);
    }
  });
});

describe('RTL flag', () => {
  it('is on only for Arabic', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    for (const lang of APP_LANGS.filter((l) => l !== 'ar')) expect(isRtlLanguage(lang)).toBe(false);
  });

  it('asks for a native restart and applies web immediately', () => {
    expect(rtlRestartNeeded({ platform: 'ios', nextRtl: true, rtlAtLaunch: false })).toBe(true);
    expect(rtlRestartNeeded({ platform: 'android', nextRtl: false, rtlAtLaunch: true })).toBe(true);
    expect(rtlRestartNeeded({ platform: 'ios', nextRtl: true, rtlAtLaunch: true })).toBe(false);
    expect(rtlRestartNeeded({ platform: 'web', nextRtl: true, rtlAtLaunch: false })).toBe(false);
  });
});

describe('emergency number lookup', () => {
  it('shows Dutch helplines only for NL', () => {
    const nl = emergencyDirectory('NL');
    expect(nl.known).toBe(true);
    expect(nl.fallback).toBe(false);
    expect(nl.primary?.digits).toBe('112');
    const ids = nl.lines.map((l) => l.id);
    expect(ids).toEqual(expect.arrayContaining(['112', 'politie', 'veilig-thuis', '113', 'kindertelefoon']));
    expect(showsDutchHelplines('nl')).toBe(true);
  });

  it('uses national numbers outside the EU and hides Dutch lines', () => {
    const us = emergencyDirectory('US');
    expect(us.primary?.digits).toBe('911');
    expect(us.fallback).toBe(false);
    expect(us.lines.map((l) => l.id)).not.toContain('veilig-thuis');
    expect(showsDutchHelplines('US')).toBe(false);
    expect(emergencyDirectory('CA').primary?.digits).toBe('911');
    expect(emergencyDirectory('GB').primary?.digits).toBe('999');
    expect(emergencyDirectory('GB').lines.map((l) => l.digits)).toContain('112');
    expect(emergencyDirectory('AU').primary?.digits).toBe('000');
    expect(emergencyDirectory('NZ').primary?.digits).toBe('111');
    expect(emergencyDirectory('DE').primary?.digits).toBe('112');
    expect(emergencyDirectory('DE').lines.map((l) => l.digits)).toContain('110');
    expect(emergencyDirectory('DE').lines.map((l) => l.id)).not.toContain('veilig-thuis');
    expect(emergencyDirectory('PL').primary?.digits).toBe('112');
    expect(emergencyDirectory('TR').primary?.digits).toBe('112');
    expect(emergencyDirectory('FR').primary?.digits).toBe('112');
  });

  it('shows no number until there is an explicitly selected and supported country', () => {
    const unknown = emergencyDirectory(null);
    expect(unknown.known).toBe(false);
    expect(unknown.fallback).toBe(true);
    expect(unknown.primary).toBeNull();
    expect(unknown.lines).toEqual([]);
    const mystery = emergencyDirectory('ZZ');
    expect(mystery.fallback).toBe(true);
    expect(mystery.primary).toBeNull();
    // No official number confirmed: keep the warning without a fallback number.
    for (const code of ['CN', 'KR', 'BR', 'ZA', 'SG', 'KE', 'NG', 'UA']) {
      const d = emergencyDirectory(code);
      expect(d.known).toBe(false);
      expect(d.fallback).toBe(true);
      expect(d.primary).toBeNull();
      expect(d.lines).toEqual([]);
      expect(d.noteKey).toBe('emergency.notes.unknown');
    }
    for (const code of ['NL', 'DE', 'FR', 'US', 'GB', 'AU', 'NZ', 'JP', 'TR', 'IN']) {
      for (const line of emergencyDirectory(code).lines) expect(line.sourceUrl).toMatch(/^https:\/\//);
    }
    for (const lang of APP_LANGS) {
      const note = String(i18n.t('emergency.notes.unknown', { lng: lang }));
      expect(note.length).toBeGreaterThan(40);
      expect(note).not.toContain('112');
      expect(note.toLowerCase()).not.toMatch(/gegarandeerd veilig|guaranteed safe|garantiert sicher/);
    }
  });

  it('does not use the hardcoded 112 dialer for 911', async () => {
    const androidActionDial = jest.fn(async () => undefined);
    const openURL = jest.fn(async () => undefined);
    const r = await openEmergencyNumber('911', { platform: 'ios', openURL, androidActionDial });
    expect(r).toEqual({ ok: true, method: 'ios_tel' });
    expect(openURL).toHaveBeenCalledWith('tel:911');
    expect(androidActionDial).not.toHaveBeenCalled();
  });

  it('requires a country choice regardless of the device-region suggestion', async () => {
    expect(resolveRegion('system')).toBeNull();
    expect(emergencyDirectory(resolveRegion('US')).primary?.digits).toBe('911');
    expect(emergencyDirectory(resolveRegion('NL')).primary?.digits).toBe('112');
    expect(emergencyDirectory(resolveRegion('BR')).primary).toBeNull();
    await saveRegionPreference('PL');
    expect(await AsyncStorage.getItem('safewalk.region.v1')).toBe('PL');
  });
});

describe('trip action recipient copy', () => {
  it('states the recipient scope and renders a separate arrival countdown in all eight languages', () => {
    const dutch = i18n.t('flow.session.alertRecipients', { lng: 'nl' });
    expect(dutch).toContain('alle geaccepteerde SafeWalk-contacten');
    expect(dutch).toContain('niet voor deze reis');
    for (const lng of APP_LANGS) {
      expect(i18n.t('flow.session.alertRecipients', { lng })).not.toBe('flow.session.alertRecipients');
      const arrival = i18n.t('flow.session.undoArrival', { lng, seconds: 5 });
      expect(arrival).toContain('5');
      expect(arrival).not.toContain('{{seconds}}');
      expect(arrival).not.toBe(i18n.t('flow.session.undoBody', { lng, seconds: 5 }));
    }
  });

  it('does not put a fixed emergency number in trip, SOS, nearby-place, or SMS wording without a confirmed country', () => {
    const fixed = /\b(?:112|911|999|000)\b/;
    for (const lng of APP_LANGS) {
      const phrase = String(i18n.t('emergency.localNumber', { lng }));
      expect(phrase).not.toMatch(fixed);
      expect(String(i18n.t('flow.session.unsafeSub', { lng }))).not.toMatch(fixed);
      if (lng === 'nl') expect(String(i18n.t('flow.session.unsafeSub', { lng }))).toBe('Melding naar contacten. Belt geen hulpdiensten.');
      expect(String(i18n.t('flow.sosx.queued', { lng, number: phrase }))).not.toMatch(fixed);
      expect(String(i18n.t('flow.sosx.failed', { lng, number: phrase, error: 'offline' }))).not.toMatch(fixed);
      expect(String(i18n.t('ui.placesDisclaimer', { lng }))).not.toMatch(fixed);
      for (const key of ['sms.tail', 'sms.live', 'sms.trip', 'sms.auto'] as const) {
        const text = String(i18n.t(key, {
          lng,
          number: phrase,
          ll: '1.00000,2.00000',
          url: `https://example.test/track/live?token=${'a'.repeat(64)}`,
          what: '',
        }));
        expect(text).not.toMatch(fixed);
        expect(text).toContain(phrase);
      }
    }
  });
});

describe('catalog languages', () => {
  it('includes the eight supported languages', () => {
    const langs = Object.keys(resources) as AppLang[];
    expect(langs.sort()).toEqual([...APP_LANGS].sort());
  });
});
