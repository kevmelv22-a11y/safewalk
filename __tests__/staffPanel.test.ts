import fs from 'fs';
import path from 'path';
import { extendWindow, grantWindow, STAFF_DURATIONS, STAFF_MAX_MS } from '../convex/staffDuration';
import { resources } from '../src/i18n';
import { APP_LANGS } from '../src/i18n/languages';
import {
  STAFF_DURATION_IDS, STAFF_PANEL_MAX_MS, acceptedCustomEnd, durationLabelKey, grantStatusKey, logActionKey,
  parseStaffEndInput, planKey, planTone, roleKey, sensitiveKeys, showStaffEntry, staffDataEnabled, staffErrorKey,
  staffGate, staffPreviewModel, staffRoleAction, visibleGrants,
} from '../src/lib/staffPanel';

const ROOT = path.join(__dirname, '..');

describe('staff panel visibility', () => {
  it('hides the settings entry unless the server says staff', () => {
    expect(showStaffEntry(undefined)).toBe(false);
    expect(showStaffEntry(null)).toBe(false);
    expect(showStaffEntry({ staff: false, admin: false })).toBe(false);
    expect(showStaffEntry({ staff: false, admin: true })).toBe(false);
    expect(showStaffEntry({ staff: true, admin: false })).toBe(true);
    expect(showStaffEntry({ staff: true, admin: true })).toBe(true);
  });

  it('denies the screen and blocks staff queries for everyone else', () => {
    expect(staffGate(undefined)).toBe('loading');
    expect(staffDataEnabled('loading')).toBe(false);
    expect(staffGate(null)).toBe('denied');
    expect(staffGate({ staff: false, admin: false })).toBe('denied');
    expect(staffDataEnabled('denied')).toBe(false);
    expect(staffGate({ staff: true, admin: false })).toBe('staff');
    expect(staffDataEnabled('staff')).toBe(true);
    expect(staffGate({ staff: true, admin: true })).toBe('admin');
    expect(staffDataEnabled('admin')).toBe(true);
  });

  it('keeps the settings card and the data queries behind those helpers', () => {
    const settings = fs.readFileSync(path.join(ROOT, 'app/(tabs)/settings/index.tsx'), 'utf8');
    const route = fs.readFileSync(path.join(ROOT, 'app/(tabs)/settings/staff.tsx'), 'utf8');
    expect(settings).toContain('showStaffEntry(staffWho)');
    expect(settings).not.toMatch(/>\s*Staffpanel\s*</);
    expect(route.indexOf('StaffDenied')).toBeLessThan(route.indexOf('api.staff.users'));
    expect(route.indexOf('staffDataEnabled')).toBeLessThan(route.indexOf('api.staff.users'));
    expect(route.indexOf('api.staff.grants')).toBeGreaterThan(route.indexOf('StaffDenied'));
    expect(route.indexOf('api.staff.log')).toBeGreaterThan(route.indexOf('StaffDenied'));
  });
});

describe('staff panel actions', () => {
  const free = { storeActive: false, staffActive: false, referralUntil: null };

  it('labels plan, role and gift status without store data leaking into a gift', () => {
    expect(planKey(free)).toBe('staff.planFree');
    expect(planTone(free)).toBe('free');
    expect(planKey({ ...free, storeActive: true })).toBe('staff.planPaid');
    expect(planTone({ ...free, storeActive: true, staffActive: true })).toBe('paid');
    expect(planKey({ ...free, storeActive: true, staffActive: true })).toBe('staff.planPaidGift');
    expect(planKey({ ...free, staffActive: true })).toBe('staff.planGift');
    expect(planKey({ ...free, referralUntil: 10 })).toBe('staff.planReferral');
    expect(roleKey('user')).toBe('staff.roleUser');
    expect(roleKey('staff')).toBe('staff.roleStaff');
    expect(roleKey('admin')).toBe('staff.roleAdmin');
    expect(grantStatusKey({ active: true, revokedAt: null })).toBe('staff.statusActive');
    expect(grantStatusKey({ active: false, revokedAt: 5 })).toBe('staff.statusRevoked');
    expect(grantStatusKey({ active: false, revokedAt: null })).toBe('staff.statusExpired');
    expect(logActionKey({ action: 'grant', reason: null })).toBe('staff.actionGrant');
    expect(logActionKey({ action: 'extend', reason: null })).toBe('staff.actionExtend');
    expect(logActionKey({ action: 'revoke', reason: 'manual' })).toBe('staff.actionRevoke');
    expect(logActionKey({ action: 'revoke', reason: 'replaced' })).toBe('staff.actionReplaced');
    expect(visibleGrants([{ active: true }, { active: false }], true)).toEqual([{ active: true }]);
    expect(visibleGrants([{ active: false }], false)).toHaveLength(1);
  });

  it('lets only an admin change the staff role, and never an admin account', () => {
    expect(staffRoleAction(false, 'user')).toBeNull();
    expect(staffRoleAction(false, 'staff')).toBeNull();
    expect(staffRoleAction(true, 'user')).toBe('grant');
    expect(staffRoleAction(true, 'staff')).toBe('revoke');
    expect(staffRoleAction(true, 'admin')).toBeNull();
  });

  it('maps server errors onto copy keys', () => {
    expect(staffErrorKey({ data: 'FORBIDDEN' })).toBe('staff.errForbidden');
    expect(staffErrorKey(new Error('NOT_AUTHENTICATED'))).toBe('staff.errAuth');
    expect(staffErrorKey({ data: 'NOT_FOUND' })).toBe('staff.errNotFound');
    expect(staffErrorKey({ data: 'ALREADY_LIFETIME' })).toBe('staff.errLifetime');
    expect(staffErrorKey({ data: 'GRANT_INACTIVE' })).toBe('staff.errInactive');
    expect(staffErrorKey({ data: 'RATE_LIMITED' })).toBe('staff.errRate');
    expect(staffErrorKey({ data: 'BAD_REQUEST' })).toBe('staff.errDate');
    expect(staffErrorKey({ data: 'BAD_REQUEST' }, 'role')).toBe('staff.errRole');
    expect(staffErrorKey(new Error('nope'))).toBe('staff.errGeneric');
  });
});

