/**
 * Local screenshots of the in-app Staffpanel. Requires Expo web on :8081
 * with EXPO_PUBLIC_SCREENSHOTS=1. Uses sample rows, not real accounts.
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try { return require('playwright'); }
  catch { return createRequire('/tmp/package.json')('playwright-core'); }
})();

const out = path.resolve('docs/screenshots/in-app-staffpanel');
await mkdir(out, { recursive: true });

const shots = [
  ['users', '01-gebruikers.png', 'staff-panel'],
  ['confirm', '02-bevestigen.png', 'staff-confirm'],
  ['gifts', '03-cadeaus.png', 'staff-gifts'],
  ['log', '04-logboek.png', 'staff-log'],
  ['denied', '05-geen-toegang.png', 'staff-denied'],
  ['entry', '06-instellingen.png', 'staff-settings-entry'],
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const [shot, file, testId] of shots) {
  await page.setViewportSize({ width: 390, height: shot === 'users' || shot === 'confirm' ? 1400 : 900 });
  const url = `http://127.0.0.1:8081/scherm?view=staff&shot=${shot}&lang=nl`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForSelector(`[data-testid="${testId}"]`, { timeout: 180000 });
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
