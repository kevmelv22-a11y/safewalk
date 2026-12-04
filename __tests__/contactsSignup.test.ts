import { readFileSync } from 'fs';
import { join } from 'path';
import { CONTACTS_PURPOSE_NL } from '../src/content/contactsPermission';
import { validBirthYear } from '../src/lib/birthYear';
import { contactName, phoneChoices } from '../src/lib/deviceContactPick';
import { recordedAtMs } from '../convex/liveShare';
import { MAPLIBRE_CSS_SRI, MAPLIBRE_JS_SRI, MAPLIBRE_VERSION } from '../src/lib/osmMap';
import { TRACK_MAP_CSS_SRI, TRACK_MAP_JS_SRI, TRACK_MAP_VERSION, trackPageCsp } from '../convex/trackPage';

describe('telefooncontact kiezen', () => {
  test('alleen gekozen nummers, E.164, dubbelen weg', () => {
    const choices = phoneChoices([
      { label: 'mobiel', number: '06 12345678' },
      { label: 'thuis', number: '+31612345678' },
      { label: 'werk', number: '+31 6 87654321' },
      { number: '12' },
    ]);
    expect(choices.map((c) => c.e164)).toEqual(['+31612345678', '+31687654321']);
    expect(contactName({ fullName: '  Sam de Vries  ' })).toBe('Sam de Vries');
    expect(contactName({ givenName: 'Sam', familyName: 'Vos' })).toBe('Sam Vos');
  });

  test('doelzin staat in app.json voor iOS en de Android-plugin', () => {
    const app = JSON.parse(readFileSync(join(__dirname, '../app.json'), 'utf8')) as {
      expo: { ios: { infoPlist: { NSContactsUsageDescription: string } }; android: { permissions: string[] }; plugins: unknown[] };
    };
    expect(app.expo.ios.infoPlist.NSContactsUsageDescription).toBe(CONTACTS_PURPOSE_NL);
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-contacts') as [string, { contactsPermission: string }];
    expect(plugin[1].contactsPermission).toBe(CONTACTS_PURPOSE_NL);
    expect(app.expo.android.permissions).toContain('android.permission.READ_CONTACTS');
    const screen = readFileSync(join(__dirname, '../app/device-contacts.tsx'), 'utf8');
    expect(screen).not.toMatch(/getAllDetails|getContactsAsync|presentContactPickerAsync/);
  });
});

describe('aanmelden met alleen een geboortejaar', () => {
  test('vier cijfers, niet in de toekomst', () => {
    expect(validBirthYear('1998', new Date('2026-12-04T00:00:00Z'))).toBe(1998);
    expect(validBirthYear('1899', new Date('2026-12-04T00:00:00Z'))).toBeNull();
    expect(validBirthYear('2027', new Date('2026-12-04T00:00:00Z'))).toBeNull();
    expect(validBirthYear('98', new Date('2026-12-04T00:00:00Z'))).toBeNull();
  });
});

describe('meekijkkaart', () => {
  test('zelfde MapLibre-pin als de app, en geen OSM-tegelserver in de CSP', () => {
    expect(TRACK_MAP_VERSION).toBe(MAPLIBRE_VERSION);
    expect(TRACK_MAP_JS_SRI).toBe(MAPLIBRE_JS_SRI);
    expect(TRACK_MAP_CSS_SRI).toBe(MAPLIBRE_CSS_SRI);
    const csp = trackPageCsp('https://agile-capybara-401.convex.site');
    expect(csp).toContain('https://tiles.openfreemap.org');
    expect(csp).not.toContain('tile.openstreetmap.org');
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test('seconden en microseconden worden milliseconden', () => {
    const now = 1_764_800_000_000;
    expect(recordedAtMs(1_764_800_000, now)).toBe(1_764_800_000_000);
    expect(recordedAtMs(now * 1000, now)).toBe(now);
    expect(recordedAtMs(now + 5_000, now)).toBe(now);
  });
});
