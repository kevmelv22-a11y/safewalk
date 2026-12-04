import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'safewalk.pendingBirthYear';
let memory: number | null = null;

export function setPendingBirthYear(year: number): void {
  memory = year;
  void AsyncStorage.setItem(KEY, String(year)).catch(() => {});
}

export function clearPendingBirthYear(): void {
  memory = null;
  void AsyncStorage.removeItem(KEY).catch(() => {});
}

/** Leest en wist het jaar dat bij het aanmaken is ingevuld, zodat een later account het niet erft. */
export async function takePendingBirthYear(now = new Date()): Promise<number | null> {
  const mem = memory;
  memory = null;
  let stored: string | null = null;
  try { stored = await AsyncStorage.getItem(KEY); } catch { stored = null; }
  try { await AsyncStorage.removeItem(KEY); } catch { /* leeg is genoeg */ }
  const year = mem ?? (stored ? Number(stored) : NaN);
  if (!Number.isInteger(year) || year < 1900 || year > now.getUTCFullYear()) return null;
  return year;
}
