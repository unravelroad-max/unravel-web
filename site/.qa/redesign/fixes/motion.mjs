// Task 6: how the trip cards enter, leave and reposition, frame by frame, so two builds can be compared.
//   LABEL=before node .qa/redesign/fixes/motion.mjs      records motion-before.json
//   LABEL=after node .qa/redesign/fixes/motion.mjs       records motion-after.json
//   node .qa/redesign/fixes/motion.mjs compare           prints both side by side
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BASE, DESKTOP, OUT, SLOW_4G, launch, phone, returning, throttle } from './lib.mjs';

const file = (label) => path.join(OUT, `motion-${label}.json`);

// Every frame: where each card is, how wide it is drawn (a scale shows as a width) and how opaque.
const RECORD = (ms) => {
  window.__f = [];
  const t0 = performance.now();
  const tick = () => {
    window.__f.push({
      t: Math.round(performance.now() - t0),
      cards: [...document.querySelectorAll('#trips li')].map((li) => {
        const r = li.getBoundingClientRect();
        return { key: li.querySelector('h3')?.textContent ?? '?', x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width * 10) / 10, o: Math.round(+getComputedStyle(li).opacity * 100) / 100 };
      }),
    });
    if (performance.now() - t0 < ms) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

function summary(frames) {
  const byKey = {};
  for (const fr of frames) for (const c of fr.cards) (byKey[c.key] ??= []).push({ t: fr.t, ...c });
  const first = frames.find((fr) => fr.cards.some((c) => c.o < 0.99))?.t ?? null;
  let fading = 0, fadeMs = 0, moving = 0, moveMs = 0, scaled = 0, minScale = 1, removedAt = null;
  const full = Math.max(...frames.flatMap((fr) => fr.cards.map((c) => c.w)));
  for (const seq of Object.values(byKey)) {
    const mid = seq.filter((s) => s.o > 0.01 && s.o < 0.99);
    if (mid.length) { fading++; fadeMs = Math.max(fadeMs, mid.at(-1).t - mid[0].t); }
    const pos = seq.map((s) => `${s.x},${s.y}`);
    const changes = pos.map((p, i) => (i && p !== pos[i - 1] ? seq[i].t : null)).filter((t) => t !== null);
    if (new Set(pos).size > 2) { moving++; moveMs = Math.max(moveMs, changes.at(-1) - changes[0]); }
    const narrow = Math.min(...seq.map((s) => s.w));
    if (narrow < full - 0.5) { scaled++; minScale = Math.min(minScale, Math.round((narrow / full) * 1000) / 1000); }
    if (seq.at(-1).t < frames.at(-1).t) removedAt = Math.max(removedAt ?? 0, seq.at(-1).t);
  }
  return { frames: frames.length, cardsAtStart: frames[0].cards.length, cardsAtEnd: frames.at(-1).cards.length, firstFadeFrameMs: first, cardsThatFade: fading, longestFadeMs: fadeMs, cardsThatTravel: moving, longestTravelMs: moveMs, cardsDrawnSmaller: scaled, smallestScale: minScale, lastCardRemovedAtMs: removedAt };
}

if (process.argv[2] === 'compare') {
  const [a, b] = ['before', 'after'].map((l) => JSON.parse(readFileSync(file(l), 'utf8')));
  let same = true;
  for (const name of Object.keys(a)) {
    const [x, y] = [a[name], b[name]];
    // Frame times jitter by a frame or two; counts and scale must match exactly.
    const close = (k, ms) => (x[k] === null || y[k] === null ? x[k] === y[k] : Math.abs(x[k] - y[k]) <= ms);
    const ok = ['cardsAtStart', 'cardsAtEnd', 'cardsThatFade', 'cardsThatTravel', 'cardsDrawnSmaller'].every((k) => x[k] === y[k]) && Math.abs(x.smallestScale - y.smallestScale) <= 0.012 && close('longestFadeMs', 40) && close('longestTravelMs', 40) && close('lastCardRemovedAtMs', 60);
    same &&= ok;
    console.log(`${ok ? 'same' : 'DIFF'} ${name}\n     before ${JSON.stringify(x)}\n     after  ${JSON.stringify(y)}`);
  }
  console.log(same ? '\nNo difference.' : '\nThe two builds differ.');
  process.exit(same ? 0 : 1);
}

const browser = await launch();
const out = {};
const fresh = async (view, { prefs = {}, reducedMotion = 'no-preference', early = false, slow = false } = {}) => {
  const context = await browser.newContext({ ...view, reducedMotion });
  await context.addInitScript(...returning(prefs));
  const page = await context.newPage();
  // Recording from the first frame of the document: what the cards do while the app starts.
  if (early) await page.addInitScript(`addEventListener('DOMContentLoaded', () => (${RECORD.toString()})(${early}))`);
  if (slow) await throttle(page, { cpu: 4, net: SLOW_4G });
  return page;
};
const switchTo = (page, value) => page.locator(`input[name="traveller-type"][value="${value}"]`).check({ force: true });
const toTrips = (page) => page.evaluate(() => document.getElementById('trips').scrollIntoView({ behavior: 'instant' }));

for (const [tag, view] of [['1440', DESKTOP], ['390', phone()]]) {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await fresh(view, { reducedMotion });
    await page.goto(`${BASE}/?loader=off`, { waitUntil: 'load' });
    await page.waitForTimeout(1500); // long after the app and anything it loads later have arrived
    await toTrips(page);
    await page.waitForTimeout(300);
    for (const [step, value] of [['cards leave (All to Solo)', 'solo'], ['cards swap (Solo to Couple)', 'couple'], ['cards enter (Couple to All)', 'all']]) {
      await page.evaluate(RECORD, 1200);
      await switchTo(page, value);
      await page.waitForTimeout(1400);
      out[`${tag}, ${reducedMotion === 'reduce' ? 'reduced motion' : 'motion allowed'}: ${step}`] = summary(await page.evaluate(() => window.__f));
    }
    // The slider: a budget that drops cards one after another.
    await page.evaluate(RECORD, 1200);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('#hero-budget').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('PageDown');
    await page.waitForTimeout(1400);
    out[`${tag}, ${reducedMotion === 'reduce' ? 'reduced motion' : 'motion allowed'}: slider, six big steps down`] = summary(await page.evaluate(() => window.__f));
    await page.context().close();
  }

  // While the app starts: a returning visitor whose saved choice (Solo) replaces the server's 12 cards with 4.
  for (const slow of [false, true]) {
    const page = await fresh(view, { prefs: { travellerType: 'solo' }, early: slow ? 9000 : 2500, slow });
    await page.goto(`${BASE}/?loader=off`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#trips li').length === 4, null, { timeout: 30000 });
    await page.waitForTimeout(700);
    const frames = await page.evaluate(() => window.__f);
    const cut = frames.findIndex((fr) => fr.cards.length === 4 && fr.cards.every((c) => c.o === 1));
    out[`${tag}: app start with Solo saved${slow ? ', slow 4G and 4x CPU' : ''}`] = summary(frames.slice(0, cut + 20));
    await page.context().close();
  }

  // A tap in the first moment the switch works (slow 4G, 4x CPU): is the card motion there yet?
  {
    const page = await fresh(view, { early: 12000, slow: true });
    await page.goto(`${BASE}/?loader=off`, { waitUntil: 'commit' });
    // Hydrated = React has put its props on the switch.
    await page.waitForFunction(() => { const el = document.querySelector('input[name="traveller-type"][value="solo"]'); return el && Object.keys(el).some((k) => k.startsWith('__reactProps')); }, null, { timeout: 30000, polling: 'raf' });
    await page.evaluate(() => (window.__tap = window.__f.at(-1)?.t ?? 0));
    await switchTo(page, 'solo');
    await page.waitForFunction(() => document.querySelectorAll('#trips li').length === 4, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const { frames, tap } = await page.evaluate(() => ({ frames: window.__f, tap: window.__tap }));
    out[`${tag}: Solo tapped the moment the app has started, slow 4G and 4x CPU`] = summary(frames.filter((fr) => fr.t >= tap - 50));
    await page.context().close();
  }
}

const label = process.env.LABEL ?? 'run';
writeFileSync(file(label), JSON.stringify(out, null, 1));
for (const [name, s] of Object.entries(out)) console.log(`${name}\n     ${JSON.stringify(s)}`);
await browser.close();
