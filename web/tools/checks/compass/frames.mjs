// Frame rate of the needle and of scrolling, with the CPU slowed 4 times (CDP Emulation.setCPUThrottlingRate).
// Run: BASE=http://127.0.0.1:8022 node tools/checks/compass/frames.mjs
// How: a requestAnimationFrame loop in the page records the gap between frames while the motion runs.
// Headless Chrome paints at 60 a second, so a gap near 16.7 ms is a full frame; over 50 ms is a visible stall.
// Also lists what anime.js and CSS are animating (should be transform, opacity and the stroke of the ground lines)
// and anything still animating 6 seconds after the page settled (nothing should loop).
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
    // record every property name any Web Animation or inline style animation touches
    await page.addInitScript(() => {
      window.__props = new Set();
      new MutationObserver((list) => list.forEach((m) => { const el = m.target; if (el.style) for (let i = 0; i < el.style.length; i++) window.__props.add(el.style[i]); }))
        .observe(document, { attributes: true, attributeFilter: ['style'], subtree: true });
    });
    const load = page.goto(BASE + '/trips/', { waitUntil: 'domcontentloaded' });
    await load;
    sum(`${label}: page arrives, the dial assembles and the needle swings in (first 2.6 s)`, await gaps(page, 2600));
    await page.waitForTimeout(800);

    // the needle swinging between places, driven the way a visitor drives it
    const swing = gaps(page, 2400);
    if (extra.hasTouch) {
      await page.evaluate(() => { const r = document.querySelector('[data-cp-row="kashmir-couple"]').getBoundingClientRect(); window.scrollTo({ top: window.scrollY + r.top - 40, behavior: 'smooth' }); });
    } else {
      await page.hover('.cp-dial [data-cp-aim="kashmir-couple"]');
      await page.waitForTimeout(700);
      await page.hover('.cp-dial [data-cp-aim="meghalaya"]');
    }
    sum(`${label}: needle swings to another place (${extra.hasTouch ? 'smooth scroll brings the top of the Kashmir row under the strip' : 'pointer on Kashmir, then Meghalaya'})`, await swing);

    // the starting city: needle re-aims, four marks travel round the bezel, the numbers roll
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(900);
    const city = gaps(page, 2000);
    await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
    sum(`${label}: starting city changed to Delhi (needle, marks and numbers together)`, await city);

    // scrolling the whole ledger: letters, ground lines and count-ups start as the rows arrive
    await page.waitForTimeout(600);
    const h = await page.evaluate(() => document.body.scrollHeight - innerHeight);
    const scroll = gaps(page, 4200);
    await page.evaluate((to) => new Promise((done) => { const t0 = performance.now(); requestAnimationFrame(function step(t) { const k = Math.min(1, (t - t0) / 4000); window.scrollTo(0, to * k); if (k < 1) requestAnimationFrame(step); else done(); }); }), h);
    sum(`${label}: scrolling the whole page in 4 s (${h} px)`, await scroll);

    await page.waitForTimeout(6000);
    const still = await page.evaluate(() => ({
      running: document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a.animationName || a.transitionProperty || 'waapi') + (a.effect && a.effect.getTiming().iterations === Infinity ? ' (endless)' : '')),
      props: [...window.__props].sort(),
    }));
    const frozen = await page.evaluate(() => new Promise((done) => { const a = document.querySelector('.cp-dial [data-cp-needle]').style.transform; setTimeout(() => done(a === document.querySelector('.cp-dial [data-cp-needle]').style.transform), 1000); }));
    rows.push(`${label}: 6 s after the last motion, running animations: ${still.running.join(', ') || 'none'}; needle at rest: ${frozen}`);
    rows.push(`${label}: inline style properties written during the whole run: ${still.props.join(', ')}`);
    rows.push(`${label}: console errors: ${errors.join(' | ') || 'none'}`);
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(rows.join('\n'));
