/**
 * Telefoonnummer naar E.164. Standaardland Nederland (+31).
 * + en 00 blijven internationaal. Een nationaal nummer met 0 of zonder landcode wordt +31.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let cleaned = trimmed.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('00')) cleaned = `+${cleaned.slice(2)}`;
  const hasPlus = cleaned.startsWith('+');
  let digits = cleaned.replace(/\D/g, '');
  if (!hasPlus) {
    if (digits.startsWith('0')) digits = `31${digits.slice(1)}`;
    else if (!(digits.startsWith('31') && digits.length >= 11)) digits = `31${digits}`;
  }
  // +31 06… (nationale 0 per ongeluk meegenomen) → +316…
  if (digits.startsWith('310') && digits.length === 12) digits = `31${digits.slice(3)}`;
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}
