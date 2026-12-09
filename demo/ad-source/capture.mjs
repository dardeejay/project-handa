// Captures clean full-viewport and component screenshots from the local dev app for the ad.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const BASE = 'http://localhost:3000';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style');
  s.textContent = 'nextjs-portal,[data-nextjs-toast],#__next-build-watcher{display:none!important} *{caret-color:transparent!important}';
  document.head.appendChild(s);
}));
const p = await ctx.newPage();
const go = async r => { await p.goto(`${BASE}/dashboard/${r}`, { waitUntil: 'networkidle', timeout: 90000 }); await p.waitForTimeout(2500); };
// smallest bordered card that contains the text
const card = text => p.locator('[data-slot="card"]', { hasText: text }).last();
const shot = async (name, loc) => {
  try { await loc.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await loc.screenshot({ path: `${out}/${name}.png` }); console.log('ok', name); }
  catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
};

await p.goto(BASE + '/', { waitUntil: 'networkidle' });
await p.fill('#email', process.env.U); await p.fill('#password', process.env.P);
await Promise.all([p.waitForURL(/dashboard/, { timeout: 60000 }), p.click('button[type=submit]')]);

await go('');
await p.screenshot({ path: `${out}/dash_full.png` });
await shot('outlook', card('24-hour suspension outlook'));
await shot('forecast', card('Upcoming Forecast'));
await shot('drivers', card('Model Risk Drivers'));
await shot('trend', card('Suspension Trend'));
await p.evaluate(() => scrollTo(0, 0));

await go('historical');
await p.screenshot({ path: `${out}/historical_full.png` });

await go('model');
await p.screenshot({ path: `${out}/model_full.png` });
await shot('live_model', card('Currently Live Model'));

await go('announcements');
await p.screenshot({ path: `${out}/announce_full.png` });
await shot('advisory', card('Review the advisory'));

await go('label');
await p.screenshot({ path: `${out}/label_full.png` });

await go('simulation');
await p.screenshot({ path: `${out}/sim_full.png` });
try {
  await p.locator('#replay-day').click();
  await p.waitForTimeout(600);
  await p.getByRole('option', { name: /Jul 29, 2023/ }).first().click();
  await p.getByRole('button', { name: /Replay this day/ }).click();
  await p.waitForTimeout(5000);
  await shot('replay', card('Replay a Real Suspension Day'));
} catch (e) { console.log('replay FAIL', e.message.split('\n')[0]); }
try {
  await p.getByRole('button', { name: /High Risk Preset/ }).click();
  await p.waitForTimeout(400);
  const btns = await p.getByRole('button').allInnerTexts();
  console.log('buttons:', btns.filter(b => b.trim()).join(' | '));
  await p.getByRole('button', { name: /run|simulat|submit|predict/i }).last().click();
  await p.waitForTimeout(5000);
  await shot('whatif', card('Simulated Model Response'));
  await shot('whatif_input', card('Weather Scenario Input'));
} catch (e) { console.log('whatif FAIL', e.message.split('\n')[0]); }
await browser.close();
