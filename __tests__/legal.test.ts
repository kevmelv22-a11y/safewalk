import { readFileSync } from 'fs';
import { join } from 'path';
import { PRIVACY_MD, TERMS_MD } from '../src/content/legal';
import { parseMarkdown } from '../src/lib/markdown';

describe('juridische teksten', () => {
  it('in-app tekst is gelijk aan docs/ (draai scripts/sync-legal.mjs)', () => {
    expect(PRIVACY_MD).toBe(readFileSync(join(__dirname, '../docs/privacybeleid.md'), 'utf8'));
    expect(TERMS_MD).toBe(readFileSync(join(__dirname, '../docs/gebruiksvoorwaarden.md'), 'utf8'));
  });
  it('privacy noemt 112-disclaimer en dat beheerders geen locatie zien', () => {
    expect(PRIVACY_MD).toMatch(/belt nooit automatisch 112/);
    expect(PRIVACY_MD).toMatch(/Beheerders van SafeWalk kunnen je locatie niet inzien/);
  });
  it('bedrijfsgegevens ingevuld, geen placeholders of conceptbanners', () => {
    for (const md of [PRIVACY_MD, TERMS_MD]) {
      expect(md).toMatch(/Vonk Byte/); expect(md).toMatch(/support@vonkbyte\.nl/);
      expect(md).toMatch(/31 oktober 2026|10 november 2026|13 november 2026|14 november 2026|15 november 2026|16 november 2026|21 november 2026|28 november 2026|4 december 2026|13 december 2026/);
      expect(md).toMatch(/KvK-nummer volgt \(inschrijving januari 2027\)/);
      expect(md).not.toMatch(/\[[^\]]*\]|CONCEPT|Concept/);
    }
  });
  it('privacy noemt batterij/laatst online, meekijklink en uitnodigingsbeloning', () => {
    expect(PRIVACY_MD).toMatch(/Batterijpercentage en laatst-online-tijd/);
    expect(PRIVACY_MD).toMatch(/Gewist zodra de reis eindigt/);
    expect(PRIVACY_MD).toMatch(/meekijklink voor een reis/i);
    expect(PRIVACY_MD).toMatch(/locatie delen voor een gekozen duur/);
    expect(PRIVACY_MD).toMatch(/automatische sms-updates/);
    expect(PRIVACY_MD).toMatch(/via je mobiele operator, niet via de servers van SafeWalk/);
    expect(PRIVACY_MD).toMatch(/Uitnodigingsbeloning/);
  });
  it('parser herkent koppen, lijsten, tabellen en slaat scheidingsregels over', () => {
    const b = parseMarkdown('# T\n\n## Kop\n- a\n1. b\n| x | y |\n|---|---|\n| 1 | 2 |\n> let op\ntekst');
    expect(b.map((x) => x.type)).toEqual(['h1', 'h2', 'li', 'li', 'row', 'row', 'quote', 'p']);
    expect(b[3].text).toBe('1. b'); expect(b[5].cells).toEqual(['1', '2']);
  });
});
