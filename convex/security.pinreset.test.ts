/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';
import { Scrypt } from 'lucia';
import schema from './schema';
import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { _test } from './security';

const modules = import.meta.glob('./**/*.ts');
const PASS = 'wachtwoord-test-1';

async function user(t: ReturnType<typeof convexTest>, name: string) {
  const id = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: `${name}@test.nl` });
    await ctx.db.insert('profiles', {
      userId, displayName: name, defaultGraceMinutes: 5, sosCountdownSeconds: 5,
      onboardingDone: true, restricted: false, birthYear: 1990, birthMonth: 1,
    });
    await ctx.db.insert('subscriptions', { userId, tier: 'free' });
    return userId;
  });
  return { id, as: t.withIdentity({ subject: `${id}|s-${name}` }) };
}

async function passwordAccount(t: ReturnType<typeof convexTest>, userId: Id<'users'>, email: string) {
  const secret = await new Scrypt().hash(PASS);
  await t.run(async (ctx) => {
    await ctx.db.insert('authAccounts', { userId, provider: 'password', providerAccountId: email, secret });
  });
}

async function confirm(as: { mutation: ReturnType<typeof convexTest>['mutation'] }) {
  const res = await as.mutation(api.security.confirmPasswordReauth, { password: PASS });
  expect(res).toEqual({ ok: true });
}

describe('reauthFresh', () => {
  test('alleen een venster van een paar minuten', () => {
    const now = 1_000_000;
    expect(_test.reauthFresh(undefined, now)).toBe(false);
    expect(_test.reauthFresh(now, now)).toBe(true);
    expect(_test.reauthFresh(now - _test.PIN_REAUTH_MS, now)).toBe(true);
    expect(_test.reauthFresh(now - _test.PIN_REAUTH_MS - 1, now)).toBe(false);
    expect(_test.reauthFresh(now + 4_000, now)).toBe(true);
    expect(_test.reauthFresh(now + 6_000, now)).toBe(false);
  });
});

