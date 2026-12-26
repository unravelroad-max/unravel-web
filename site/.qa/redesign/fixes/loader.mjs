// Task 1: the intro's inline script. Four proofs.
//  1. Frozen frames at 1.6 s and 3.75 s, 390x844, pixel for pixel against the frames kept in .qa/final/.
//  2. A normal first visit plays the whole intro, then the pop-up opens.
//  3. Slow 4G, 4x CPU: Skip tapped at first paint, before the app has loaded, ends the intro at once.
//  4. Script requests blocked: a first visit ends on the readable page by itself.
// Run from site/: node .qa/redesign/fixes/loader.mjs   -> loader-*.png beside this file
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BASE, FINAL, OUT, SLOW_4G, finish, launch, note, phone, pixelDiff, throttle } from './lib.mjs';

const browser = await launch();
const state = (page) =>
  page.evaluate(() => {
    const o = document.getElementById('ur-intro');
    const top = document.elementFromPoint(195, 400);
    return {
      t: Math.round(performance.now()),
      overlayShown: !!o && getComputedStyle(o).display !== 'none',
      sceneDrawn: !!o?.querySelector('#l6car'),
      sliding: !!o?.style.transform,
      dialogOpen: !!document.querySelector('dialog[open]'),
      elementAtCentre: top ? `${top.tagName.toLowerCase()}${top.id ? '#' + top.id : ''}` : null,
      seen: sessionStorage.getItem('ur:intro'),
      htmlOverflow: document.documentElement.style.overflow,
      inert: document.querySelectorAll('[inert]').length,
    };
  });

// 1. frozen frames
for (const t of [1.6, 3.75]) {
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  await page.goto(`${BASE}/?loaderT=${t}`);
  await page.waitForTimeout(700);
  const now = await page.screenshot({ path: path.join(OUT, `loader-390-frozen-${t}.png`) });
  const diff = await pixelDiff(page, now, readFileSync(path.join(FINAL, `390-loader-${t}.png`)));
  note(diff.changed === 0, `frozen frame t=${t}: ${diff.size ? `sizes differ, ${diff.size}` : `${diff.changed} of ${diff.total} pixels differ from .qa/final/390-loader-${t}.png`}`);
  // The frozen frame must also outlive the inline script's timer: it is a scene that has started.
  await page.waitForTimeout(4500);
  const later = await page.screenshot();
  const held = await pixelDiff(page, later, now);
  note(held.changed === 0, `frozen frame t=${t}: still the same frame 5.2 s after load (${held.changed} pixels changed)`);
  await context.close();
}

