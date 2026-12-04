/** Geboortejaar voor de 13+-poort. Maand is niet nodig. */
export function validBirthYear(raw: string, now = new Date()): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  const max = now.getUTCFullYear();
  if (year < 1900 || year > max) return null;
  return year;
}
