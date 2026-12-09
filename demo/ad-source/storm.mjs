// Captures the dashboard in its "replay a past storm" demo mode.
import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const BASE = 'http://localhost:3000', out = 'shots';
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style');
  s.textContent = 'nextjs-portal,[data-nextjs-toast]{display:none!important}'; document.head.appendChild(s); }));
const p = await ctx.newPage();
await p.goto(BASE + '/', { waitUntil: 'networkidle' });
await p.fill('#email', process.env.U); await p.fill('#password', process.env.P);
await Promise.all([p.waitForURL(/dashboard/, { timeout: 60000 }), p.click('button[type=submit]')]);
await p.goto(BASE + '/dashboard?demo=2023-07-29', { waitUntil: 'networkidle', timeout: 90000 });
await p.waitForTimeout(3000);
await p.screenshot({ path: `${out}/storm_full.png` });
const card = t => p.locator('[data-slot="card"]', { hasText: t }).last();
for (const [n, t] of [['storm_outlook', '24-hour suspension outlook'], ['storm_forecast', 'Upcoming Forecast']]) {
  const l = card(t); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); await l.screenshot({ path: `${out}/${n}.png` });
}
await browser.close();