describe('staff gift dates', () => {
  it('uses the same duration list and 10-year cap as the server', () => {
    expect([...STAFF_DURATION_IDS]).toEqual([...STAFF_DURATIONS]);
    expect(STAFF_PANEL_MAX_MS).toBe(STAFF_MAX_MS);
    for (const id of STAFF_DURATIONS) expect(durationLabelKey(id)).toMatch(/^staff\.duration/);
    expect(durationLabelKey('replaced')).toBe('staff.durationReplaced');
    expect(durationLabelKey('revoke')).toBe('staff.durationRevoke');
    expect(durationLabelKey('nope')).toBeNull();
  });

  it('accepts a future end date the same way the server does', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(parseStaffEndInput('')).toBeNull();
    expect(parseStaffEndInput('2026-02-31')).toBeNull();
    expect(parseStaffEndInput('15-06-2026')).toBeNull();
    const raw = '2026-06-15';
    const ms = parseStaffEndInput(raw);
    expect(ms).toEqual(expect.any(Number));
    expect(acceptedCustomEnd(raw, now, now)).toBe(ms);
    expect(grantWindow(now, 'custom', ms!)).toEqual({ lifetime: false, expiresAt: ms });
    expect(acceptedCustomEnd('2020-01-01', now, now)).toBeNull();
    expect(grantWindow(now, 'custom', parseStaffEndInput('2020-01-01')!)).toEqual({ error: 'BAD_REQUEST' });
  });

  it('requires an extension to land after the current end', () => {
    const now = Date.UTC(2026, 5, 1);
    const currentEnd = parseStaffEndInput('2026-08-01')!;
    const tooSoon = parseStaffEndInput('2026-07-01')!;
    expect(acceptedCustomEnd('2026-07-01', now, currentEnd)).toBeNull();
    expect(extendWindow(now, { lifetime: false, expiresAt: currentEnd }, 'custom', tooSoon)).toEqual({ error: 'BAD_REQUEST' });
    const later = parseStaffEndInput('2026-09-01')!;
    expect(acceptedCustomEnd('2026-09-01', now, currentEnd)).toBe(later);
    expect(extendWindow(now, { lifetime: false, expiresAt: currentEnd }, 'custom', later)).toEqual({ lifetime: false, expiresAt: later });
    expect(extendWindow(now, { lifetime: true }, '1m')).toEqual({ error: 'ALREADY_LIFETIME' });
  });
});

describe('staff panel copy', () => {
  const nl = resources.nl.translation.staff;

  it('has the denial and entry strings in all eight languages', () => {
    expect(nl.deniedBody.length).toBeGreaterThan(20);
    expect(nl.entryHint.length).toBeGreaterThan(20);
    expect(nl.confirmKeepPaid).toMatch(/App Store/);
    expect(resources.nl.translation.screens.staff.length).toBeGreaterThan(3);
    for (const lang of APP_LANGS) {
      const staff = resources[lang].translation.staff;
      expect(Object.keys(staff).sort()).toEqual(Object.keys(nl).sort());
      expect(resources[lang].translation.screens.staff.length).toBeGreaterThan(3);
      expect(staff.deniedBody).not.toMatch(/gegarandeerd veilig/i);
      if (lang === 'nl') continue;
      expect(staff.deniedBody).not.toBe(nl.deniedBody);
      expect(staff.entryHint).not.toBe(nl.entryHint);
      expect(staff.confirmGrant).not.toBe(nl.confirmGrant);
      expect(staff.intro).not.toBe(nl.intro);
      expect(resources[lang].translation.screens.staff).not.toBe(resources.nl.translation.screens.staff);
    }
  });
});

describe('staff preview fixture', () => {
  it('shows plan, role and dates and carries no locations, codes or tokens', () => {
    const model = staffPreviewModel(1_700_000_000_000);
    expect(model.users.map((user) => user.role).sort()).toEqual(['staff', 'user', 'user']);
    expect(model.users.some((user) => user.storeActive)).toBe(true);
    expect(model.users.some((user) => user.staffActive)).toBe(true);
    expect(model.grants.some((gift) => gift.active)).toBe(true);
    expect(model.log.map((row) => row.action)).toEqual(['grant', 'revoke']);
    expect(sensitiveKeys(model)).toEqual([]);
  });
});