// 2. normal first visit: the whole intro, then the pop-up
{
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/`, { waitUntil: 'commit' });
  await page.waitForFunction(() => !!document.querySelector('#ur-intro #l6car'), null, { polling: 'raf' });
  const started = await state(page);
  await page.waitForTimeout(2000);
  const mid = await state(page);
  await page.screenshot({ path: path.join(OUT, 'loader-390-normal-2s.png') });
  await page.waitForFunction(() => !!document.getElementById('ur-intro')?.style.transform, null, { polling: 'raf' });
  const slide = await state(page);
  await page.waitForFunction(() => !document.getElementById('ur-intro'), null, { polling: 'raf' });
  const gone = await state(page);
  await page.waitForSelector('dialog[open]');
  const popup = await state(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'loader-390-normal-popup.png') });
  const drive = slide.t - started.t;
  note(mid.overlayShown && mid.sceneDrawn && !mid.sliding, `normal run: scene drawn at ${started.t} ms, still playing 2 s later`);
  note(drive > 4700 && drive < 5100, `normal run: the drive lasts ${drive} ms before the slide starts (T_END is 4800)`);
  note(gone.t - slide.t > 700 && gone.t - slide.t < 1000, `normal run: the slide takes ${gone.t - slide.t} ms (800 ms timer)`);
  note(popup.dialogOpen && popup.inert === 0 && popup.htmlOverflow !== undefined, `normal run: pop-up open at ${popup.t} ms, ${popup.inert} inert elements left, session marked "${popup.seen}"`);
  note(errors.length === 0, `normal run: ${errors.length} page errors ${errors.join(' | ')}`);
  await context.close();
}

// 2b. Skip tapped while the scene plays still slides it away (the inline listener must stand aside)
{
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'commit' });
  await page.waitForFunction(() => !!document.querySelector('#ur-intro #l6car'), null, { polling: 'raf' });
  await page.waitForTimeout(1000);
  await page.locator('#ur-intro button').tap();
  await page.waitForTimeout(200);
  const s = await state(page);
  note(s.overlayShown && s.sliding, `Skip while the scene plays: the overlay slides away as before (shown ${s.overlayShown}, sliding ${s.sliding})`);
  await page.waitForSelector('dialog[open]');
  await context.close();
}

// 3. Skip before the app has loaded (slow 4G, 4x CPU), as tests/perf/extra.mjs does. Twice: tapped at first paint,
// and 900 ms later, when React has taken over the document's events but has not hydrated the page yet.
for (const wait of [0, 900]) {
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__paint = null;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.name === 'first-paint' && (window.__paint = Math.round(e.startTime)))).observe({ type: 'paint', buffered: true });
  });
  await throttle(page, { cpu: 4, net: SLOW_4G });
  await page.goto(`${BASE}/`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__paint !== null, null, { timeout: 60000, polling: 50 });
  await page.waitForTimeout(wait);
  // The page behind is not inert yet: Tab must not put focus on something hidden behind the overlay.
  const focus = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab');
    focus.push(await page.evaluate(() => { const el = document.activeElement; return el.closest('#ur-intro') ? `Skip (${el.getAttribute('aria-label')})` : `${el.tagName.toLowerCase()} behind the overlay`; }));
  }
  const before = await state(page);
  note(focus.every((f) => f.startsWith('Skip')), `slow 4G, 4x, ${wait} ms after first paint: three Tab presses before the app has loaded land on ${focus.join(' | ')}`);
  const skip = await page.locator('#ur-intro button').boundingBox();
  await page.touchscreen.tap(skip.x + skip.width / 2, skip.y + skip.height / 2);
  const afterTap = await state(page);
  await page.screenshot({ path: path.join(OUT, `loader-390-slow-skip-at-paint-plus-${wait}.png`) });
  const label = `slow 4G, 4x, Skip ${wait} ms after first paint`;
  note(before.overlayShown && !before.sceneDrawn, `${label}: before the tap (${before.t} ms) the dark screen is up and the app has not started`);
  note(!afterTap.overlayShown && afterTap.elementAtCentre !== 'div#ur-intro', `${label}: straight after the tap (${afterTap.t} ms) the overlay is gone; the centre of the screen is ${afterTap.elementAtCentre}`);
  await page.waitForSelector('dialog[open]', { timeout: 60000 });
  const popup = await state(page);
  note(popup.inert === 0 && popup.seen === '1' && popup.t < 6000, `${label}: the app then loads and the pop-up opens at ${popup.t} ms with no intro played; session marked "${popup.seen}"`);
  await context.close();
}

// 3b. A tap anywhere on the dark screen, not only on Skip
{
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  await page.route('**/_next/static/chunks/**', (r) => r.abort());
  await page.goto(`${BASE}/`, { waitUntil: 'commit' });
  await page.waitForSelector('#ur-intro[data-play]');
  await page.touchscreen.tap(195, 500);
  await page.waitForTimeout(100);
  const s = await state(page);
  note(!s.overlayShown, `scripts blocked: a tap in the middle of the dark screen ends the intro (overlay shown: ${s.overlayShown})`);
  await context.close();
}

// 4. scripts never arrive. 360x740 and 9 s is the case the accessibility audit measured (its finding 4).
for (const [label, url, view, total] of [['first visit /', '/', phone(), 8000], ['first visit / at 360x740', '/', phone(360, 740), 9000], ['first visit /?loader=off', '/?loader=off', phone(), 8000]]) {
  const context = await browser.newContext(view);
  const page = await context.newPage();
  await page.route('**/_next/static/chunks/**', (r) => r.abort());
  await page.goto(BASE + url, { waitUntil: 'commit' });
  await page.waitForTimeout(3000);
  const at3 = await state(page);
  let endedAt = null;
  if (at3.overlayShown) {
    await page.waitForFunction(() => getComputedStyle(document.getElementById('ur-intro')).display === 'none', null, { timeout: 10000, polling: 50 });
    endedAt = (await state(page)).t;
  }
  await page.waitForTimeout(Math.max(0, total - (await state(page)).t));
  const s = await state(page);
  const name = `loader-no-js-${label.replace(/[^a-z0-9]+/gi, '-')}.png`;
  await page.screenshot({ path: path.join(OUT, name) });
  const h1 = await page.locator('h1').first().isVisible();
  await page.keyboard.press('Tab');
  const tab = await page.evaluate(() => (document.activeElement.textContent || document.activeElement.tagName).trim().slice(0, 30));
  note(!s.overlayShown && h1, `scripts blocked, ${label}: after ${total / 1000} s the overlay is ${s.overlayShown ? 'still up' : 'gone'}${endedAt ? ` (it ended at ${endedAt} ms)` : ''}, the headline is ${h1 ? 'visible' : 'hidden'}, centre is ${s.elementAtCentre}, Tab goes to "${tab}" (${name})`);
  await context.close();
}

// 5. Where the 4 s wait falls on slow connections, nothing tapped. On slow 4G the app must still win the race and
// play the whole intro. On the audit's 3G profile the wait wins: reported, not judged.
for (const [label, cpu, net, mustPlay] of [
  ['slow 4G, 4x CPU', 4, SLOW_4G, true],
  ['slow 4G, 6x CPU', 6, SLOW_4G, true],
  ['3G (400 kbps, 400 ms), 6x CPU', 6, { offline: false, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8, latency: 400 }, null],
]) {
  const context = await browser.newContext(phone(360, 740));
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__t = {};
    const tick = () => {
      const o = document.getElementById('ur-intro');
      if (o && !window.__t.shown && getComputedStyle(o).display !== 'none') window.__t.shown = Math.round(performance.now());
      if (o && !window.__t.scene && o.querySelector('#l6car')) window.__t.scene = Math.round(performance.now());
      if (window.__t.shown && !window.__t.hidden && (!o || !o.isConnected || getComputedStyle(o).display === 'none')) window.__t.hidden = Math.round(performance.now());
      if (!window.__t.popup && document.querySelector('dialog[open]')) window.__t.popup = Math.round(performance.now());
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await throttle(page, { cpu, net });
  await page.goto(`${BASE}/`, { waitUntil: 'commit' });
  await page.waitForSelector('dialog[open]', { timeout: 90000 });
  await page.waitForTimeout(200);
  const t = await page.evaluate(() => window.__t);
  const played = !!t.scene;
  const text = `${label}, nothing tapped: dark screen from ${t.shown} ms, ${played ? `scene started at ${t.scene} ms (${t.shown + 4000 - t.scene} ms before the wait would have ended it)` : 'the scene never started: the wait ended the intro'}, page uncovered at ${t.hidden} ms, pop-up at ${t.popup} ms`;
  if (mustPlay === null) console.log(`info ${text}`);
  else note(played === mustPlay && t.hidden - t.scene > 5400, text);
  await context.close();
}

await finish(browser);
