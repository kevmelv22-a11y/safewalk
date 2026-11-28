import { createLocalJWKSet, jwtVerify, type JSONWebKeySet, type JWTPayload, type JWTVerifyGetKey, type KeyLike } from 'jose';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Inloggen met Apple (native, iOS): de app krijgt van Apple een identity token (JWT).
 * De server controleert handtekening (Apple JWKS), issuer, audience (bundle-ID), leeftijd en nonce.
 * Er is geen Apple-geheim nodig voor deze native flow.
 */
export const APPLE_ISSUER = 'https://appleid.apple.com';
export const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
export const DEFAULT_APPLE_AUDIENCES = ['nl.safewalk.app'];
/** Apple-tokens zijn 10 minuten geldig; ouder accepteren we niet. */
export const APPLE_MAX_TOKEN_AGE = '10m';

export function appleAudiences(env: string | undefined = process.env.AUTH_APPLE_AUDIENCES): string[] {
  const list = (env ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_APPLE_AUDIENCES;
}

/** SHA-256 (hex) van de ruwe nonce: zo gaat hij naar Apple en zo staat hij in het token. */
export function hashNonce(rawNonce: string): string {
  return bytesToHex(sha256(utf8ToBytes(rawNonce)));
}

/**
 * Apple-sleutels zelf ophalen met fetch (werkt in de Convex-runtime en in tests; geen node:https).
 * Cache 1 uur; bij een onbekende kid wordt één keer opnieuw opgehaald (sleutelrotatie).
 */
let appleKeysCache: { at: number; jwks: JSONWebKeySet } | null = null;
const APPLE_KEYS_TTL_MS = 60 * 60 * 1000;
async function fetchAppleJwks(force = false): Promise<JSONWebKeySet> {
  if (!force && appleKeysCache && Date.now() - appleKeysCache.at < APPLE_KEYS_TTL_MS) return appleKeysCache.jwks;
  const res = await fetch(APPLE_JWKS_URL);
  if (!res.ok) throw new Error('APPLE_KEYS_UNAVAILABLE');
  const jwks = (await res.json()) as JSONWebKeySet;
  if (!jwks || !Array.isArray(jwks.keys)) throw new Error('APPLE_KEYS_UNAVAILABLE');
  appleKeysCache = { at: Date.now(), jwks };
  return jwks;
}
const defaultAppleKeys: JWTVerifyGetKey = async (header, token) => {
  try {
    return await createLocalJWKSet(await fetchAppleJwks())(header, token);
  } catch (e) {
    // Hooguit één keer per minuut geforceerd verversen (geen fetch-storm door nep-kid's).
    if (appleKeysCache && Date.now() - appleKeysCache.at < 60_000) throw e;
    return await createLocalJWKSet(await fetchAppleJwks(true))(header, token);
  }
};
/** Alleen voor tests. */
export function resetAppleKeyCache() { appleKeysCache = null; }

export type AppleIdentity = { sub: string; email?: string; emailVerified: boolean; isPrivateEmail: boolean };

const truthy = (v: unknown) => v === true || v === 'true';

export async function verifyAppleIdentityToken(
  idToken: string,
  rawNonce: string,
  opts: { keys?: JWTVerifyGetKey | KeyLike | Uint8Array; audiences?: string[]; currentDate?: Date } = {},
): Promise<AppleIdentity> {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8000) throw new Error('APPLE_TOKEN_INVALID');
  if (typeof rawNonce !== 'string' || rawNonce.length < 16 || rawNonce.length > 200) throw new Error('APPLE_NONCE_INVALID');
  let payload: JWTPayload;
  try {
    const keys = opts.keys ?? defaultAppleKeys;
    const verifyOpts = {
      issuer: APPLE_ISSUER,
      audience: opts.audiences ?? appleAudiences(),
      algorithms: ['RS256'],
      maxTokenAge: APPLE_MAX_TOKEN_AGE,
      currentDate: opts.currentDate,
      requiredClaims: ['sub', 'iat', 'exp'],
    };
    ({ payload } = typeof keys === 'function'
      ? await jwtVerify(idToken, keys, verifyOpts)
      : await jwtVerify(idToken, keys, verifyOpts));
  } catch (e) {
    console.warn('Apple-token geweigerd:', e instanceof Error ? e.name : 'onbekend');
    throw new Error('APPLE_TOKEN_INVALID');
  }
  if (typeof payload.nonce !== 'string' || payload.nonce !== hashNonce(rawNonce)) throw new Error('APPLE_NONCE_INVALID');
  const sub = String(payload.sub ?? '');
  if (!sub || sub.length > 255) throw new Error('APPLE_TOKEN_INVALID');
  const email = typeof payload.email === 'string' && payload.email.includes('@') ? payload.email.trim().toLowerCase() : undefined;
  return { sub, email, emailVerified: !!email && truthy(payload.email_verified), isPrivateEmail: truthy(payload.is_private_email) };
}

/** Naam van Apple komt alleen bij de eerste keer inloggen mee; leeg = niet meesturen. */
export function cleanDisplayName(given?: unknown, family?: unknown): string | undefined {
  const parts = [given, family].map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean);
  const name = parts.join(' ').replace(/\s+/g, ' ').slice(0, 80);
  return name || undefined;
}

/** Profiel voor Convex Auth, zonder undefined-velden (patch met undefined zou bestaande velden wissen). */
export function appleProfile(identity: AppleIdentity, name?: string): Record<string, unknown> {
  const profile: Record<string, unknown> = {};
  if (identity.email) profile.email = identity.email;
  if (identity.emailVerified) profile.emailVerified = true;
  if (name) profile.name = name;
  return profile;
}