describe('vergeten veiligheidscode', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 })));
  });
  afterEach(() => vi.unstubAllGlobals());

  test('zonder verse accountbevestiging geen reset', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    await a.as.mutation(api.security.setPin, { pin: 'Ab12', confirmPin: 'Ab12' });
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Cd34', confirmPin: 'Cd34' })).rejects.toThrow(/REAUTH_REQUIRED/);
    await t.run(async (ctx) => {
      const p = (await ctx.db.query('profiles').first())!;
      await ctx.db.patch(p._id, { pinReauthAt: Date.now() - 10 * 60_000 });
    });
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Cd34', confirmPin: 'Cd34' })).rejects.toThrow(/REAUTH_STALE/);
    const raw = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!;
    expect(await _test.derivePinHash('Ab12', raw.pinSalt!)).toBe(raw.pinHash);
    expect(await a.as.mutation(api.security.confirmPasswordReauth, { password: 'fout-wachtwoord' })).toEqual({ ok: false });
    const stillOld = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!.pinReauthAt!;
    expect(Date.now() - stillOld).toBeGreaterThan(_test.PIN_REAUTH_MS);
  });

  test('verkeerd wachtwoord telt mee voor de limiet', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    for (let i = 0; i < 5; i++) {
      expect(await a.as.mutation(api.security.confirmPasswordReauth, { password: 'fout-wachtwoord' })).toEqual({ ok: false });
    }
    await expect(a.as.mutation(api.security.confirmPasswordReauth, { password: PASS })).rejects.toThrow(/RATE_LIMITED/);
  });

  test('geblokkeerd tijdens alarm en tijdens een lopende reis', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    await a.as.mutation(api.security.setPin, { pin: 'Ab12', confirmPin: 'Ab12' });
    await confirm(a.as);
    const before = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!;
    await a.as.mutation(api.incidents.startUnsafe, { clientRef: 'c-reset', locationConsent: false, torchRequested: false });
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Cd34', confirmPin: 'Cd34' })).rejects.toThrow(/PIN_RESET_BLOCKED/);
    const inc = await a.as.query(api.incidents.active, {});
    expect(inc?.status).toBe('active');
    const mid = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!;
    expect(mid.pinHash).toBe(before.pinHash);
    await t.run(async (ctx) => {
      const open = await ctx.db.query('incidents').collect();
      for (const row of open) await ctx.db.patch(row._id, { status: 'resolved', resolvedAt: Date.now() });
      await ctx.db.insert('sessions', {
        userId: a.id, destinationLabel: 'thuis', expectedArrival: Date.now() + 60_000,
        status: 'active', expiresAt: Date.now() + 60_000,
      });
    });
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Cd34', confirmPin: 'Cd34' })).rejects.toThrow(/PIN_RESET_BLOCKED/);
    const trip = (await t.run(async (ctx) => ctx.db.query('sessions').first()))!;
    expect(trip.status).toBe('active');
    expect(trip.endedAt).toBeUndefined();
    expect((await t.run(async (ctx) => ctx.db.query('profiles').first()))!.pinHash).toBe(before.pinHash);
  });

  test('reset wist dwangcode, bewaart alleen een hash, en is eenmalig', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    await a.as.mutation(api.security.setPin, { pin: 'Safe12', confirmPin: 'Safe12' });
    await a.as.mutation(api.security.setDuress, { currentPin: 'Safe12', duressPin: 'Help99', confirmPin: 'Help99' });
    await confirm(a.as);
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'no', confirmPin: 'no' })).rejects.toThrow(/PIN_INVALID/);
    const res = await a.as.mutation(api.security.resetForgottenPin, { pin: 'New123', confirmPin: 'New123', notifyContacts: false });
    expect(res).toEqual({ ok: true, duressCleared: true, notified: false });
    const raw = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!;
    expect(raw.pinHash).toMatch(/^[0-9a-f]{64}$/);
    expect(raw.pinSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(raw.pinHash).not.toContain('New123');
    expect(raw.duressHash).toBeUndefined();
    expect(raw.duressSalt).toBeUndefined();
    expect(raw.duressSetAt).toBeUndefined();
    expect(raw.pinReauthAt).toBeUndefined();
    expect(await _test.derivePinHash('New123', raw.pinSalt!)).toBe(raw.pinHash);
    expect(await _test.derivePinHash('Safe12', raw.pinSalt!)).not.toBe(raw.pinHash);
    expect(await _test.derivePinHash('Help99', raw.pinSalt!)).not.toBe(raw.pinHash);
    const dumped = JSON.stringify(raw);
    expect(dumped).not.toContain('New123');
    expect(dumped).not.toContain('Safe12');
    expect(dumped).not.toContain('Help99');
    expect(dumped).not.toContain(PASS);
    const me = await a.as.query(api.profiles.me, {});
    expect((me as { pinHash?: string }).pinHash).toBeUndefined();
    expect((me as { duressHash?: string }).duressHash).toBeUndefined();
    expect(JSON.stringify(me)).not.toContain('New123');
    const gate = await a.as.query(api.security.pinResetGate, {});
    expect(gate?.pinSet).toBe(true);
    expect(gate?.reauthFresh).toBe(false);
    expect(JSON.stringify(gate)).not.toMatch(/New123|pinHash|secret/i);
    const logs = await t.run(async (ctx) => ctx.db.query('auditLogs').collect());
    const audit = logs.find((l) => l.action === 'security.pin_reset');
    expect(audit?.meta).toEqual({ notifyContacts: false, duressCleared: true });
    expect(JSON.stringify(audit)).not.toMatch(/New123|Help99|pinHash|salt/i);
    expect(await t.run(async (ctx) => ctx.db.query('pushMessages').collect())).toEqual([]);
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Zz99', confirmPin: 'Zz99' })).rejects.toThrow(/REAUTH_REQUIRED/);
  });

  test('te veel resets worden geweigerd', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    await a.as.mutation(api.security.setPin, { pin: 'Ab12', confirmPin: 'Ab12' });
    for (const pin of ['Aa10', 'Aa11', 'Aa12']) {
      await confirm(a.as);
      await a.as.mutation(api.security.resetForgottenPin, { pin, confirmPin: pin, notifyContacts: false });
    }
    await confirm(a.as);
    await expect(a.as.mutation(api.security.resetForgottenPin, { pin: 'Aa13', confirmPin: 'Aa13' })).rejects.toThrow(/RATE_LIMITED/);
    const raw = (await t.run(async (ctx) => ctx.db.query('profiles').first()))!;
    expect(await _test.derivePinHash('Aa12', raw.pinSalt!)).toBe(raw.pinHash);
    expect(raw.pinHash).not.toContain('Aa13');
  });

  test('melding in de wachtrij bevat de code niet en wordt in de test niet verzonden', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    const b = await user(t, 'bram');
    await passwordAccount(t, a.id, 'anna@test.nl');
    const token = await a.as.mutation(api.contacts.createInvitation, {});
    await b.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await a.as.mutation(api.security.setPin, { pin: 'Nm38ab', confirmPin: 'Nm38ab' });
    await confirm(a.as);
    const res = await a.as.mutation(api.security.resetForgottenPin, { pin: 'Qp55zz', confirmPin: 'Qp55zz' });
    expect(res.notified).toBe(true);
    const pushes = await t.run(async (ctx) => ctx.db.query('pushMessages').collect());
    expect(pushes).toHaveLength(1);
    expect(pushes[0].kind).toBe('pin_reset');
    expect(pushes[0].status).toBe('queued');
    expect(pushes[0].recipientId).toBe(b.id);
    const blob = JSON.stringify(pushes[0]);
    expect(blob).not.toContain('Qp55zz');
    expect(blob).not.toContain('Nm38ab');
    expect(blob).not.toMatch(/pinHash|duress/i);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  test('Google-aanmelding moet vers zijn; een wachtwoordaccount kan die weg niet gebruiken', async () => {
    const t = convexTest(schema, modules);
    const a = await user(t, 'anna');
    await passwordAccount(t, a.id, 'anna@test.nl');
    await expect(a.as.mutation(api.security.confirmSocialReauth, {})).rejects.toThrow(/REAUTH_PASSWORD/);
    const g = await user(t, 'gina');
    const sessionId = await t.run(async (ctx) => {
      await ctx.db.insert('authAccounts', { userId: g.id, provider: 'google', providerAccountId: 'google-gina' });
      return await ctx.db.insert('authSessions', { userId: g.id, expirationTime: Date.now() + 60 * 60_000 });
    });
    await expect(g.as.mutation(api.security.confirmSocialReauth, {})).rejects.toThrow(/REAUTH_REQUIRED/);
    await g.as.mutation(api.security.setPin, { pin: 'Gg12', confirmPin: 'Gg12' });
    const fresh = t.withIdentity({ subject: `${g.id}|${sessionId}` });
    expect(await fresh.mutation(api.security.confirmSocialReauth, {})).toEqual({ ok: true });
    await fresh.mutation(api.security.resetForgottenPin, { pin: 'Hh34', confirmPin: 'Hh34', notifyContacts: false });
    const raw = (await t.run(async (ctx) => ctx.db.query('profiles').collect())).find((p) => p.userId === g.id)!;
    expect(await _test.derivePinHash('Hh34', raw.pinSalt!)).toBe(raw.pinHash);
    expect(JSON.stringify(raw)).not.toContain('Hh34');
  });

  test('zonder sessie faalt reset', async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.security.resetForgottenPin, { pin: 'Ab12', confirmPin: 'Ab12' })).rejects.toThrow();
    await expect(t.mutation(api.security.confirmPasswordReauth, { password: PASS })).rejects.toThrow();
  });
});
