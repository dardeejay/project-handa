// Usage: node render.mjs out_dir fps [t1,t2,... for stills]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [out, fpsArg, stills] = process.argv.slice(2);
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.join(here, 'index.html'));
await page.waitForFunction(() => [...document.images].every(i => i.complete));
const end = await page.evaluate(() => window.END);
const fps = +fpsArg;
const times = stills ? stills.split(',').map(Number) : Array.from({ length: Math.round(end * fps) }, (_, i) => i / fps);
for (let i = 0; i < times.length; i++) {
  await page.evaluate(t => window.seek(t), times[i]);
  await page.screenshot({ path: path.join(out, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 94 });
  if (i % 150 === 0) console.log(i, '/', times.length);
}
await browser.close();
