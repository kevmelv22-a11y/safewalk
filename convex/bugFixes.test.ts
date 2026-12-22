/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import schema from './schema';
import { api } from './_generated/api';

const modules = import.meta.glob('./**/*.ts');

async function user(t: ReturnType<typeof convexTest>, name: string, birthYear = 1990) {
  const id = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: `${name}@test.nl` });
    await ctx.db.insert('profiles', { userId, displayName: name, defaultGraceMinutes: 5, sosCountdownSeconds: 5, onboardingDone: true, restricted: false, birthYear, birthMonth: 1 });
    await ctx.db.insert('subscriptions', { userId, tier: 'free' });
    return userId;
  });
  return { id, as: t.withIdentity({ subject: `${id}|s-${name}` }) };
}

describe('PIN bij einde reis en dwangcode', () => {
  test('met PIN weigert einde zonder code; dwangcode laat de reis open en stuurt SOS', async () => {
    const t = convexTest(schema, modules);
    const owner = await user(t, 'reiziger');
    const friend = await user(t, 'vriend');
    const token = await owner.as.mutation(api.contacts.createInvitation, {});
    await friend.as.mutation(api.contacts.respondInvitation, { token, accept: true });
    await owner.as.mutation(api.security.setPin, { pin: 'Safe12', confirmPin: 'Safe12' });
    await owner.as.mutation(api.security.setDuress, { currentPin: 'Safe12', duressPin: 'Help99', confirmPin: 'Help99' });
    const sid = await owner.as.mutation(api.sessions.start, { destination: 'Thuis', expectedArrival: Date.now() + 30 * 60_000, viewerIds: [friend.id] });
    await expect(owner.as.mutation(api.sessions.end, { sessionId: sid })).rejects.toThrow(/PIN_REQUIRED/);
    await owner.as.mutation(api.sessions.end, { sessionId: sid, pin: 'Help99' });
    const open = await t.run((ctx) => ctx.db.get(sid));
    expect(open?.endedAt).toBeUndefined();
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((a) => a.kind === 'sos' && a.userId === owner.id)).toBe(true);
    const overview = await owner.as.query(api.sessions.overview, {});
    expect(overview.mine).toBeNull();
    await owner.as.mutation(api.sessions.end, { sessionId: sid, pin: 'Safe12' });
    const closed = await t.run((ctx) => ctx.db.get(sid));
    expect(closed?.endedAt).toBeDefined();
  });
});

describe('geofence cooldown houdt een echte overgang vast', () => {
  test('tweede overgang binnen vijf minuten wijzigt lastInside niet en stuurt later alsnog', async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const parent = await user(t, 'ouder');
    const teen = await user(t, 'kind', 2012);
    const inv = await parent.as.mutation(api.childLinks.createInvite, { consentAccepted: true });
    await teen.as.mutation(api.childLinks.acceptInvite, { code: inv.code });
    const links = await parent.as.query(api.childLinks.listForParent, {});
    const linkId = links.find((l) => l.status === 'active')!.linkId;
    await parent.as.mutation(api.childLinks.setGeofence, { linkId, kind: 'home', lat: 52.37, lng: 4.89, radiusM: 150 });
    const sid = await teen.as.mutation(api.childLinks.startShare, {});
    const t0 = Date.now();
    await teen.as.mutation(api.sessions.addLocation, { sessionId: sid, clientId: 'a', lat: 52.3701, lng: 4.8901, recordedAt: t0 });
    await teen.as.mutation(api.sessions.addLocation, { sessionId: sid, clientId: 'b', lat: 52.5, lng: 5.1, recordedAt: t0 + 1000 });
    let fences = await t.run((ctx) => ctx.db.query('geofences').collect());
    expect(fences[0]?.lastInside).toBe(false);
    await teen.as.mutation(api.sessions.addLocation, { sessionId: sid, clientId: 'c', lat: 52.3701, lng: 4.8901, recordedAt: t0 + 2000 });
    fences = await t.run((ctx) => ctx.db.query('geofences').collect());
    expect(fences[0]?.lastInside).toBe(false);
    vi.setSystemTime(t0 + 6 * 60_000);
    await teen.as.mutation(api.sessions.addLocation, { sessionId: sid, clientId: 'd', lat: 52.3701, lng: 4.8901, recordedAt: Date.now() });
    fences = await t.run((ctx) => ctx.db.query('geofences').collect());
    expect(fences[0]?.lastInside).toBe(true);
    const alerts = await t.run((ctx) => ctx.db.query('alerts').collect());
    expect(alerts.some((a) => a.kind === 'geofence_enter')).toBe(true);
    vi.useRealTimers();
  });
});

describe('RevenueCat REFUND en REVOKE', () => {
  const ev = (userId: string, type: string, id: string) => ({ event: { id, type, app_user_id: userId, entitlement_ids: ['premium'], expiration_at_ms: Date.now() + 30 * 24 * 3600_000 } });
  const post = (t: Awaited<ReturnType<typeof convexTest>>, body: unknown) =>
    t.fetch('/revenuecat/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-secret' }, body: JSON.stringify(body) });
  beforeEach(() => { process.env.REVENUECAT_WEBHOOK_SECRET = 'test-secret'; });
  afterEach(() => { delete process.env.REVENUECAT_WEBHOOK_SECRET; });

  test('REFUND en REVOKE zetten Premium meteen terug naar gratis', async () => {
    const t = convexTest(schema, modules);
    const owner = await user(t, 'koper');
    expect((await post(t, ev(owner.id, 'INITIAL_PURCHASE', 'p1'))).status).toBe(200);
    expect((await owner.as.query(api.billing.status, {}))!.premium).toBe(true);
    expect((await post(t, ev(owner.id, 'REFUND', 'p2'))).status).toBe(200);
    expect((await owner.as.query(api.billing.status, {}))!.premium).toBe(false);
    expect((await post(t, ev(owner.id, 'INITIAL_PURCHASE', 'p3'))).status).toBe(200);
    expect((await owner.as.query(api.billing.status, {}))!.storePremium).toBe(true);
    expect((await post(t, ev(owner.id, 'REVOKE', 'p4'))).status).toBe(200);
    expect((await owner.as.query(api.billing.status, {}))!.storePremium).toBe(false);
  });
});
