import { SignJWT, decodeJwt, importPKCS8 } from 'jose';
import { v } from 'convex/values';
import { internalAction, internalMutation, type MutationCtx } from './_generated/server';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';

/**
 * Sign in with Apple: tokens intrekken bij accountverwijdering (App Store-richtlijn 5.1.1(v)).
 * Bij inloggen wisselt de server de eenmalige authorization code bij Apple in voor een refresh token
 * (client_secret = ES256-JWT, ondertekend met de SIWA-sleutel). Bij verwijderen wordt dat token bij
 * Apple ingetrokken. Een fout bij intrekken blokkeert verwijderen nooit (loggen en doorgaan).
 */
export const APPLE_TOKEN_URL = 'https://appleid.apple.com/auth/token';
export const APPLE_REVOKE_URL = 'https://appleid.apple.com/auth/revoke';

export type SiwaConfig = { teamId: string; keyId: string; clientId: string; privateKey: string };

/** Configuratie uit env; null als iets ontbreekt (dan wordt er niets ingewisseld/ingetrokken). */
export function siwaConfig(env: Record<string, string | undefined> = process.env): SiwaConfig | null {
  const teamId = env.APPLE_TEAM_ID?.trim(); const keyId = env.APPLE_SIWA_KEY_ID?.trim();
  const raw = env.APPLE_SIWA_PRIVATE_KEY; const clientId = env.APPLE_SIWA_CLIENT_ID?.trim() || 'nl.safewalk.app';
  if (!teamId || !keyId || !raw) return null;
  // Sleutel mag met echte regeleinden of met letterlijke \n in de env staan.
  const privateKey = raw.includes('\\n') ? raw.replace(/\\n/g, '\n') : raw;
  if (!privateKey.includes('BEGIN PRIVATE KEY')) return null;
  return { teamId, keyId, clientId, privateKey: privateKey.trim() };
}

export async function appleClientSecret(cfg: SiwaConfig, now = Date.now()): Promise<string> {
  const key = await importPKCS8(cfg.privateKey, 'ES256');
  const iat = Math.floor(now / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: cfg.keyId })
    .setIssuer(cfg.teamId)
    .setSubject(cfg.clientId)
    .setAudience('https://appleid.apple.com')
    .setIssuedAt(iat)
    .setExpirationTime(iat + 300)
    .sign(key);
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const FORM_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded' };

/**
 * Wisselt de authorization code in voor een refresh token. Controleert dat het meegestuurde id_token
 * bij dezelfde Apple-gebruiker hoort. Geeft null bij elke fout (inloggen gaat dan gewoon door).
 */
export async function exchangeAppleCode(code: string, expectedSub: string, cfg: SiwaConfig, fetchImpl: FetchLike = fetch as unknown as FetchLike): Promise<string | null> {
  if (typeof code !== 'string' || code.length < 10 || code.length > 2000) return null;
  const res = await fetchImpl(APPLE_TOKEN_URL, {
    method: 'POST', headers: FORM_HEADERS,
    body: form({ client_id: cfg.clientId, client_secret: await appleClientSecret(cfg), code, grant_type: 'authorization_code' }),
  });
  if (!res.ok) { console.warn('Apple code-inwisseling mislukt:', res.status); return null; }
  const body = (await res.json()) as { refresh_token?: unknown; id_token?: unknown };
  if (typeof body.refresh_token !== 'string' || !body.refresh_token) return null;
  if (typeof body.id_token === 'string') {
    try { if (decodeJwt(body.id_token).sub !== expectedSub) { console.warn('Apple code hoort bij andere gebruiker'); return null; } }
    catch { return null; }
  }
  return body.refresh_token;
}

/** Trekt een refresh token in bij Apple. true = Apple antwoordde 200. */
export async function revokeAppleToken(refreshToken: string, cfg: SiwaConfig, fetchImpl: FetchLike = fetch as unknown as FetchLike): Promise<boolean> {
  const res = await fetchImpl(APPLE_REVOKE_URL, {
    method: 'POST', headers: FORM_HEADERS,
    body: form({ client_id: cfg.clientId, client_secret: await appleClientSecret(cfg), token: refreshToken, token_type_hint: 'refresh_token' }),
  });
  return res.ok;
}

/** Bewaart (vervangt) het refresh token van een gebruiker. Alleen intern, vanuit de Apple-login. */
export const storeRefreshToken = internalMutation({
  args: { userId: v.id('users'), refreshToken: v.string() },
  handler: async (ctx, { userId, refreshToken }) => {
    if (!(await ctx.db.get(userId))) return;
    for (const row of await ctx.db.query('appleSiwaTokens').withIndex('by_user', (q) => q.eq('userId', userId)).collect()) await ctx.db.delete(row._id);
    await ctx.db.insert('appleSiwaTokens', { userId, refreshToken, createdAt: Date.now() });
  },
});

/** Intrekken bij Apple, met een paar herkansingen. Fouten worden gelogd, nooit doorgegooid. */
export const revokeRefreshToken = internalAction({
  args: { refreshToken: v.string(), attempt: v.optional(v.number()) },
  handler: async (ctx, { refreshToken, attempt = 0 }) => {
    const cfg = siwaConfig();
    if (!cfg) { console.warn('Apple-intrekking overgeslagen: SIWA-sleutel niet geconfigureerd'); return; }
    let ok = false;
    try { ok = await revokeAppleToken(refreshToken, cfg); } catch { ok = false; }
    if (ok) return;
    if (attempt < 3) {
      await ctx.scheduler.runAfter([60_000, 600_000, 3_600_000][attempt], internal.appleSiwa.revokeRefreshToken, { refreshToken, attempt: attempt + 1 });
    } else {
      console.warn('Apple-intrekking definitief mislukt na herkansingen');
    }
  },
});

/** Vanuit accountverwijdering: tokens wissen en intrekken bij Apple inplannen (blokkeert nooit). */
export async function scheduleAppleRevocation(ctx: MutationCtx, userId: Id<'users'>) {
  for (const row of await ctx.db.query('appleSiwaTokens').withIndex('by_user', (q) => q.eq('userId', userId)).collect()) {
    try { await ctx.scheduler.runAfter(0, internal.appleSiwa.revokeRefreshToken, { refreshToken: row.refreshToken }); }
    catch (e) { console.warn('Apple-intrekking niet ingepland:', e instanceof Error ? e.name : 'onbekend'); }
    await ctx.db.delete(row._id);
  }
}
