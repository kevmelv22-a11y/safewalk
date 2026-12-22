import fs from 'fs';
import path from 'path';
import { routeFromPushData } from '../src/lib/pushRoute';
import { tabGate, tabGateHref } from '../src/lib/tabGate';
import { fenceCooldownBlocks } from '../src/lib/fenceCooldown';
import { resources } from '../src/i18n';
import { APP_LANGS } from '../src/i18n/languages';

const ROOT = path.join(__dirname, '..');

describe('push routing', () => {
  it('opens the trip for check-in pushes and the local reminder', () => {
    expect(routeFromPushData({ type: 'check_in_required', sessionId: 's1' })).toEqual({ kind: 'path', href: '/session/s1' });
    expect(routeFromPushData({ type: 'motion_check', sessionId: 's1' })).toEqual({ kind: 'path', href: '/session/s1' });
    expect(routeFromPushData({ type: 'check_in', sessionId: 's1' })).toEqual({ kind: 'path', href: '/session/s1' });
  });

  it('opens watch, alert and parent screens for viewer and child pushes', () => {
    expect(routeFromPushData({ type: 'trip_started', sessionId: 's2' })).toEqual({ kind: 'path', href: '/watch/s2' });
    expect(routeFromPushData({ type: 'not_live', sessionId: 's2' })).toEqual({ kind: 'path', href: '/watch/s2' });
    expect(routeFromPushData({ type: 'sos', alertId: 'a1' })).toEqual({ kind: 'path', href: '/alert/a1' });
    expect(routeFromPushData({ type: 'geofence_leave', linkId: 'l1', alertId: 'a2' })).toEqual({ kind: 'path', href: '/ouder/l1' });
    expect(routeFromPushData({ type: 'child_arrived', alertId: 'a3' })).toEqual({ kind: 'path', href: '/alert/a3' });
    expect(routeFromPushData({ homeCheckInId: 'h1', type: 'check_in_required' })).toEqual({ kind: 'path', href: '/check-in/h1' });
  });
});

describe('tab gate', () => {
  const adult = { authLoading: false, isAuthenticated: true, profileLoading: false, ageStatus: 'adult' as const, onboardingDone: true };

  it('blocks logged-out, minor and unfinished onboarding deep links', () => {
    expect(tabGate({ ...adult, isAuthenticated: false })).toBe('welcome');
    expect(tabGateHref('welcome')).toBe('/welcome');
    expect(tabGate({ ...adult, ageStatus: 'minor' })).toBe('kind');
    expect(tabGate({ ...adult, ageStatus: 'unknown' })).toBe('age');
    expect(tabGate({ ...adult, onboardingDone: false })).toBe('onboarding');
    expect(tabGate(adult)).toBe('ok');
  });

  it('is wired into the tab layout', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toContain('tabGate(');
    expect(layout).toContain('Redirect');
  });
});

describe('trip screen PIN and duress', () => {
  it('asks for the server safety code before ending or confirming arrival', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/session/[id].tsx'), 'utf8');
    expect(src).toContain("purpose: 'arrived_safe'");
    expect(src).toContain('verifyPin');
    expect(src).toContain('endSession({ sessionId: id, ...(pin ? { pin } : {})');
    expect(src).toContain('shareRecordingScope: true');
    expect(src).toContain('onError={(e) => setErr(errorNl(e))}');
  });
});

describe('geofence cooldown', () => {
  it('blocks a second event inside five minutes and allows it after', () => {
    const now = 1_000_000;
    expect(fenceCooldownBlocks(undefined, now)).toBe(false);
    expect(fenceCooldownBlocks(now - 60_000, now)).toBe(true);
    expect(fenceCooldownBlocks(now - 6 * 60_000, now)).toBe(false);
  });
});

describe('fix copy', () => {
  it('exists in all eight languages and does not promise safety', () => {
    for (const lang of APP_LANGS) {
      const fix = (resources[lang].translation as { fix: Record<string, string> }).fix;
      expect(fix.premActivateSlow.length).toBeGreaterThan(20);
      expect(fix.duressBody).not.toMatch(/gegarandeerd veilig/i);
      expect(resources[lang].translation.ui.disc4).not.toMatch(/vraagt geen toestemming|does not ask permission|fragt keine Erlaubnis|ne demande pas l’autorisation|no pide permiso|izin istemez|لا يطلب إذن|nie prosi o zgodę/);
    }
  });
});
