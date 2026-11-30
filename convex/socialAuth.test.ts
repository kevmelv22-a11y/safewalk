import { describe, expect, it, beforeAll } from 'vitest';
import { SignJWT, generateKeyPair, type KeyLike } from 'jose';
import { appleAudiences, appleProfile, cleanDisplayName, hashNonce, verifyAppleIdentityToken } from './socialAuth';

let priv: KeyLike; let pub: KeyLike; let otherPriv: KeyLike;
beforeAll(async () => {
  ({ privateKey: priv, publicKey: pub } = await generateKeyPair('RS256'));
  ({ privateKey: otherPriv } = await generateKeyPair('RS256'));
});

const RAW = 'raw-nonce-0123456789abcdef';
async function token(claims: Record<string, unknown> = {}, opts: { key?: KeyLike; iss?: string; aud?: string; iat?: number; exp?: string | number } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ nonce: hashNonce(RAW), email: 'a@privaterelay.appleid.com', email_verified: 'true', is_private_email: 'true', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(opts.iss ?? 'https://appleid.apple.com')
    .setAudience(opts.aud ?? 'nl.safewalk.app')
    .setSubject('001234.abcdef.1234')
    .setIssuedAt(opts.iat ?? now)
    .setExpirationTime(opts.exp ?? now + 600)
    .sign(opts.key ?? priv);
}

describe('Apple identity token', () => {
  it('accepteert geldig token en leest sub/e-mail/privé-relay', async () => {
    const id = await verifyAppleIdentityToken(await token(), RAW, { keys: pub });
    expect(id).toEqual({ sub: '001234.abcdef.1234', email: 'a@privaterelay.appleid.com', emailVerified: true, isPrivateEmail: true });
  });
  it('werkt zonder e-mail (Apple stuurt e-mail niet altijd mee)', async () => {
    const id = await verifyAppleIdentityToken(await token({ email: undefined, email_verified: undefined, is_private_email: undefined }), RAW, { keys: pub });
    expect(id.email).toBeUndefined(); expect(id.emailVerified).toBe(false);
  });
  it('weigert verkeerde handtekening', async () => {
    await expect(verifyAppleIdentityToken(await token({}, { key: otherPriv }), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
  });
  it('weigert verkeerde audience (andere app)', async () => {
    await expect(verifyAppleIdentityToken(await token({}, { aud: 'com.evil.app' }), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
  });
  it('weigert verkeerde issuer', async () => {
    await expect(verifyAppleIdentityToken(await token({}, { iss: 'https://evil.example' }), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
  });
  it('weigert verlopen of te oud token', async () => {
    const old = Math.floor(Date.now() / 1000) - 3600;
    await expect(verifyAppleIdentityToken(await token({}, { iat: old, exp: old + 600 }), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
    await expect(verifyAppleIdentityToken(await token({}, { iat: Math.floor(Date.now() / 1000) - 900, exp: Math.floor(Date.now() / 1000) + 3600 }), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
  });
  it('weigert ontbrekende of verkeerde nonce (replay met ander verzoek)', async () => {
    await expect(verifyAppleIdentityToken(await token(), 'another-raw-nonce-xyz', { keys: pub })).rejects.toThrow('APPLE_NONCE_INVALID');
    await expect(verifyAppleIdentityToken(await token({ nonce: undefined }), RAW, { keys: pub })).rejects.toThrow('APPLE_NONCE_INVALID');
    await expect(verifyAppleIdentityToken(await token(), 'kort', { keys: pub })).rejects.toThrow('APPLE_NONCE_INVALID');
  });
  it('weigert onzin-invoer', async () => {
    await expect(verifyAppleIdentityToken('', RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
    await expect(verifyAppleIdentityToken('x'.repeat(100), RAW, { keys: pub })).rejects.toThrow('APPLE_TOKEN_INVALID');
  });
});

describe('helpers', () => {
  it('audiences: standaard bundle-ID, override via env', () => {
    expect(appleAudiences(undefined)).toEqual(['nl.safewalk.app']);
    expect(appleAudiences(' nl.safewalk.app , nl.safewalk.web ')).toEqual(['nl.safewalk.app', 'nl.safewalk.web']);
    expect(appleAudiences(' , ')).toEqual(['nl.safewalk.app']);
  });
  it('naam: alleen als Apple hem meestuurt, max 80 tekens', () => {
    expect(cleanDisplayName(' Kevin ', ' Van Engelen ')).toBe('Kevin Van Engelen');
    expect(cleanDisplayName(undefined, null)).toBeUndefined();
    expect(cleanDisplayName('a'.repeat(200))).toHaveLength(80);
  });
  it('profiel zonder undefined-velden (bestaande naam/e-mail niet wissen)', () => {
    expect(appleProfile({ sub: 's', emailVerified: false, isPrivateEmail: false })).toEqual({});
    expect(appleProfile({ sub: 's', email: 'x@y.nl', emailVerified: true, isPrivateEmail: false }, 'Kevin')).toEqual({ email: 'x@y.nl', emailVerified: true, name: 'Kevin' });
  });
  it('nonce-hash is sha256 hex', () => {
    expect(hashNonce('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
