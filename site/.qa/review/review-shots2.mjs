import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const BASE = 'http://localhost:3212';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto(`${BASE}/?loader=off`); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
// What the page looks like at the hero while the slider moves: is any trip feedback in view?
const info = await p.evaluate(() => {
  const el = document.getElementById('hero-budget');
  const tripsTop = document.getElementById('trips').getBoundingClientRect().top + scrollY;
  const live = [...document.querySelectorAll('[aria-live],[role=status]')].map((e) => e.outerHTML.slice(0, 160));
  const spine = document.querySelector('[aria-hidden].pointer-events-none.absolute');
  const cs = spine ? getComputedStyle(spine) : null;
  return { sliderBottom: el.getBoundingClientRect().bottom, tripsTop, live, spine: cs && { opacity: cs.opacity, width: cs.width, left: spine.getBoundingClientRect().left } };
});
console.log(JSON.stringify(info, null, 1));
// Loader mid-frame at 390 with car closest (t=1.1) and a 360x740 Android
await c.close();
for (const [w, h] of [[390, 844], [360, 740]]) {
  const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const q = await c2.newPage();
  await q.goto(`${BASE}/?loaderT=1.1`); await q.waitForTimeout(700);
  await q.screenshot({ path: path.join(OUT, `${w}-loader-1.1.png`) });
  await c2.close();
}
await browser.close();
