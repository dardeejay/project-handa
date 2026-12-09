// Records a captioned walkthrough of Project Handa via CDP screencast frames.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const OUT = 'frames';
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

const OVERLAY = `
(() => {
  const css = \`
    nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display:none !important; }
    #demo-cursor { position:fixed; z-index:2147483647; width:22px; height:22px; margin:-3px 0 0 -3px; pointer-events:none;
      transition: transform .12s ease; }
    #demo-cursor.down { transform: scale(.8); }
    #demo-ripple { position:fixed; z-index:2147483646; width:36px; height:36px; margin:-18px 0 0 -18px; border-radius:50%;
      background:rgba(22,163,74,.35); pointer-events:none; opacity:0; }
    #demo-ripple.go { animation: rip .5s ease-out; }
    @keyframes rip { from { opacity:1; transform:scale(.3) } to { opacity:0; transform:scale(1.6) } }
    #demo-cap { position:fixed; left:50%; bottom:28px; transform:translate(-50%, 12px); z-index:2147483645; opacity:0;
      max-width:900px; padding:14px 22px; border-radius:14px; background:rgba(15,23,20,.88); color:#fff;
      font: 500 17px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; box-shadow:0 10px 30px rgba(0,0,0,.25);
      transition: opacity .35s ease, transform .35s ease; pointer-events:none; text-align:center; }
    #demo-cap.show { opacity:1; transform:translate(-50%, 0); }
    #demo-cap b { display:block; font-weight:700; font-size:13px; letter-spacing:.12em; text-transform:uppercase; color:#86efac; margin-bottom:3px; }
  \`;
  const mount = () => {
    if (document.getElementById('demo-cursor')) return;
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    const c = document.createElement('div'); c.id = 'demo-cursor';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const r = document.createElement('div'); r.id = 'demo-ripple';
    const cap = document.createElement('div'); cap.id = 'demo-cap';
    document.body.append(c, r, cap);
    const pos = window.__demoPos || { x: 720, y: 450 };
    c.style.left = pos.x + 'px'; c.style.top = pos.y + 'px';
    addEventListener('mousemove', e => { window.__demoPos = { x: e.clientX, y: e.clientY }; c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', e => { c.classList.add('down'); r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
      r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); }, true);
    addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
})();`;

const card = (title, sub, foot) => `<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;
  background:radial-gradient(1200px 700px at 30% 20%, #dcfce7, #f8faf9 60%);font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#0f1714">
  <div style="text-align:center">
    <div style="width:84px;height:84px;margin:0 auto 28px;border-radius:22px;background:#15803d;display:grid;place-items:center;box-shadow:0 12px 30px rgba(21,128,61,.35)">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>
    </div>
    <div style="font-size:64px;font-weight:800;letter-spacing:-.02em">${title}</div>
    <div style="font-size:24px;color:#3f5149;margin-top:14px;max-width:900px">${sub}</div>
    <div style="font-size:15px;color:#6b7c74;margin-top:34px;letter-spacing:.14em;text-transform:uppercase">${foot}</div>
  </div></body></html>`;

const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await ctx.addInitScript(OVERLAY);
const p = await ctx.newPage();

// --- screencast capture
const cdp = await ctx.newCDPSession(p);
let n = 0; const meta = [];
cdp.on('Page.screencastFrame', async f => {
  const file = `${OUT}/${String(n++).padStart(6, '0')}.jpg`;
  fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
  meta.push({ file, t: f.metadata.timestamp });
  try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
});
const startCast = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 2880, maxHeight: 1800, everyNthFrame: 1 });

