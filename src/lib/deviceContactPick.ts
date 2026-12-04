import { normalizePhone } from '../../convex/phone';

export type PhoneChoice = { label: string; raw: string; e164: string };

/** Alleen de nummers van het contact dat de gebruiker koos. Dubbele E.164 valt weg. */
export function phoneChoices(phones: { label?: string | null; number?: string | null }[] | null | undefined): PhoneChoice[] {
  const out: PhoneChoice[] = [];
  const seen = new Set<string>();
  for (const p of phones ?? []) {
    const raw = (p.number ?? '').trim();
    if (!raw) continue;
    const e164 = normalizePhone(raw);
    if (!e164 || seen.has(e164)) continue;
    seen.add(e164);
    const label = (p.label ?? '').trim();
    out.push({ label: label || 'Nummer', raw, e164 });
  }
  return out;
}

export function contactName(d: { fullName?: string | null; givenName?: string | null; familyName?: string | null }): string {
  const full = (d.fullName ?? '').trim();
  if (full) return full.slice(0, 80);
  return [d.givenName, d.familyName].map((s) => (s ?? '').trim()).filter(Boolean).join(' ').slice(0, 80);
}
