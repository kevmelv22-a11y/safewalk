import fs from 'fs';
import path from 'path';
import { resources } from '../src/i18n';
import { APP_LANGS } from '../src/i18n/languages';
import { trackCopy } from '../convex/trackCopy';
import { trackExtra } from '../convex/trackExtra';

const ROOT = path.join(__dirname, '..');

/** Words that may stay identical to Dutch: brands, numbers, and shared tokens. */
const ALLOW_WORD = /^(SafeWalk|Google|Apple|WhatsApp|Premium|SOS|PIN|GPS|E2E|AES-256-GCM|Face|ID|iPhone|Android|iOS|Expo|OpenStreetMap|Gmail|OK|SMS|LIVE|Maps|min|max|via|Open|Contact|support|Timer|Status|Info|Menu|Date|Live|ICE|XX-123-X|112|AES|Spam|Link)$/i;

function allowedIdentical(value: string): boolean {
  const stripped = value
    .replace(/\{\{[^}]+\}\}/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\w.+-]+@[\w.-]+/g, ' ');
  const words = stripped.replace(/[^\p{L}\p{N}@+-]+/gu, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  if (value.length < 12 && !/\s/.test(value)) return true;
  if (value === 'Open check-in' || value === 'Download SafeWalk') return true;
  return words.every((word) => ALLOW_WORD.test(word) || /^\d+$/.test(word));
}

function leaves(value: unknown, prefix: string, out: [string, string][]): void {
  if (typeof value === 'string') out.push([prefix, value]);
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      leaves(child, prefix ? `${prefix}.${key}` : key, out);
    }
  }
}

function filesUnder(dir: string, ext: RegExp, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) filesUnder(full, ext, out);
    else if (ext.test(name)) out.push(full);
  }
  return out;
}

