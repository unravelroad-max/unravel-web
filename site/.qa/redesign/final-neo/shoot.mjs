// Final look at the served build: phone and desktop, top, trips, pop-up, call-back, full page.
import { chromium } from 'playwright-core';
const BASE = 'http://localhost:3240', OUT = decodeURIComponent(new URL('./', import.meta.url).pathname);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--headless=new'] });
const errors = [];
for (const [w, h] of [[390, 844], [360, 740], [1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, hasTouch: w < 500, isMobile: w < 500 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${w}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`));
  await p.goto(`${BASE}/?loader=off`, { waitUntil: 'networkidle' });
  await p.waitForSelector('dialog[open]'); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}popup-${w}.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}top-${w}.png` });
  await p.screenshot({ path: `${OUT}full-${w}.png`, fullPage: true });
  await p.locator('#trips').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('#trips').scrollIntoView()); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}trips-${w}.png` });
  await p.evaluate(() => scrollTo(0, 0));
  await p.getByRole('button', { name: 'Call me back' }).first().click(); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}callback-${w}.png` });
  const sx = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(w, 'sideways scroll px:', sx);
  await ctx.close();
}
// first visit with the intro playing
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const t0 = Date.now();
await p.goto(BASE + '/', { waitUntil: 'commit' });
await p.waitForTimeout(1800); await p.screenshot({ path: `${OUT}intro-390.png` });
await p.waitForSelector('dialog[open]', { timeout: 20000 });
console.log('first visit: pop-up open after ms', Date.now() - t0);
console.log('errors:', errors.length ? errors : 'none');
await b.close();
