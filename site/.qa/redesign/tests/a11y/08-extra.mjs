// Two extra probes:
//  A. Is the slider's thumb really under the floating WhatsApp button on a small phone? (what a tap on the thumb hits)
//  B. Android Chrome's page zoom on a phone: 390 and 360 wide at 150% and 200% are 260, 240, 195 and 180 CSS px wide.
//     WCAG 1.4.10 only asks for 320, so anything here is information, not a failure.
import { launch, save, phone, open, SHOTS } from './lib.mjs';
import { STATES } from './states.mjs';
import { CHECK } from './layout-check.mjs';
import path from 'node:path';
const browser = await launch();
const out = { thumb: [], zoom: [] };

for (const [w, h] of [[360, 640], [360, 680], [360, 720], [390, 660], [412, 660]]) {
  for (const url of ['/?loader=off', '/?loader=off&budget=60000']) {
    const page = await open(browser, { view: phone(w, h), url, wait: 600 });
    const r = await page.evaluate(() => {
      const s = document.getElementById('hero-budget');
      const b = s.getBoundingClientRect();
      const frac = (s.value - s.min) / (s.max - s.min);
      const x = b.left + 16 + (b.width - 32) * frac, y = b.top + b.height / 2; // thumb centre: travels from 1rem to 100% - 1rem
      const hit = document.elementFromPoint(x, y);
      const f = document.querySelector('a.fixed').getBoundingClientRect();
      const ox = Math.max(0, Math.min(x + 16, f.right) - Math.max(x - 16, f.left)), oy = Math.max(0, Math.min(y + 16, f.bottom) - Math.max(y - 16, f.top));
      return { scrollY, sliderInView: b.top >= 0 && b.bottom <= innerHeight, value: s.value, thumbCentre: [Math.round(x), Math.round(y)], hitAtThumbCentre: hit === s ? 'the slider' : `${hit.tagName.toLowerCase()} "${hit.closest('a,button')?.getAttribute('aria-label') ?? hit.closest('a,button')?.innerText ?? ''}"`, thumb32pxCoveredPx: `${Math.round(ox)}x${Math.round(oy)}`, floating: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)] };
    });
    // a real tap at the thumb centre: does the slider get it?
    let navigated = null;
    if (r.sliderInView) {
      const popup = page.context().waitForEvent('page', { timeout: 1500 }).catch(() => null);
      await page.route('**/wa.me/**', (rt) => rt.abort()).catch(() => {});
      await page.context().route('https://wa.me/**', (rt) => rt.abort());
      await page.touchscreen.tap(r.thumbCentre[0], r.thumbCentre[1]);
      const p2 = await popup;
      navigated = p2 ? 'opened ' + p2.url().split('?')[0] : (page.url().includes('wa.me') ? 'navigated to wa.me' : 'stayed on the page');
      await page.screenshot({ path: path.join(SHOTS, `float-over-thumb-${w}x${h}-${url.includes('60000') ? '60000' : 'max'}.png`) }).catch(() => {});
    }
    out.thumb.push({ viewport: `${w}x${h}`, url, ...r, tapAtThumbCentre: navigated });
    console.log(`${w}x${h} ${url.padEnd(28)} slider in view:${r.sliderInView} thumb at ${r.thumbCentre} -> hit: ${r.hitAtThumbCentre}; thumb covered ${r.thumb32pxCoveredPx} of 32x32; tap: ${navigated}`);
    await page.context().close();
  }
}

for (const [label, w, h] of [['390 at 150% page zoom', 260, 563], ['360 at 150%', 240, 493], ['390 at 200%', 195, 422], ['360 at 200%', 180, 370]]) {
  for (const name of ['home', 'solo-5000-empty', 'popup-1-who', 'popup-3-budget', 'callback-empty', 'callback-not-sent']) {
    const page = await STATES.find((s) => s.name === name).setup(browser, { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'valley');
    await page.waitForTimeout(300);
    const r = await page.evaluate(CHECK);
    r.collisions = r.collisions.filter((c) => !/^"(Unraveled Road|All|Solo|Couple|Corporate|Call me back|Personalise)" overlaps/.test(c));
    r.bar = await page.evaluate(() => { const b = document.querySelector('header'); window.scrollTo(0, 600); return null; });
    r.stuckBar = await page.evaluate(() => { const b = document.querySelector('header').getBoundingClientRect(); return { visiblePx: Math.round(Math.max(0, b.bottom)), shareOfViewport: Math.round((Math.max(0, b.bottom) / innerHeight) * 100) + '%' }; });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `zoom-${w}-${name}.png`) });
    out.zoom.push({ config: label, width: w, state: name, ...r });
    console.log(`${label.padEnd(24)} ${String(w).padEnd(4)} ${name.padEnd(18)} outside:${r.outside.length} clipped:${r.clipped.length} spills:${r.spills.length} collisions:${r.collisions.length}${r.dialog ? ` dialog fits:${r.dialog.fitsViewport} innerHScroll:${r.dialog.innerHScroll}` : ''} stuck bar ${r.stuckBar.visiblePx}px = ${r.stuckBar.shareOfViewport}`);
    for (const k of ['outside', 'clipped', 'spills', 'collisions']) for (const line of r[k].slice(0, 5)) console.log(`      ${k}: ${line}`);
    await page.context().close();
  }
}
save('extra.json', out);
await browser.close();
