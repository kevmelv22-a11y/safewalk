import { convexTest } from 'convex-test';
import { describe, expect, test } from 'vitest';
import { api, internal } from './_generated/api';
import schema from './schema';
import { extendWindow, grantWindow } from './staffDuration';

const modules = import.meta.glob('./**/*.ts');
const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const mk = async (name: string, email = `${name}@test.nl`) => {
    const id = await t.run(async (ctx) => {
      const userId = await ctx.db.insert('users', { name, email });
      await ctx.db.insert('profiles', {
        userId, displayName: name, defaultGraceMinutes: 5, sosCountdownSeconds: 5,
        onboardingDone: true, restricted: false, birthYear: 1990, birthMonth: 1,
        pinHash: `pin-secret-${name}`, pinSalt: `pin-salt-${name}`,
        duressHash: `duress-secret-${name}`, duressSalt: `duress-salt-${name}`,
      });
      await ctx.db.insert('subscriptions', { userId, tier: 'free' });
      return userId;
    });
    return { id, email, as: t.withIdentity({ subject: `${id}|session-${name}` }) };
  };
  const [member, admin, target, stranger] = await Promise.all([
    mk('member', 'member@test.nl'),
    mk('admin', 'admin@test.nl'),
    mk('Noor Bakker', 'noor@test.nl'),
    mk('stranger', 'stranger@test.nl'),
  ]);
  await t.run((ctx) => ctx.db.insert('admins', { userId: admin.id }));
  await t.run((ctx) => ctx.db.insert('staff', { userId: member.id }));
  return { t, member, admin, target, stranger };
}

describe('staffduur', () => {
  test('zeven dagen, levenslang en een datum in het verleden', () => {
    const now = 1_700_000_000_000;
    const week = grantWindow(now, '7d');
    expect(week).toEqual({ lifetime: false, expiresAt: now + 7 * DAY });
    expect(grantWindow(now, 'lifetime')).toEqual({ lifetime: true });
    expect(grantWindow(now, 'custom', now - 1)).toEqual({ error: 'BAD_REQUEST' });
    expect(extendWindow(now, { lifetime: true }, '7d')).toEqual({ error: 'ALREADY_LIFETIME' });
    const extended = extendWindow(now, { lifetime: false, expiresAt: now + DAY }, '7d');
    expect(extended).toEqual({ lifetime: false, expiresAt: now + DAY + 7 * DAY });
  });
});

