// When the filter changes, do trip cards slide or scale, or only fade? With and without reduced motion.
import { launch, open, VIEWS, save } from './lib.mjs';
const browser = await launch();
const out = {};
for (const mode of ['reduce', 'no-preference']) for (const w of ['390', '1440']) {
  const page = await open(browser, { view: VIEWS[w], context: { reducedMotion: mode }, wait: 800 });
  await page.evaluate(() => document.getElementById('trips').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__f = [];
    const t0 = performance.now();
    const tick = () => {
      window.__f.push({ t: Math.round(performance.now() - t0), cards: [...document.querySelectorAll('#trips li')].map((li) => { const r = li.getBoundingClientRect(), cs = getComputedStyle(li), inner = li.firstElementChild ? getComputedStyle(li.firstElementChild) : cs; return { key: li.querySelector('h3')?.innerText ?? '?', x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), o: Math.round(Math.min(+cs.opacity, +inner.opacity) * 100) / 100 }; }) });
      if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.locator('input[name="traveller-type"][value="solo"]').check({ force: true });
  await page.waitForTimeout(1700);
  const f = await page.evaluate(() => window.__f);
  const byKey = {};
  for (const fr of f) for (const c of fr.cards) (byKey[c.key] ??= []).push({ t: fr.t, ...c });
  let movedCards = 0, maxPositions = 0, scaledCards = 0, fadeMs = 0;
  for (const seq of Object.values(byKey)) {
    const pos = [...new Set(seq.map((s) => `${s.x},${s.y}`))], widths = [...new Set(seq.map((s) => s.w))];
    if (pos.length > 2) movedCards++; // more than start and end = it travelled
    maxPositions = Math.max(maxPositions, pos.length);
    if (widths.length > 1) scaledCards++;
    const fading = seq.filter((s) => s.o > 0.02 && s.o < 0.98);
    if (fading.length) fadeMs = Math.max(fadeMs, fading.at(-1).t - fading[0].t);
  }
  const last = f.findLast((fr) => fr.cards.some((c) => c.o > 0.02 && c.o < 0.98));
  out[`${mode}-${w}`] = { frames: f.length, cardsSeen: Object.keys(byKey).length, cardsWithInBetweenPositions: movedCards, mostDistinctPositionsOfOneCard: maxPositions, cardsWhoseWidthChanged_scale: scaledCards, longestFadeMs: fadeMs, lastFrameWithAFadeMs: last?.t ?? 0 };
  console.log(`${mode} ${w}`, JSON.stringify(out[`${mode}-${w}`]));
  await page.context().close();
}
save('motion-cards.json', out);
await browser.close();
