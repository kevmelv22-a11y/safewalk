/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import schema from './schema';
import { api, internal } from './_generated/api';
import { tripState } from './trackPage';
import { isValidSafetyCode } from './safetyCode';
import { _test } from './security';

const modules = import.meta.glob('./**/*.ts');

async function user(t: ReturnType<typeof convexTest>, name: string) {
  const id = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: `${name}@test.nl` });
    await ctx.db.insert('profiles', { userId, displayName: name, defaultGraceMinutes: 5, sosCountdownSeconds: 5, onboardingDone: true, restricted: false, birthYear: 1990, birthMonth: 1 });
    await ctx.db.insert('subscriptions', { userId, tier: 'free' });
    return userId;
  });
  return { id, as: t.withIdentity({ subject: `${id}|s-${name}` }) };
}

describe('veiligheids-PIN', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  test('setPin hasht PIN; me/pinStatus lekken geen hash', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await a.as.mutation(api.security.setPin, { pin: '123456', confirmPin: '123456' });
    const st = await a.as.query(api.security.pinStatus, {});
    expect(st?.pinSet).toBe(true);
    const me = await a.as.query(api.profiles.me, {});
    expect(me?.pinSet).toBe(true);
    expect((me as { pinHash?: string }).pinHash).toBeUndefined();
    const raw = await t.run(async (ctx) => ctx.db.query('profiles').collect());
    expect(raw[0].pinHash).toMatch(/^[0-9a-f]{64}$/);
    expect(raw[0].pinSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(raw[0].pinHash).not.toContain('123456');
  });

  test('verkeerde PIN: generieke fout + stil alarm naar contacten met verse locatie', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: '654321', confirmPin: '654321' });
    const now = Date.now();
    const wrong = await a.as.mutation(api.security.verifyPin, {
      pin: '000000', purpose: 'unlock_danger',
      locationConsent: true, lat: 52.37, lng: 4.89, accuracyM: 10, locationAt: now,
    });
    expect(wrong).toEqual({ ok: false, reason: 'wrong' });
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((x) => x.kind === 'wrong_pin' && x.lat === 52.37)).toBe(true);
    const pushes = await t.run((ctx) => ctx.db.query('pushMessages').collect());
    const wp = pushes.find((p) => p.kind === 'wrong_pin' && p.recipientId === b.id);
    expect(wp).toBeTruthy();
    expect(wp!.body.startsWith('Er is een melding verstuurd met een fout wachtwoord.')).toBe(true);
    expect(wp!.body).not.toMatch(/654321|pinHash|salt/i);
  });

  test('juiste PIN unlockt incident; client succes alleen na server ok', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await a.as.mutation(api.security.setPin, { pin: '112233', confirmPin: '112233' });
    await a.as.mutation(api.security.setTorchOptIn, { optIn: true });
    const started = await a.as.mutation(api.incidents.startUnsafe, {
      clientRef: 'c1', locationConsent: false, torchRequested: true,
    });
    expect(started.incidentId).toBeTruthy();
    const bad = await a.as.mutation(api.security.verifyPin, { pin: '999999', purpose: 'unlock_danger', incidentId: started.incidentId! });
    expect(bad.ok).toBe(false);
    const ok = await a.as.mutation(api.security.verifyPin, { pin: '112233', purpose: 'unlock_danger', incidentId: started.incidentId! });
    expect(ok).toEqual({ ok: true });
    const inc = await a.as.query(api.incidents.active, {});
    expect(inc).toBeNull();
  });

  test('te korte PIN geweigerd; mismatched confirm geweigerd', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await expect(a.as.mutation(api.security.setPin, { pin: '12', confirmPin: '12' })).rejects.toThrow(/PIN_INVALID/);
    await expect(a.as.mutation(api.security.setPin, { pin: '1234', confirmPin: '1235' })).rejects.toThrow(/PIN_INVALID/);
  });

  test('alfanumeriek: set, bevestig, verify; hoofdletters anders; cijfercode blijft dezelfde hash', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    expect(isValidSafetyCode('1234')).toBe(true);
    expect(isValidSafetyCode('Ab12')).toBe(true);
    expect(isValidSafetyCode('ab12')).toBe(true);
    expect(isValidSafetyCode('1234 ')).toBe(false);
    expect(isValidSafetyCode(' 1234')).toBe(false);
    expect(isValidSafetyCode('ab c1')).toBe(false);
    expect(isValidSafetyCode('ab-c1')).toBe(false);
    expect(isValidSafetyCode('éééé')).toBe(false);
    expect(isValidSafetyCode('abc')).toBe(false);
    expect(isValidSafetyCode('Abcdefghi')).toBe(false);
    expect(_test.isValidPin('123456')).toBe(true);

    await a.as.mutation(api.security.setPin, { pin: '123456', confirmPin: '123456' });
    const numeric = await t.run(async (ctx) => (await ctx.db.query('profiles').collect())[0]);
    expect(await _test.derivePinHash('123456', numeric.pinSalt!)).toBe(numeric.pinHash);
    expect(await _test.derivePinHash('123456', numeric.pinSalt!)).not.toBe(await _test.derivePinHash('Ab12', numeric.pinSalt!));
    expect(numeric.pinHash).not.toContain('123456');

    await a.as.mutation(api.security.setPin, { pin: 'Ab12', confirmPin: 'Ab12', currentPin: '123456' });
    await expect(a.as.mutation(api.security.setPin, { pin: 'ab12', confirmPin: 'Ab12', currentPin: 'Ab12' })).rejects.toThrow(/PIN_INVALID/);
    const wrongCase = await a.as.mutation(api.security.verifyPin, { pin: 'ab12', purpose: 'change_pin' });
    expect(wrongCase).toEqual({ ok: false, reason: 'wrong' });
    const ok = await a.as.mutation(api.security.verifyPin, { pin: 'Ab12', purpose: 'change_pin' });
    expect(ok).toEqual({ ok: true });
    const invalid = await a.as.mutation(api.security.verifyPin, { pin: 'ab c', purpose: 'unlock_danger' });
    expect(invalid).toEqual({ ok: false, reason: 'invalid' });

    const pushes = await t.run((ctx) => ctx.db.query('pushMessages').collect());
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((x) => x.kind === 'wrong_pin')).toBe(true);
    expect(JSON.stringify(pushes)).not.toContain('Ab12');
    expect(JSON.stringify(alerts)).not.toContain('Ab12');
    const raw = await t.run(async (ctx) => (await ctx.db.query('profiles').collect())[0]);
    expect(raw.pinHash).not.toContain('Ab12');
    expect(await _test.derivePinHash('Ab12', raw.pinSalt!)).toBe(raw.pinHash);
    expect(await _test.derivePinHash('ab12', raw.pinSalt!)).not.toBe(raw.pinHash);
  });

  test('letters van 8 en afgewezen lengte/tekens', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'cem');
    await a.as.mutation(api.security.setPin, { pin: 'Abcdefgh', confirmPin: 'Abcdefgh' });
    expect(await a.as.mutation(api.security.verifyPin, { pin: 'Abcdefgh', purpose: 'arrived_safe' })).toEqual({ ok: true });
    await expect(a.as.mutation(api.security.setPin, { pin: 'Abcdefghi', confirmPin: 'Abcdefghi', currentPin: 'Abcdefgh' })).rejects.toThrow(/PIN_INVALID/);
    await expect(a.as.mutation(api.security.setPin, { pin: 'ab!', confirmPin: 'ab!', currentPin: 'Abcdefgh' })).rejects.toThrow(/PIN_INVALID/);
  });
});

