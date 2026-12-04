import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const KEY = 'safewalk.localSafetyCode';

export type LocalSafetyRecord = { enabled: boolean; salt: string; hash: string };

/** Salted SHA-256. The code itself is never stored. */
export async function hashSafetyCode(code: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${code}`);
}

export function safetyCodeShapeOk(code: string): boolean {
  return /^[\dA-Za-z]{4,8}$/.test(code);
}

async function read(): Promise<LocalSafetyRecord | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalSafetyRecord;
    if (!parsed?.salt || !parsed?.hash) return null;
    return { enabled: parsed.enabled !== false, salt: parsed.salt, hash: parsed.hash };
  } catch {
    return null;
  }
}

async function write(row: LocalSafetyRecord | null): Promise<void> {
  if (!row) {
    await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
    return;
  }
  await SecureStore.setItemAsync(KEY, JSON.stringify(row));
}

export async function localSafetyEnabled(): Promise<boolean> {
  const row = await read();
  return !!row?.enabled;
}

export async function setLocalSafetyCode(code: string): Promise<void> {
  if (!safetyCodeShapeOk(code)) throw new Error('BAD_CODE');
  const salt = Crypto.randomUUID();
  const hash = await hashSafetyCode(code, salt);
  await write({ enabled: true, salt, hash });
}

export async function disableLocalSafetyCode(): Promise<void> {
  await write(null);
}

export async function verifyLocalSafetyCode(code: string): Promise<boolean> {
  const row = await read();
  if (!row?.enabled) return true;
  if (!safetyCodeShapeOk(code)) return false;
  const hash = await hashSafetyCode(code, row.salt);
  return hash === row.hash;
}

/**
 * OS biometrics or the device passcode. The passcode never enters this app.
 * Returns false when the device has no lock or the person cancels.
 */
export async function recoverWithDeviceAuth(): Promise<boolean> {
  try {
    const has = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!has && !enrolled) return false;
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'SafeWalk',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
    });
    return res.success === true;
  } catch {
    return false;
  }
}
