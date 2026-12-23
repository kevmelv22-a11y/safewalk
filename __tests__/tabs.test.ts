import { existsSync } from 'node:fs';
import { resources } from '../src/i18n';
import { APP_LANGS } from '../src/i18n/languages';
import { TAB_ROUTES } from '../src/components/navigation/tabRoutes';

describe('bottom tabs', () => {
  it('keeps five primary destinations in a stable order', () => {
    expect(TAB_ROUTES.map((route) => route.name)).toEqual([
      'dashboard',
      'nieuwe-reis',
      'contacts',
      'noodinfo',
      'settings',
    ]);
  });

  it('has a label in every language', () => {
    for (const lang of APP_LANGS) {
      const tabs = (resources[lang].translation as { tabs: Record<string, string> }).tabs;
      for (const route of TAB_ROUTES) {
        const key = route.labelKey.slice('tabs.'.length);
        expect(tabs[key]?.trim().length).toBeGreaterThan(0);
      }
      expect(tabs.newTripHint.trim().length).toBeGreaterThan(0);
      expect(tabs.iceHint.trim().length).toBeGreaterThan(0);
    }
  });

  it('keeps moved screens under the tab group and practice outside it', () => {
    for (const name of ['dashboard.tsx', 'nieuwe-reis.tsx', 'contacts.tsx', 'noodinfo.tsx', 'settings/index.tsx']) {
      expect(existsSync(`app/(tabs)/${name}`)).toBe(true);
    }
    for (const name of ['pin.tsx', 'pin-herstel.tsx', 'land.tsx', 'staff.tsx', 'kinderen.tsx', 'reistijd.tsx']) {
      expect(existsSync(`app/(tabs)/settings/${name}`)).toBe(true);
      expect(existsSync(`app/settings/${name}`)).toBe(false);
    }
    expect(existsSync('app/dashboard.tsx')).toBe(false);
    expect(existsSync('app/settings.tsx')).toBe(false);
    expect(existsSync('app/oefenen.tsx')).toBe(true);
    expect(existsSync('app/(tabs)/oefenen.tsx')).toBe(false);
    expect(TAB_ROUTES.map((route) => route.name)).not.toContain('oefenen');
  });
});
