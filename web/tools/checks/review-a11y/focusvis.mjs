// After each Tab: does the focused thing become fully visible (reveal motion), and is it hidden under a fixed/sticky bar?
import { launch, ctxPage, PAGES, BASE, save } from './lib.mjs';
const browser = await launch();
const STATE = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const box = el.matches('.ur-chip input') ? el.nextElementSibling : el;
  let op = 1; for (let n = box; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
  const r = box.getBoundingClientRect();
  const covers = [];
  for (const sel of ['.ur-bar.is-on', '.cp-strip', '.ur-sheet__head']) {
    const c = document.querySelector(sel); if (!c || c.contains(el)) continue;
    const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (sel === '.cp-strip' && cs.position !== 'sticky') continue;
    const b = c.getBoundingClientRect();
    const ix = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)), iy = Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
    const frac = r.width * r.height ? (ix * iy) / (r.width * r.height) : 0;
    if (frac > 0) covers.push(sel + ' ' + Math.round(frac * 100) + '%');
  }
  const below = r.top >= innerHeight || r.bottom <= 0;
  return { name: (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 45), op: +op.toFixed(2), covers, below, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
};
try {
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width);
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      console.log(`== ${p} @${width}`);
      for (let i = 0; i < 120; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(250);
        let s = await page.evaluate(STATE);
        if (!s) break;
        let waited = 250;
        while (s.op < 1 && waited < 3000) { await page.waitForTimeout(250); waited += 250; s = await page.evaluate(STATE); }
        if (s.op < 1 || s.covers.length || s.below || waited > 1250) console.log(`  ${String(i + 1).padStart(2)} ${s.name.padEnd(46)} op=${s.op} after ${waited}ms ${s.covers.join(',')} ${s.below ? 'OUT OF VIEW' : ''} rect ${s.top}-${s.bottom}/${s.vh}`);
      }
      // Shift+Tab back up from the end: the sticky strip at the top
      for (let i = 0; i < 40 && width === 390 && p === '/trips/'; i++) {
        await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(250);
        const s = await page.evaluate(STATE); if (!s) break;
        if (s.covers.length) console.log(`  back ${s.name.padEnd(42)} ${s.covers.join(',')} rect ${s.top}-${s.bottom}`);
      }
    }
    await ctx.close();
  }
} finally { await browser.close(); }
