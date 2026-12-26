// Frame rate of the budget slider and of the list, with the CPU slowed 4 times (CDP Emulation.setCPUThrottlingRate).
// Run: BASE=http://127.0.0.1:3271 node tools/checks/stays/frames.mjs   (needs the demo stays of tools/dev/seed-stays.php)
// How: a requestAnimationFrame loop in the page records the gap between frames while the motion runs, as compass/frames.mjs does.
// Headless Chrome paints at 60 a second, so a gap near 16.7 ms is a full frame; over 50 ms is a visible stall.
// Also lists every inline style property written during the run (should be transform, opacity and the ghost card's box)
// and anything still animating 3 seconds after the last motion (nothing should loop).
import { launch, open, BASE } from '../lib.mjs';
const browser = await launch();
const rows = [];
const gaps = (page, ms) => page.evaluate((dur) => new Promise((done) => {
  const out = []; let last = performance.now(); const end = last + dur;
  requestAnimationFrame(function tick(t) { out.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else done(out.slice(1)); });
}), ms);
const sum = (name, g) => {
  const s = [...g].sort((a, b) => a - b), avg = g.reduce((a, b) => a + b, 0) / g.length;
  rows.push(`${name}: ${g.length} frames, ${(1000 / avg).toFixed(1)} fps average, median gap ${s[s.length >> 1].toFixed(1)} ms, 95th ${s[Math.floor(s.length * 0.95)].toFixed(1)} ms, worst ${s[s.length - 1].toFixed(1)} ms, gaps over 50 ms: ${g.filter((x) => x > 50).length}`);
};
try {
  for (const [label, viewport, extra] of [['phone 390x844, touch', { width: 390, height: 844 }, { hasTouch: true, isMobile: true }], ['desktop 1440x900', { width: 1440, height: 900 }, {}]]) {
    const { ctx, page, errors } = await open(browser, { viewport, ...extra });
    page._allow404 = true;
    const cdp = await ctx.newCDPSession(page);
    const busy = () => page.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x += Math.sqrt(i); return performance.now() - t; });
    await page.goto(BASE + '/404-not-a-page/').catch(() => {});
    const fast = await busy();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const slow = await busy();
    rows.push(`${label}: the slowdown is real: the same loop took ${fast.toFixed(0)} ms, then ${slow.toFixed(0)} ms with the CPU slowed 4 times`);
    await page.addInitScript(() => {
      window.__props = new Set();
      new MutationObserver((list) => list.forEach((m) => { const el = m.target; if (el.style) for (let i = 0; i < el.style.length; i++) window.__props.add(el.style[i]); }))
        .observe(document, { attributes: true, attributeFilter: ['style'], subtree: true });
    });
    await page.goto(BASE + '/stays/', { waitUntil: 'domcontentloaded' });
    sum(`${label}: page arrives and the first cards come in (first 1.5 s)`, await gaps(page, 1500));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    // the slider dragged end to end and back in 3 s, the way a thumb does it: about 60 moves a second
    const box = await page.locator('[data-st-range]').boundingBox();
    const y = box.y + box.height / 2, x0 = box.x + 16, x1 = box.x + box.width - 16;
    const drag = gaps(page, 3200);
    await page.mouse.move(x1, y);
    await page.mouse.down();
    for (let i = 1; i <= 180; i++) { const k = i <= 90 ? i / 90 : 2 - i / 90; await page.mouse.move(x1 - (x1 - x0) * k, y); await page.waitForTimeout(12); }
    await page.mouse.up();
    sum(`${label}: slider dragged from the top to the bottom and back (180 moves; 12 cards leaving, closing up and returning)`, await drag);

    // the keyboard held down: 20 steps
    await page.focus('[data-st-range]');
    const keys = gaps(page, 1600);
    for (let i = 0; i < 20; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(50); }
    sum(`${label}: ArrowLeft 20 times, one every 50 ms`, await keys);

    // people changed: every price on the page is rewritten and the order can change
    const step = gaps(page, 1500);
    for (let i = 0; i < 4; i++) { await page.click('[data-st-step="1"]'); await page.waitForTimeout(250); }
    sum(`${label}: plus pressed 4 times (every card re-priced and re-ordered)`, await step);

    await page.keyboard.press('End');
    await page.waitForTimeout(600);
    const h = await page.evaluate(() => document.body.scrollHeight - innerHeight);
    const scroll = gaps(page, 3200);
    await page.evaluate((to) => new Promise((done) => { const t0 = performance.now(); requestAnimationFrame(function tick(t) { const k = Math.min(1, (t - t0) / 3000); window.scrollTo(0, to * k); if (k < 1) requestAnimationFrame(tick); else done(); }); }), h);
    sum(`${label}: scrolling the whole list in 3 s (${h} px${viewport.width < 1024 ? ', the budget strip stuck to the top' : ''})`, await scroll);

    await page.waitForTimeout(3000);
    const still = await page.evaluate(() => ({
      running: document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName || a.transitionProperty || 'waapi'),
      props: [...window.__props].sort(), styled: document.querySelectorAll('[data-st-card][style]:not([style=""])').length,
    }));
    rows.push(`${label}: 3 s after the last motion, running animations: ${still.running.join(', ') || 'none'}; cards still carrying an inline style: ${still.styled}`);
    rows.push(`${label}: inline style properties written during the whole run: ${still.props.join(', ')}`);
    rows.push(`${label}: console errors: ${errors.join(' | ') || 'none'}`);
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(rows.join('\n'));
