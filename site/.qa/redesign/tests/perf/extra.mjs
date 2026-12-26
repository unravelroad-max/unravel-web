// Things a slow phone on mobile data would notice that the other scripts do not cover.
//  a. Slow 4G + 4x CPU, first visit: does Skip work while the dark screen is up but the app has not started?
//  b. The JavaScript never arrives (a dropped connection): what does the visitor see with and without the intro?
//  c. Slow 4G + 4x CPU, /?loader=off: first paint, when the pop-up covers the page, largest paint.
// Run: node extra.mjs   -> raw/extra.json, raw/extra-*.png
import path from 'node:path';
import { BASE, OBSERVE, RAW, SLOW_4G, launch, phone, returning, save, throttle } from './lib.mjs';

const browser = await launch();
const out = {};
const state = (page) => page.evaluate(() => {
  const o = document.getElementById('ur-intro');
  const top = document.elementFromPoint(195, 400);
  return { t: Math.round(performance.now()), overlayShown: !!o && getComputedStyle(o).display !== 'none', sceneDrawn: !!o?.querySelector('#l6car'), sliding: !!o?.style.transform, dialogOpen: !!document.querySelector('dialog[open]'), elementAtCentre: top ? `${top.tagName.toLowerCase()}${top.id ? '#' + top.id : ''}` : null, pageInert: document.querySelector('.on-ground')?.hasAttribute('inert') ?? false };
});

// a. Skip before the app has hydrated
{
  const context = await browser.newContext(phone(390, 844));
  const page = await context.newPage();
  await page.addInitScript(OBSERVE);
  await throttle(page, { cpu: 4, net: SLOW_4G });
  await page.goto(BASE + '/', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__obs?.paints.some((p) => p.name === 'first-paint'), null, { timeout: 60000, polling: 50 });
  const atPaint = await state(page);
  const skip = await page.locator('#ur-intro button').boundingBox();
  await page.touchscreen.tap(skip.x + skip.width / 2, skip.y + skip.height / 2);
  await page.waitForTimeout(300);
  const afterTap = await state(page);
  await page.screenshot({ path: path.join(RAW, 'extra-skip-before-hydration.png') });
  await page.waitForFunction(() => !document.getElementById('ur-intro'), null, { timeout: 60000 });
  const gone = await state(page);
  out.skipBeforeHydration = { atPaint, afterTap, introGoneAtMs: gone.t, skipWorked: afterTap.sliding };
  console.log('a. Skip tapped right after first paint (slow 4G, 4x):', JSON.stringify(out.skipBeforeHydration));
  await context.close();
}

// b. scripts never arrive
for (const [label, url, init] of [['first visit /', '/', null], ['first visit /?loader=off', '/?loader=off', null], ['returning visitor /', '/', returning()]]) {
  const context = await browser.newContext(phone(390, 844));
  const page = await context.newPage();
  if (init) await page.addInitScript(...init);
  await page.route('**/_next/static/chunks/**', (r) => r.abort());
  await page.goto(BASE + url, { waitUntil: 'commit' });
  await page.waitForTimeout(8000);
  const s = await state(page);
  await page.screenshot({ path: path.join(RAW, `extra-no-js-${label.replace(/[^a-z]+/gi, '-')}.png`) });
  (out.scriptsNeverArrive ??= {})[label] = s;
  console.log(`b. scripts blocked, ${label}, after 8 s:`, JSON.stringify(s));
  await context.close();
}

// c. loader off on slow 4G
for (const cpu of [4, 6]) {
  const context = await browser.newContext(phone(390, 844));
  const page = await context.newPage();
  await page.addInitScript(OBSERVE);
  await throttle(page, { cpu, net: SLOW_4G });
  await page.goto(BASE + '/?loader=off', { waitUntil: 'commit' });
  await page.waitForSelector('dialog[open]', { timeout: 60000 });
  const dialogAt = await page.evaluate(() => Math.round(performance.now()));
  await page.waitForTimeout(2500);
  const obs = await page.evaluate(() => window.__obs);
  (out.loaderOffSlow4g ??= []).push({ cpu, paints: obs.paints, lcp: obs.lcp, dialogOpenAtMs: dialogAt, longtasks: obs.longtasks, shifts: obs.shifts });
  console.log(`c. /?loader=off slow 4G ${cpu}x: paints ${JSON.stringify(obs.paints)}, LCP ${JSON.stringify(obs.lcp.at(-1))}, pop-up at ${dialogAt} ms, long tasks ${obs.longtasks.map((t) => t.dur).join(',')}, shifts ${JSON.stringify(obs.shifts.map((s) => [s.t, s.value, s.input]))}`);
  await context.close();
}

save('extra.json', out);
await browser.close();
