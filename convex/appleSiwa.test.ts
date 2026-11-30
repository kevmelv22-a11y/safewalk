import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SignJWT, exportPKCS8, generateKeyPair, jwtVerify, type KeyLike } from 'jose';
import { appleClientSecret, exchangeAppleCode, revokeAppleToken, siwaConfig, type SiwaConfig } from './appleSiwa';

let cfg: SiwaConfig; let pub: KeyLike;
beforeAll(async () => {
  const kp = await generateKeyPair('ES256', { extractable: true });
  pub = kp.publicKey;
  cfg = { teamId: 'TEAM123456', keyId: 'KEY1234567', clientId: 'nl.safewalk.app', privateKey: await exportPKCS8(kp.privateKey) };
});
const idTok = (sub: string) => new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(sub).sign(new Uint8Array(32));
const resp = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('SIWA-configuratie', () => {
  it('null als iets ontbreekt; standaard client_id; \\n-escapes werken', () => {
    expect(siwaConfig({})).toBeNull();
    expect(siwaConfig({ APPLE_TEAM_ID: 'T', APPLE_SIWA_KEY_ID: 'K' })).toBeNull();
    expect(siwaConfig({ APPLE_TEAM_ID: 'T', APPLE_SIWA_KEY_ID: 'K', APPLE_SIWA_PRIVATE_KEY: 'onzin' })).toBeNull();
    const c = siwaConfig({ APPLE_TEAM_ID: 'T', APPLE_SIWA_KEY_ID: 'K', APPLE_SIWA_PRIVATE_KEY: cfg.privateKey.replace(/\n/g, '\\n') });
    expect(c?.clientId).toBe('nl.safewalk.app');
    expect(c?.privateKey).toBe(cfg.privateKey.trim());
  });
});

describe('client_secret', () => {
  it('ES256-JWT met kid, iss=team, sub=client_id, aud=Apple, kort geldig', async () => {
    const jwt = await appleClientSecret(cfg);
    const { payload, protectedHeader } = await jwtVerify(jwt, pub, { issuer: 'TEAM123456', audience: 'https://appleid.apple.com', subject: 'nl.safewalk.app' });
    expect(protectedHeader).toMatchObject({ alg: 'ES256', kid: 'KEY1234567' });
    expect((payload.exp as number) - (payload.iat as number)).toBeLessThanOrEqual(300);
  });
});

describe('code inwisselen', () => {
  it('geeft refresh token bij succes en stuurt het juiste formulier', async () => {
    const f = vi.fn(async () => resp(200, { refresh_token: 'rt-1', id_token: await idTok('sub-1') }));
    expect(await exchangeAppleCode('code-0123456789', 'sub-1', cfg, f)).toBe('rt-1');
    const [url, init] = f.mock.calls[0] as unknown as [string, { body: string; headers: Record<string, string> }];
    expect(url).toBe('https://appleid.apple.com/auth/token');
    const body = new URLSearchParams(init.body);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toBe('code-0123456789');
    expect(body.get('client_id')).toBe('nl.safewalk.app');
    expect(body.get('client_secret')?.split('.')).toHaveLength(3);
  });
  it('null bij andere gebruiker, HTTP-fout, ontbrekend token of onzin-code', async () => {
    expect(await exchangeAppleCode('code-0123456789', 'sub-1', cfg, vi.fn(async () => resp(200, { refresh_token: 'rt', id_token: await idTok('ander') })))).toBeNull();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await exchangeAppleCode('code-0123456789', 'sub-1', cfg, vi.fn(async () => resp(400, { error: 'invalid_grant' })))).toBeNull();
    expect(await exchangeAppleCode('code-0123456789', 'sub-1', cfg, vi.fn(async () => resp(200, {})))).toBeNull();
    const f = vi.fn();
    expect(await exchangeAppleCode('x', 'sub-1', cfg, f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});

describe('intrekken', () => {
  it('POST naar /auth/revoke met refresh token', async () => {
    const f = vi.fn(async () => resp(200, {}));
    expect(await revokeAppleToken('rt-9', cfg, f)).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toBe('https://appleid.apple.com/auth/revoke');
    const body = new URLSearchParams(init.body);
    expect(body.get('token')).toBe('rt-9'); expect(body.get('token_type_hint')).toBe('refresh_token');
    expect(await revokeAppleToken('rt-9', cfg, vi.fn(async () => resp(400, {})))).toBe(false);
  });
});