// --- helpers
const wait = ms => p.waitForTimeout(ms);
const caption = async (title, text, hold = 0) => {
  await p.evaluate(([t, x]) => { const c = document.getElementById('demo-cap'); if (!c) return;
    c.classList.remove('show'); setTimeout(() => { c.innerHTML = (t ? `<b>${t}</b>` : '') + x; c.classList.add('show'); }, 180); }, [title, text]);
  if (hold) await wait(hold);
};
const hideCaption = () => p.evaluate(() => document.getElementById('demo-cap')?.classList.remove('show'));
let mouse = { x: 720, y: 450 };
const moveTo = async (x, y, steps = 28) => { await p.mouse.move(x, y, { steps }); mouse = { x, y }; };
const point = async (loc, dx = 0.5, dy = 0.5) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await moveTo(b.x + b.width * dx, b.y + b.height * dy);
  return b;
};
const click = async loc => { await point(loc); await wait(250); await p.mouse.down(); await wait(90); await p.mouse.up(); await wait(300); };
const scrollBy = async (dy, ms = 1400) => {
  await p.evaluate(([dy, ms]) => new Promise(res => {
    const y0 = scrollY, t0 = performance.now();
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = now => { const t = Math.min(1, (now - t0) / ms); scrollTo(0, y0 + dy * ease(t)); t < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  }), [dy, ms]);
  await wait(200);
};
const scrollToEl = async (loc, offset = 90, ms = 1400) => {
  const y = await loc.evaluate((el, off) => el.getBoundingClientRect().top - off, offset);
  await scrollBy(y, ms);
};
const nav = async (name) => {
  await click(p.locator('aside, nav').getByRole('link', { name, exact: true }).first());
  await p.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await wait(700);
};

// --- warm up (not recorded): log in once so every route is compiled and the session cookie exists
const email = process.env.DEMO_EMAIL, pw = process.env.DEMO_PW;
{
  const w = await ctx.newPage();
  await w.goto(BASE + '/login');
  await w.fill('#email', email); await w.fill('#password', pw);
  await Promise.all([w.waitForURL('**/dashboard**', { timeout: 30000 }), w.click('button:has-text("Sign In")')]);
  for (const r of ['', 'historical', 'simulation', 'social-posts', 'label', 'model', 'users'])
    await w.goto(`${BASE}/dashboard/${r}`, { waitUntil: 'networkidle', timeout: 60000 });
  await w.close();
  await ctx.clearCookies(); // record a real sign-in
}

// ===== SCENE 0: title
await p.setContent(card('Project HANDA', 'Class-suspension recommendations for Olongapo City, powered by a Random Forest trained on historical weather and suspension data', 'Product demo'));
await startCast();
await wait(4200);

// ===== SCENE 1: sign in
await p.goto(BASE + '/login', { waitUntil: 'networkidle' });
await caption('Sign in', 'Role-based access: admins, LGU staff and viewers each get their own permissions');
await click(p.locator('#email'));
await p.locator('#email').pressSequentially(email, { delay: 45 });
await click(p.locator('#password'));
await p.locator('#password').pressSequentially(pw, { delay: 55 });
await wait(400);
await click(p.getByRole('button', { name: 'Sign In' }));
await p.waitForURL('**/dashboard**', { timeout: 30000 });
await p.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
await wait(1200);

// ===== SCENE 2: dashboard
await caption('Live 24-hour outlook', 'PAGASA rainfall warnings, TCWS storm signals and OpenWeatherMap forecasts run through the model in real time', 3800);
await point(p.getByText(/% confidence/).first()); await wait(900);
await point(p.getByText('Highest risk drivers', { exact: false }).first()); await wait(400);
await caption('Explainable', 'The outlook shows the forecast at peak risk, its data sources, and which drivers matter most', 3400);
await scrollToEl(p.getByText('Upcoming Forecast').first(), 80);
await caption('5-day forecast', 'Every 3-hour forecast step is scored by the same suspension model', 1500);
await point(p.getByText('Thu 2 AM').first()); await wait(500);
await moveTo(1150, 300, 40); await wait(1400);
await scrollToEl(p.getByText('Forecast Weather Map').first(), 80);
await caption('Forecast weather map', 'ECMWF rain, wind, cloud and temperature layers around Olongapo City');
await wait(3800);
await click(p.locator('[aria-label="Map layer"]').getByText('Wind', { exact: true }));
await wait(3200);
await scrollToEl(p.getByText('Model Risk Drivers').first(), 200);
await caption('What the model weighs', '3-day accumulated rainfall is the strongest signal, then max temperature and same-day rain', 1200);
await point(p.getByText('Model Risk Drivers').first()); await wait(400);
await moveTo(600, 560, 30); await wait(1800);
await point(p.getByText('Suspension Trend').first()); await wait(2000);

// ===== SCENE 3: historical
await hideCaption();
await nav('Historical Data');
await caption('Historical data', 'Suspension announcements scraped from the mayor’s Facebook page, the same records the study analyzes', 3200);
await scrollToEl(p.getByText('Historical Records').first(), 90);
const search = p.getByPlaceholder(/Search by date/);
await click(search);
await search.pressSequentially('Orange', { delay: 90 });
await caption('Searchable', 'Filter by date, rainfall warning level or risk', 2600);
await search.fill(''); await wait(300);

// ===== SCENE 4: simulation
await hideCaption();
await scrollBy(-(await p.evaluate(() => scrollY)), 600);
await nav('Scenario Simulation');
await caption('Replay a real suspension day', 'Recorded weather from an actual 2023–2024 suspension, scored by a model refit without that day (leave-one-out)', 1500);
await click(p.locator('#replay-day'));
await wait(700);
const opt = p.getByRole('option').nth(3);
await opt.waitFor({ timeout: 5000 }).catch(() => {});
if (await opt.count()) { await click(opt); } else { await p.keyboard.press('Escape'); }
await wait(500);
await click(p.getByRole('button', { name: 'Replay this day' }));
await p.waitForLoadState('networkidle').catch(() => {});
await wait(1200);
await moveTo(1150, 500, 30);
await wait(3600);
await caption('What-if scenarios', 'Enter any weather conditions, or start from a preset, and see how the model responds');
const preset = p.getByRole('button', { name: 'High Risk Preset' });
await scrollToEl(preset, 260, 900);
await click(preset);
await wait(800);
await click(p.locator('#rainfall'));
await p.locator('#rainfall').fill('');
await p.locator('#rainfall').pressSequentially('38', { delay: 120 });
await wait(600);
await click(p.getByRole('button', { name: 'Run Simulation' }));
await p.waitForLoadState('networkidle').catch(() => {});
await wait(900);
await moveTo(1150, 520, 30);
await caption('Simulated response', 'Suspension probability, recommendation and the affected school levels', 4200);

// ===== SCENE 5: post automation
await hideCaption();
await scrollBy(-(await p.evaluate(() => scrollY)), 600);
await nav('Post Automation');
await caption('Post automation', 'Queue, schedule and approve public advisories across Facebook, Instagram and X', 3000);
await click(p.getByRole('tab', { name: 'Calendar' }));
await wait(2200);
await click(p.getByRole('tab', { name: 'Queue' }));
await wait(700);

// ===== SCENE 6: label today
await hideCaption();
await nav('Label Today');
await caption('Human-in-the-loop labeling', 'Record what actually happened today; it is saved with live conditions as new training data', 2400);
for (const lvl of ['Elementary', 'High School']) { await click(p.getByText(lvl, { exact: true }).first()); await wait(350); }
await wait(1800);
for (const lvl of ['Elementary', 'High School']) { await click(p.getByText(lvl, { exact: true }).first()); await wait(250); } // leave the form untouched
await point(p.getByRole('button', { name: 'Save as training data' })); await wait(1400);

// ===== SCENE 7: model training
await hideCaption();
await p.keyboard.press('Escape'); await wait(700);
await nav('Model Training');
await caption('Model training with a promotion gate', 'A nightly job retrains to staging; an admin reviews accuracy, precision, recall and F1 before promoting it live', 2200);
await point(p.getByText('F1', { exact: true }).first()); await wait(1400);
await point(p.getByText('Live', { exact: true }).first()); await wait(1600);
await point(p.getByRole('button', { name: 'Retrain now' })); await wait(1600);

// ===== SCENE 8: users
await hideCaption();
await nav('User Management');
await caption('User management', 'Admins manage accounts and roles', 3200);
await hideCaption(); await wait(500);

// ===== SCENE 9: end card
await p.setContent(card('Project HANDA', 'Random Forest suspension recommendations, live weather inputs, and a human-reviewed retraining loop', 'Gordon College · BS Computer Science'));
await wait(4500);

await cdp.send('Page.stopScreencast');
await wait(300);
fs.writeFileSync('frames.json', JSON.stringify(meta));
console.log('frames', meta.length, 'duration', (meta.at(-1).t - meta[0].t).toFixed(1) + 's');
await browser.close();
