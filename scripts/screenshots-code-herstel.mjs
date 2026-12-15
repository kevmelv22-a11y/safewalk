/**
 * Local screenshots of forgotten-code recovery. Requires Expo web on :8081
 * with EXPO_PUBLIC_SCREENSHOTS=1. Does not send messages, start alarms, or place calls.
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try { return require('playwright'); }
  catch {
    try { return createRequire('/tmp/package.json')('playwright'); }
    catch { return createRequire('/tmp/package.json')('playwright-core'); }
  }
})();

const out = path.resolve('docs/screenshots/code-herstel');
await mkdir(out, { recursive: true });

const shots = [
  ['password', 'nl', 'nl-wachtwoord.png'],
  ['code', 'nl', 'nl-nieuw.png'],
  ['blocked', 'nl', 'nl-geblokkeerd.png'],
  ['device', 'nl', 'nl-toestel.png'],
  ['first', 'nl', 'nl-instellen.png'],
  ['local', 'nl', 'nl-lokaal.png'],
  ['password', 'en', 'en-wachtwoord.png'],
];

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const [variant, lang, file] of shots) {
  await page.setViewportSize({ width: 390, height: variant === 'password' || variant === 'local' ? 1400 : 1100 });
  const url = `http://127.0.0.1:8081/scherm?view=pinherstel&variant=${variant}&lang=${lang}`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForSelector('[data-testid="pin-recovery"]', { timeout: 180000 });
  const hideOverlay = () => page.evaluate(() => {
    for (const el of document.querySelectorAll('*')) {
      const root = el.shadowRoot;
      if (!root) continue;
      const text = root.textContent || '';
      if (text.includes('Uncaught Error') || text.includes('CONVEX FATAL')) {
        el.style.setProperty('display', 'none', 'important');
        el.remove();
      }
    }
  });
  for (let i = 0; i < 8; i++) {
    await hideOverlay();
    await page.waitForTimeout(250);
  }
  await hideOverlay();
  await page.screenshot({ path: path.join(out, file), fullPage: true });
  console.log('saved', file);
}
await browser.close();