describe('staffpanel', () => {
  test('anoniem en gewone gebruiker worden geweigerd', async () => {
    const { t, stranger } = await setup();
    await expect(t.query(api.staff.users, {})).rejects.toThrow(/NOT_AUTHENTICATED/);
    await expect(t.mutation(api.staff.grant, { userId: stranger.id, tier: 'premium', duration: '7d' })).rejects.toThrow(/NOT_AUTHENTICATED/);
    for (const fn of [api.staff.users, api.staff.grants, api.staff.log]) {
      await expect(stranger.as.query(fn, {})).rejects.toThrow(/FORBIDDEN/);
    }
    await expect(stranger.as.mutation(api.staff.grant, { userId: stranger.id, tier: 'premium', duration: '7d' })).rejects.toThrow(/FORBIDDEN/);
    await expect(stranger.as.mutation(api.admin.setStaff, { userId: stranger.id, enabled: true })).rejects.toThrow(/FORBIDDEN/);
    await expect(stranger.as.query(api.admin.users, {})).rejects.toThrow(/FORBIDDEN/);
  });

  test('staff zoekt op naam en e-mail en ziet geen codes', async () => {
    const { member, target } = await setup();
    const byName = await member.as.query(api.staff.users, { search: 'noor' });
    expect(byName.map((u) => u.email)).toEqual(['noor@test.nl']);
    const byEmail = await member.as.query(api.staff.users, { search: 'NOOR@test.nl' });
    expect(byEmail[0]?.userId).toBe(target.id);
    expect(byEmail[0]?.role).toBe('user');
    expect(byEmail[0]?.storeActive).toBe(false);
    expect(byEmail[0]?.staffActive).toBe(false);
    expect(byEmail[0]?.createdAt).toBeGreaterThan(0);
    const dump = JSON.stringify(byEmail);
    expect(dump).not.toContain('pin-secret');
    expect(dump).not.toContain('duress-secret');
    expect(dump).not.toContain('pinHash');
    expect(dump).not.toContain('duressHash');
    const me = await member.as.query(api.staff.whoami, {});
    expect(me).toEqual({ admin: false, staff: true });
  });

  test('weggeven, verlengen, intrekken, log en terugval na afloop', async () => {
    const { t, member, target } = await setup();
    const granted = await member.as.mutation(api.staff.grant, {
      userId: target.id, tier: 'premium', duration: '7d', note: '  Tester  ',
    });
    expect(granted.lifetime).toBe(false);
    expect(granted.expiresAt! - Date.now()).toBeGreaterThan(7 * DAY - 10_000);
    expect(granted.expiresAt! - Date.now()).toBeLessThanOrEqual(7 * DAY);
    let status = await target.as.query(api.billing.status, {});
    expect(status!.premium).toBe(true);
    expect(status!.storePremium).toBe(false);
    expect(status!.staffGranted).toBe(true);
    expect(status!.staffGrantLifetime).toBe(false);
    expect((await target.as.query(api.profiles.me, {}))!.premium).toBe(true);
    await target.as.mutation(api.profiles.update, { defaultGraceMinutes: 10 });

    const extended = await member.as.mutation(api.staff.extend, { grantId: granted.grantId, duration: '1m' });
    expect(extended.expiresAt! - Date.now()).toBeGreaterThan(7 * DAY + 30 * DAY - 10_000);

    const rows = await member.as.query(api.staff.grants, {});
    expect(rows.some((g) => g.id === granted.grantId && g.active && g.note === 'Tester' && g.grantedByName === 'member')).toBe(true);

    await member.as.mutation(api.staff.revoke, { grantId: granted.grantId });
    status = await target.as.query(api.billing.status, {});
    expect(status!.premium).toBe(false);
    expect(status!.staffGranted).toBe(false);
    await expect(target.as.mutation(api.profiles.update, { defaultGraceMinutes: 15 })).rejects.toThrow(/PREMIUM_REQUIRED/);
    await expect(member.as.mutation(api.staff.extend, { grantId: granted.grantId, duration: '7d' })).rejects.toThrow(/GRANT_INACTIVE/);

    const log = await member.as.query(api.staff.log, {});
    const actions = log.map((row) => row.action);
    expect(actions).toContain('grant');
    expect(actions).toContain('extend');
    expect(actions).toContain('revoke');
    const grantRow = log.find((row) => row.action === 'grant');
    expect(grantRow?.targetUserId).toBe(target.id);
    expect(grantRow?.tier).toBe('premium');
    expect(grantRow?.duration).toBe('7d');
    expect(grantRow?.note).toBe('Tester');
    expect(grantRow?.actorName).toBe('member');
    expect(JSON.stringify(log)).not.toContain('pin-secret');

    const again = await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: 'lifetime', note: 'Cadeau' });
    expect(again.lifetime).toBe(true);
    expect((await target.as.query(api.billing.status, {}))!.staffGrantLifetime).toBe(true);
    expect((await target.as.query(api.billing.status, {}))!.premium).toBe(true);
    await expect(member.as.mutation(api.staff.extend, { grantId: again.grantId, duration: '7d' })).rejects.toThrow(/ALREADY_LIFETIME/);
    await t.run(async (ctx) => {
      const g = await ctx.db.get(again.grantId);
      if (!g) throw new Error('missing');
      await ctx.db.patch(g._id, { lifetime: false, expiresAt: Date.now() - 1000 });
    });
    expect((await target.as.query(api.billing.status, {}))!.premium).toBe(false);
    expect((await target.as.query(api.billing.status, {}))!.staffGranted).toBe(false);
  });

  test('betaald abonnement blijft staan naast een staff-gift', async () => {
    const { t, member, target } = await setup();
    const until = Date.now() + 20 * DAY;
    await t.run(async (ctx) => {
      const sub = (await ctx.db.query('subscriptions').withIndex('by_user', (q) => q.eq('userId', target.id)).first())!;
      await ctx.db.patch(sub._id, { tier: 'premium', expiresAt: until, provider: 'revenuecat' });
    });
    const granted = await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: '7d', note: 'Compensatie' });
    let status = await target.as.query(api.billing.status, {});
    expect(status!.premium).toBe(true);
    expect(status!.storePremium).toBe(true);
    expect(status!.staffGranted).toBe(true);
    expect(status!.expiresAt).toBe(until);
    await member.as.mutation(api.staff.revoke, { grantId: granted.grantId });
    status = await target.as.query(api.billing.status, {});
    expect(status!.storePremium).toBe(true);
    expect(status!.staffGranted).toBe(false);
    expect(status!.premium).toBe(true);
    expect(status!.expiresAt).toBe(until);
    await t.run(async (ctx) => {
      const sub = (await ctx.db.query('subscriptions').withIndex('by_user', (q) => q.eq('userId', target.id)).first())!;
      await ctx.db.patch(sub._id, { tier: 'free', expiresAt: undefined, provider: 'revenuecat' });
    });
    const second = await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: 'custom', customExpiresAt: Date.now() + 3 * DAY });
    expect((await target.as.query(api.billing.status, {}))!.premium).toBe(true);
    expect((await target.as.query(api.billing.status, {}))!.storePremium).toBe(false);
    await member.as.mutation(api.staff.revoke, { grantId: second.grantId });
    expect((await target.as.query(api.billing.status, {}))!.premium).toBe(false);
    await expect(member.as.mutation(api.staff.grant, {
      userId: target.id, tier: 'premium', duration: 'custom', customExpiresAt: Date.now() - DAY,
    })).rejects.toThrow(/BAD_REQUEST/);
  });

  test('beheerder mag weggeven; staff mag geen beheer en geen rollen zetten', async () => {
    const { t, member, admin, target, stranger } = await setup();
    await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: '7d' });
    await expect(member.as.query(api.admin.users, {})).rejects.toThrow(/FORBIDDEN/);
    await expect(member.as.mutation(api.admin.setStaff, { userId: stranger.id, enabled: true })).rejects.toThrow(/FORBIDDEN/);
    expect((await admin.as.query(api.staff.whoami, {}))).toEqual({ admin: true, staff: true });
    const byAdmin = await admin.as.mutation(api.staff.grant, { userId: stranger.id, tier: 'premium', duration: '1y', note: 'Cadeau' });
    expect((await stranger.as.query(api.billing.status, {}))!.premium).toBe(true);
    await admin.as.mutation(api.admin.setStaff, { userId: target.id, enabled: true });
    expect((await target.as.query(api.staff.whoami, {}))!.staff).toBe(true);
    await expect(admin.as.mutation(api.admin.setStaff, { userId: admin.id, enabled: false })).rejects.toThrow(/BAD_REQUEST/);
    await t.mutation(internal.admin.grantStaff, { email: 'stranger@test.nl' });
    expect((await stranger.as.query(api.staff.whoami, {}))!.staff).toBe(true);
    await t.mutation(internal.admin.grantStaff, { email: 'stranger@test.nl', revoke: true });
    expect((await stranger.as.query(api.staff.whoami, {}))!.staff).toBe(false);
    await expect(stranger.as.mutation(api.staff.revoke, { grantId: byAdmin.grantId })).rejects.toThrow(/FORBIDDEN/);
    await t.mutation(internal.admin.grantAdmin, { email: 'member@test.nl' });
    expect((await member.as.query(api.admin.amIAdmin, {}))).toBe(true);
  });

  test('vervangen trekt het vorige cadeau in; account wissen ruimt de gift op', async () => {
    const { t, member, target } = await setup();
    const first = await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: '7d' });
    const second = await member.as.mutation(api.staff.grant, { userId: target.id, tier: 'premium', duration: '3m', note: 'Verlenging' });
    const rows = await member.as.query(api.staff.grants, {});
    expect(rows.find((g) => g.id === first.grantId)?.active).toBe(false);
    expect(rows.find((g) => g.id === second.grantId)?.active).toBe(true);
    expect((await member.as.query(api.staff.log, {})).some((row) => row.action === 'revoke' && row.reason === 'replaced')).toBe(true);
    await target.as.mutation(api.account.deleteAccount, { confirm: 'VERWIJDER' });
    const left = await t.run(async (ctx) => ({
      grants: (await ctx.db.query('staffGrants').collect()).filter((g) => g.userId === target.id),
      audit: (await ctx.db.query('staffAudit').collect()).filter((g) => g.targetUserId === target.id),
    }));
    expect(left.grants).toHaveLength(0);
    expect(left.audit).toHaveLength(0);
  });
});