describe('no hardcoded user-visible UI outside i18n', () => {
  const attr = /(?:title|hint|placeholder|accessibilityLabel|accessibilityHint|label)\s*=\s*(['"])([^'"\n]{2,})\1/g;
  const jsx = />([^<>{}\n][^<>{}\n]{2,})</g;
  const alert = /(?:Alert\.alert|confirmAction)\(\s*(['"])([^'"\n]+)\1/g;

  function visible(file: string): string[] {
    const rel = path.relative(ROOT, file);
    const hits: string[] = [];
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('import ') || trimmed.startsWith('from ')) return;
      if (/Promise|useState|Awaited|as Id|testID|http|=>|&&/.test(line)) return;
      for (const re of [attr, jsx, alert]) {
        re.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(line))) {
          const value = (match[2] ?? match[1]).trim();
          if (!/[A-Za-zÀ-ÿ]{3}/.test(value)) continue;
          if (allowedIdentical(value) && value.split(/\s+/).every((word) => ALLOW_WORD.test(word.replace(/[^\p{L}\p{N}]/gu, '')) || word.length < 2)) continue;
          if (/^(SOS|SafeWalk|112|OK|LIVE|PIN|GPS|Premium|Google|Apple|WhatsApp)$/.test(value)) continue;
          hits.push(`${rel}:${index + 1}: ${value.slice(0, 140)}`);
        }
      }
    });
    return hits;
  }

  it('fails on hardcoded JSX text, labels, and Alert strings', () => {
    const files = [
      ...filesUnder(path.join(ROOT, 'app'), /\.tsx$/),
      ...filesUnder(path.join(ROOT, 'src/components'), /\.tsx$/),
      ...filesUnder(path.join(ROOT, 'src/web'), /\.tsx$/),
      path.join(ROOT, 'src/lib/confirm.ts'),
      path.join(ROOT, 'src/lib/notifications.ts'),
      path.join(ROOT, 'src/lib/alarmGuard.tsx'),
      path.join(ROOT, 'src/lib/safety.ts'),
    ];
    const hits = files.flatMap(visible);
    expect(hits).toEqual([]);
  });

  it('keeps the previously missed screens on translation keys', () => {
    const files = [
      'app/(tabs)/settings/dwangcode.tsx',
      'app/alert/[id].tsx',
      'app/ouder/[linkId].tsx',
      'app/premium.tsx',
      'src/lib/alarmGuard.tsx',
      'src/lib/notifications.ts',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(src).not.toMatch(/Gemeld:|Laatst bekende locatie|Een dwangcode is een tweede code|Alles goed\?|Stuur locatie|Jaar'|Maand'|Bespaar /);
    }
  });

  it('fails on user-visible template literals and string concatenation', () => {
    const files = [
      ...filesUnder(path.join(ROOT, 'app'), /\.tsx$/),
      ...filesUnder(path.join(ROOT, 'src/components'), /\.tsx$/),
      ...filesUnder(path.join(ROOT, 'src/lib'), /\.ts$/),
      ...filesUnder(path.join(ROOT, 'src/content'), /\.ts$/),
    ];
    const uiCall = /(setErr|setMsg|setRecNote|setNote|Alert\.alert|confirmAction|localNotify)\s*\(|(?:title|hint|placeholder|accessibilityLabel)\s*=\s*\{?`/;
    const hits: string[] = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, index) => {
        if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
        if (!uiCall.test(line)) return;
        const templates = line.match(/`(?:\\`|[^`])*`/g) ?? [];
        for (const raw of templates) {
          const body = raw.slice(1, -1).replace(/\$\{[^}]*\}/g, ' ');
          if (!/[A-Za-zÀ-ÿ]{4}/.test(body)) continue;
          if (allowedIdentical(body)) continue;
          if (/^\s*\/[\w${}/.-]*\s*$/.test(raw.slice(1, -1))) continue;
          if (/^[\s./:#?&=_-]*$/.test(body)) continue;
          hits.push(`${rel}:${index + 1}: ${body.trim().slice(0, 140)}`);
        }
        const concats = line.match(/(['"])([^'"\n]{4,})\1\s*\+|\+\s*(['"])([^'"\n]{4,})\3/g) ?? [];
        for (const piece of concats) {
          const value = piece.replace(/^\+\s*/, '').replace(/\s*\+$/, '').replace(/^['"]|['"]$/g, '');
          if (!/[A-Za-zÀ-ÿ]{4}/.test(value)) continue;
          if (allowedIdentical(value)) continue;
          hits.push(`${rel}:${index + 1}: ${value.slice(0, 140)}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });
});

describe('translations are not copied Dutch', () => {
  const nl = resources.nl.translation as Record<string, unknown>;
  const dutch = new Map<string, string>();
  leaves(nl, '', []);
  const rows: [string, string][] = [];
  leaves(nl, '', rows);
  for (const [key, value] of rows) dutch.set(key, value);

  it('keeps sms.autoNl as the fixed Dutch SMS body and translates everything else', () => {
    const misses: string[] = [];
    for (const lang of APP_LANGS) {
      if (lang === 'nl') continue;
      const found: [string, string][] = [];
      leaves(resources[lang].translation, '', found);
      for (const [key, value] of found) {
        if (key === 'sms.autoNl' || key.endsWith('.autoNl')) continue;
        if (value === dutch.get(key) && !allowedIdentical(value)) misses.push(`${lang} ${key}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it('translates follow-along leftovers away from Dutch', () => {
    const source = trackExtra('nl');
    const misses: string[] = [];
    for (const lang of ['en', 'de', 'fr', 'es', 'tr', 'ar', 'pl']) {
      const copy = trackExtra(lang);
      for (const key of Object.keys(source) as (keyof typeof source)[]) {
        if (key === 'timeLocale') continue;
        const value = copy[key];
        if (value === source[key] && !allowedIdentical(value)) misses.push(`${lang} ${key}`);
      }
      const page = trackCopy(lang);
      const dutchPage = trackCopy('nl');
      for (const key of Object.keys(dutchPage) as (keyof typeof dutchPage)[]) {
        if (key === 'htmlLang') continue;
        const value = page[key];
        if (value === dutchPage[key] && !allowedIdentical(value)) misses.push(`page ${lang} ${key}`);
      }
    }
    expect(misses).toEqual([]);
  });
});