describe('dwangcode', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  test('instellen vereist veiligheidscode, hash lekt niet, zelfde code wordt geweigerd', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await a.as.mutation(api.security.setPin, { pin: 'Safe12', confirmPin: 'Safe12' });
    await expect(a.as.mutation(api.security.setDuress, { currentPin: 'Safe12', duressPin: 'Safe12', confirmPin: 'Safe12' })).rejects.toThrow(/DURESS_SAME_AS_PIN/);
    await a.as.mutation(api.security.setDuress, { currentPin: 'Safe12', duressPin: 'Help99', confirmPin: 'Help99' });
    const st = await a.as.query(api.security.pinStatus, {});
    expect(st?.duressSet).toBe(true);
    const me = await a.as.query(api.profiles.me, {});
    expect((me as { duressHash?: string; duressCloakAt?: number }).duressHash).toBeUndefined();
    expect((me as { duressCloakAt?: number }).duressCloakAt).toBeUndefined();
    expect((me as { duressSet?: boolean }).duressSet).toBe(true);
    const raw = await t.run(async (ctx) => ctx.db.query('profiles').collect());
    expect(raw[0].duressHash).toMatch(/^[0-9a-f]{64}$/);
    expect(raw[0].duressHash).not.toContain('Help99');
    await expect(a.as.mutation(api.security.setPin, { pin: 'Help99', confirmPin: 'Help99', currentPin: 'Safe12' })).rejects.toThrow(/PIN_SAME_AS_DURESS/);
  });

  test('dwangcode bij unlock: lijkt ok, stuurt SOS, geen “alarm gestopt”, incident verdwijnt voor de eigenaar', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: '1111', confirmPin: '1111' });
    await a.as.mutation(api.security.setDuress, { currentPin: '1111', duressPin: '2222', confirmPin: '2222' });
    const started = await a.as.mutation(api.incidents.startUnsafe, { clientRef: 'duress-inc', locationConsent: false, torchRequested: false });
    const now = Date.now();
    const res = await a.as.mutation(api.security.verifyPin, {
      pin: '2222', purpose: 'unlock_danger', incidentId: started.incidentId!,
      locationConsent: true, lat: 52.37, lng: 4.89, accuracyM: 8, locationAt: now,
    });
    expect(res).toEqual({ ok: true });
    expect(await a.as.query(api.incidents.active, {})).toBeNull();
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((x) => x.kind === 'sos' && x.lat === 52.37)).toBe(true);
    const pushes = await t.run((ctx) => ctx.db.query('pushMessages').collect());
    expect(pushes.some((p) => p.kind === 'sos' && p.recipientId === b.id)).toBe(true);
    expect(pushes.some((p) => p.body.includes('alarm gestopt'))).toBe(false);
    expect(JSON.stringify(pushes)).not.toMatch(/2222|duressHash|dwangcode/i);
  });

  test('dwangcode bij veilig aangekomen: SOS, reis blijft voor kijkers, verdwijnt op eigen overzicht', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: 'Abcd1', confirmPin: 'Abcd1' });
    await a.as.mutation(api.security.setDuress, { currentPin: 'Abcd1', duressPin: 'XyZ9', confirmPin: 'XyZ9' });
    const sessionId = await a.as.mutation(api.sessions.start, {
      destination: 'Huis', expectedArrival: Date.now() + 20 * 60_000, viewerIds: [b.id],
    });
    const res = await a.as.mutation(api.security.verifyPin, {
      pin: 'XyZ9', purpose: 'arrived_safe', sessionId,
      locationConsent: true, lat: 51.9, lng: 4.5, accuracyM: 12, locationAt: Date.now(),
    });
    expect(res).toEqual({ ok: true });
    const overviewA = await a.as.query(api.sessions.overview, {});
    expect(overviewA.mine).toBeNull();
    const overviewB = await b.as.query(api.sessions.overview, {});
    expect(overviewB.watching.some((s) => s._id === sessionId && s.endedAt === undefined)).toBe(true);
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((x) => x.kind === 'sos')).toBe(true);
    expect(alerts.some((x) => x.kind === 'arrived_safe')).toBe(false);
  });

  test('juiste PIN bevestigt de check-in en toont veilig aangekomen', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: 'Safe12', confirmPin: 'Safe12' });
    const sessionId = await a.as.mutation(api.sessions.start, {
      destination: 'Huis', expectedArrival: Date.now() + 20 * 60_000, viewerIds: [b.id],
    });
    expect(await a.as.mutation(api.security.verifyPin, {
      pin: 'Safe12', purpose: 'arrived_safe', sessionId, locationConsent: false,
    })).toEqual({ ok: true });
    const row = await t.run(async (ctx) => ctx.db.get(sessionId));
    const check = await t.run(async (ctx) => (await ctx.db.query('checkIns').collect()).find((c) => c.sessionId === sessionId));
    expect(row?.endedAt).toEqual(expect.any(Number));
    expect(check?.status).toBe('confirmed');
    expect(tripState(
      { status: row!.status, endedAt: row!.endedAt, expectedArrival: row!.expectedArrival, expiresAt: row!.expiresAt },
      { status: check!.status, dueAt: check!.dueAt, graceMinutes: check!.graceMinutes },
      Date.now(),
    ).state).toBe('arrived');
    await t.mutation(internal.monitor.checkDeadlines, {});
    const pushes = await t.run((ctx) => ctx.db.query('pushMessages').collect());
    expect(pushes.filter((p) => p.recipientId === a.id && p.kind === 'check_in_required')).toHaveLength(0);
  });

  test('dwangcode: cron waarschuwt de eigenaar niet dat contacten zijn gewaarschuwd', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: 'Abcd1', confirmPin: 'Abcd1' });
    await a.as.mutation(api.security.setDuress, { currentPin: 'Abcd1', duressPin: 'XyZ9', confirmPin: 'XyZ9' });
    const sessionId = await a.as.mutation(api.sessions.start, {
      destination: 'Huis', expectedArrival: Date.now() + 20 * 60_000, viewerIds: [b.id],
    });
    await a.as.mutation(api.security.verifyPin, {
      pin: 'XyZ9', purpose: 'arrived_safe', sessionId, locationConsent: false,
    });
    await t.run(async (ctx) => {
      const c = (await ctx.db.query('checkIns').collect()).find((x) => x.sessionId === sessionId);
      if (!c) throw new Error('missing check-in');
      await ctx.db.patch(c._id, { dueAt: Date.now() - 10 * 60_000, graceMinutes: 1 });
    });
    await t.mutation(internal.monitor.checkDeadlines, {});
    const pushes = await t.run((ctx) => ctx.db.query('pushMessages').collect());
    expect(pushes.filter((p) => p.recipientId === a.id && p.kind === 'check_in_required')).toHaveLength(0);
    const overviewB = await b.as.query(api.sessions.overview, {});
    expect(overviewB.watching.some((s) => s._id === sessionId && s.endedAt === undefined)).toBe(true);
  });
});
