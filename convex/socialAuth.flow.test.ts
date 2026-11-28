/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { SignJWT, exportJWK, exportPKCS8, generateKeyPair, type KeyLike } from 'jose';
import schema from './schema';
import { api } from './_generated/api';
import { hashNonce, resetAppleKeyCache } from './socialAuth';

const modules = import.meta.glob('./**/*.ts');
let applePriv: KeyLike; let appleJwk: Record<string, unknown>;
const RAW = 'flow-nonce-0123456789abcdef';

async function appleToken(sub: string, claims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ nonce: hashNonce(RAW), ...claims }).setProtectedHeader({ alg: 'RS256', kid: 'apple-test' })
    .setIssuer('https://appleid.apple.com').setAudience('nl.safewalk.app').setSubject(sub).setIssuedAt(now).setExpirationTime(now + 600).sign(applePriv);
}

describe('Inloggen met Apple (Convex Auth)', () => {
  beforeAll(async () => {
    const kp = await generateKeyPair('RS256', { extractable: true });
    applePriv = kp.privateKey; appleJwk = { ...(await exportJWK(kp.publicKey)), kid: 'apple-test', alg: 'RS256', use: 'sig' };
  });
  beforeEach(async () => {
    process.env.SITE_URL = 'https://safewalk.test';
    process.env.CONVEX_SITE_URL = 'https://test.convex.site';
    if (!process.env.JWT_PRIVATE_KEY) {
      const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
      process.env.JWT_PRIVATE_KEY = (await exportPKCS8(privateKey)).trimEnd().replace(/\n/g, ' ');
      process.env.JWKS = JSON.stringify({ keys: [{ use: 'sig', ...(await exportJWK(publicKey)) }] });
    }
    vi.stubGlobal('fetch', vi.fn(async (u: string | URL) => {
      if (String(u) === 'https://appleid.apple.com/auth/keys') return new Response(JSON.stringify({ keys: [appleJwk] }), { status: 200, headers: { 'content-type': 'application/json' } });
      return new Response('niet verwacht', { status: 500 });
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); resetAppleKeyCache(); });

  test('nieuw account: ingelogd, profiel zonder geboortedatum (leeftijdscheck volgt), naam alleen eerste keer', async () => {
    const t = convexTest(schema, modules);
    const r = await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-1', { email: 'x1@privaterelay.appleid.com', email_verified: 'true', is_private_email: 'true' }), nonce: RAW, givenName: 'Kevin', familyName: 'V' } });
    expect(r.tokens?.token).toBeTruthy();
    const profiles = await t.run((ctx) => ctx.db.query('profiles').collect());
    expect(profiles).toHaveLength(1);
    expect(profiles[0].displayName).toBe('Kevin V');
    expect(profiles[0].birthYear).toBeUndefined();
    const me = await t.withIdentity({ subject: `${profiles[0].userId}|x` }).query(api.profiles.me, {});
    expect(me?.ageStatus).toBe('unknown');
    // tweede keer: Apple stuurt geen naam meer; zelfde gebruiker, naam blijft
    const r2 = await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-1', { email: 'x1@privaterelay.appleid.com', email_verified: 'true' }), nonce: RAW } });
    expect(r2.tokens?.token).toBeTruthy();
    const users = await t.run((ctx) => ctx.db.query('users').collect());
    expect(users).toHaveLength(1); expect(users[0].name).toBe('Kevin V');
    expect(await t.run((ctx) => ctx.db.query('authAccounts').collect())).toHaveLength(1);
  });

  test('koppelt aan bestaand account met hetzelfde geverifieerde e-mailadres', async () => {
    const t = convexTest(schema, modules);
    const uid = await t.run(async (ctx) => {
      const id = await ctx.db.insert('users', { email: 'kevin@test.nl', name: 'Kevin', emailVerificationTime: Date.now() });
      await ctx.db.insert('profiles', { userId: id, displayName: 'Kevin', defaultGraceMinutes: 5, sosCountdownSeconds: 5, onboardingDone: true, restricted: false, birthYear: 1990, birthMonth: 1 });
      return id;
    });
    await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-2', { email: 'Kevin@test.nl', email_verified: true, is_private_email: false }), nonce: RAW } });
    const accounts = await t.run((ctx) => ctx.db.query('authAccounts').collect());
    expect(accounts).toHaveLength(1); expect(accounts[0].userId).toBe(uid);
    expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(1);
    expect(await t.run((ctx) => ctx.db.query('profiles').collect())).toHaveLength(1);
  });

  test('koppelt niet bij niet-geverifieerd e-mailadres', async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) => ctx.db.insert('users', { email: 'kevin@test.nl', emailVerificationTime: Date.now() }));
    await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-3', { email: 'kevin@test.nl', email_verified: 'false' }), nonce: RAW } });
    expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(2);
  });

  test('ongeldig token of nonce: geen account, geen sessie', async () => {
    const t = convexTest(schema, modules);
    await expect(t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-4'), nonce: 'een-andere-nonce-123456' } })).rejects.toThrow();
    await expect(t.action(api.auth.signIn, { provider: 'apple', params: { idToken: 'nep', nonce: RAW } })).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(0);
  });

  test('account verwijderen wist ook de Apple-koppeling', async () => {
    const t = convexTest(schema, modules);
    await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-5', { email: 'del@privaterelay.appleid.com', email_verified: 'true' }), nonce: RAW } });
    const [user] = await t.run((ctx) => ctx.db.query('users').collect());
    await t.withIdentity({ subject: `${user._id}|x` }).mutation(api.account.deleteAccount, { confirm: 'VERWIJDER' });
    expect(await t.run((ctx) => ctx.db.query('authAccounts').collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(0);
  });

  describe('Apple-tokens intrekken bij accountverwijdering', () => {
    let calls: { url: string; body: URLSearchParams }[] = [];
    let revokeStatus = 200;
    beforeEach(async () => {
      calls = []; revokeStatus = 200;
      const kp = await generateKeyPair('ES256', { extractable: true });
      process.env.APPLE_TEAM_ID = 'TEAM123456'; process.env.APPLE_SIWA_KEY_ID = 'KEY1234567';
      process.env.APPLE_SIWA_PRIVATE_KEY = await exportPKCS8(kp.privateKey);
      vi.stubGlobal('fetch', vi.fn(async (u: string | URL, init?: { body?: string }) => {
        const url = String(u);
        if (url === 'https://appleid.apple.com/auth/keys') return new Response(JSON.stringify({ keys: [appleJwk] }), { status: 200 });
        calls.push({ url, body: new URLSearchParams(init?.body ?? '') });
        if (url === 'https://appleid.apple.com/auth/token') {
          const id = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject('apple-r').sign(new Uint8Array(32));
          return new Response(JSON.stringify({ refresh_token: 'rt-apple-r', id_token: id }), { status: 200 });
        }
        if (url === 'https://appleid.apple.com/auth/revoke') return new Response('', { status: revokeStatus });
        return new Response('niet verwacht', { status: 500 });
      }));
    });
    afterEach(() => { delete process.env.APPLE_TEAM_ID; delete process.env.APPLE_SIWA_KEY_ID; delete process.env.APPLE_SIWA_PRIVATE_KEY; vi.useRealTimers(); });

    const signInAndDelete = async () => {
      vi.useFakeTimers();
      const t = convexTest(schema, modules);
      const r = await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-r'), nonce: RAW, authorizationCode: 'auth-code-0123456789' } });
      expect(r.tokens?.token).toBeTruthy();
      const rows = await t.run((ctx) => ctx.db.query('appleSiwaTokens').collect());
      expect(rows).toHaveLength(1); expect(rows[0].refreshToken).toBe('rt-apple-r');
      await t.withIdentity({ subject: `${rows[0].userId}|x` }).mutation(api.account.deleteAccount, { confirm: 'VERWIJDER' });
      expect(await t.run((ctx) => ctx.db.query('appleSiwaTokens').collect())).toHaveLength(0);
      expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(0);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      return t;
    };

    test('code wordt ingewisseld en het token bij verwijderen ingetrokken', async () => {
      await signInAndDelete();
      expect(calls.map((c) => c.url)).toEqual(['https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke']);
      expect(calls[1].body.get('token')).toBe('rt-apple-r');
    });

    test('intrekken mislukt: account is toch weg, herkansingen en dan stoppen', async () => {
      revokeStatus = 500;
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await signInAndDelete();
      expect(calls.filter((c) => c.url.endsWith('/revoke'))).toHaveLength(4);
    });

    test('inwisselen mislukt: inloggen gaat gewoon door, zonder token', async () => {
      vi.stubGlobal('fetch', vi.fn(async (u: string | URL) => String(u).endsWith('/auth/keys')
        ? new Response(JSON.stringify({ keys: [appleJwk] }), { status: 200 })
        : new Response('{"error":"invalid_grant"}', { status: 400 })));
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const t = convexTest(schema, modules);
      const r = await t.action(api.auth.signIn, { provider: 'apple', params: { idToken: await appleToken('apple-r'), nonce: RAW, authorizationCode: 'auth-code-0123456789' } });
      expect(r.tokens?.token).toBeTruthy();
      expect(await t.run((ctx) => ctx.db.query('appleSiwaTokens').collect())).toHaveLength(0);
    });
  });

  test('providers-query meldt Apple beschikbaar', async () => {
    const t = convexTest(schema, modules);
    expect((await t.query(api.auth.providers, {})).apple).toBe(true);
  });
});
