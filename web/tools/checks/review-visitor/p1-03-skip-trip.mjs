// Person 1: fresh visit, taps Skip as soon as she notices it (~1.5s), filters to small groups, opens Jaisalmer.
import { open, BASE, visibleText } from './lib.mjs';
const { page, shot, close } = await open('p1', { fresh: true });
const quoteTappable = () => page.evaluate(() => [...document.querySelectorAll('a,button')].filter(e => /get my quote/i.test(e.textContent || '')).some(e => {
  const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.bottom > 0 && r.top < innerHeight)) return false;
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t));
})).catch(() => false);

const t0 = Date.now();
await page.goto(BASE + '/', { waitUntil: 'commit' });
await page.waitForTimeout(Math.max(0, 1500 - (Date.now() - t0)));
const skip = page.getByText('SKIP', { exact: false }).first();
const box = await skip.boundingBox();
console.log('skip box', JSON.stringify(box));
const tSkip = Date.now() - t0;
await skip.tap();
let tOk = null;
while (Date.now() - t0 < 8000) { if (await quoteTappable()) { tOk = Date.now() - t0; break; } await page.waitForTimeout(50); }
console.log(`skip tapped at ${tSkip}ms; "Get my quote" tappable at ${tOk}ms (${tOk - tSkip}ms after skip)`);
await shot('03-after-skip');

// scroll to the trips and tap the "Small groups" chip
const chip = page.getByText('Small groups', { exact: true }).first();
await chip.scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, 250));
await page.waitForTimeout(400);
{ const b = await chip.boundingBox(); console.log('chip box', JSON.stringify(b)); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } // finger tap at the chip's centre
await page.waitForTimeout(900);
console.log('url after chip', page.url());
await page.evaluate(() => window.scrollBy(0, -200));
await page.waitForTimeout(500);
await shot('03-chip-smallgroups-a');
await page.evaluate(() => window.scrollBy(0, 700));
await page.waitForTimeout(700);
await shot('03-chip-smallgroups-b');
console.log('VISIBLE after chip:', await visibleText(page));

// open the Jaisalmer trip by its title
const trip = page.getByRole('link', { name: /Jaisalmer Desert Camp/ }).first();
console.log('trip href', await trip.getAttribute('href'));
const t1 = Date.now();
await trip.tap();
await page.waitForLoadState('load');
console.log('trip page load', Date.now() - t1, 'ms', page.url());
await page.waitForTimeout(1200);
await shot('03-trip-top');
const h = await page.evaluate(() => document.documentElement.scrollHeight);
console.log('TRIP PAGE HEIGHT', h);
let n = 1;
for (let y = 700; y < h && n < 14; y += 700, n++) {
  await page.evaluate(yy => window.scrollTo(0, yy), y);
  await page.waitForTimeout(700);
  await shot(`03-trip-f${String(n + 1).padStart(2, '0')}`);
}
console.log('TRIP TEXT:', (await page.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, '\n').slice(0, 5000));

// back to home in the same tab: does the intro play again?
await page.goBack({ waitUntil: 'load' });
await page.waitForTimeout(800);
await shot('03-back-home-0_8s');
console.log('back at', page.url(), 'skip visible on return:', await page.getByText('SKIP').first().isVisible().catch(() => false));
await close();
