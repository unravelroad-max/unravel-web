// Hero at 1440 x 900, measured the way Hallmark's gates 44a, 44c and 79 read it (sloplint-render.mjs).
// Run from site/: QA_BASE=http://localhost:3251 node .qa/redesign/neo/built/hero.mjs
import { chromium } from 'playwright-core';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => { localStorage.setItem('ur:prefs', JSON.stringify({ travellerType: 'all', cityId: 'delhi', budget: 100000, hasOnboarded: true })); sessionStorage.setItem('ur:intro', '1'); });
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false; const b = el.getBoundingClientRect(); return b.width > 1 && b.height > 1; };
    const hero = document.querySelector('main section');
    const hb = hero.getBoundingClientRect();
    let cTop = Infinity, cBottom = -Infinity, low = '';
    for (const c of hero.querySelectorAll('*')) {
      if (!vis(c)) continue;
      const cs = getComputedStyle(c);
      const painted = (c.innerText || '').trim() || /^(SVG|IMG|CANVAS|VIDEO|PICTURE)$/.test(c.tagName) || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0;
      if (!painted) continue;
      const b = c.getBoundingClientRect();
      cTop = Math.min(cTop, b.top);
      if (Math.min(b.bottom, hb.bottom) > cBottom) { cBottom = Math.min(b.bottom, hb.bottom); low = c.tagName + '.' + String(c.className).slice(0, 30); }
    }
    const next = hero.nextElementSibling;
    const nextTop = next.querySelector('h2').getBoundingClientRect().top;
    const bar = document.querySelector('header').getBoundingClientRect().bottom;
    const panel = hero.querySelector('.panel').getBoundingClientRect();
    const h1 = document.getElementById('hero-title').getBoundingClientRect();
    return { bar, heroTop: hb.top, heroEnd: hb.bottom, cTop, cBottom, low, nextTop, band79: Math.min(innerHeight, nextTop) - cBottom, topPad: cTop - bar, bottomPad: Math.min(nextTop, hb.bottom + 240) - cBottom, panel: [panel.top, panel.bottom, panel.height], h1: [h1.top, h1.bottom], lead: parseFloat(getComputedStyle(hero.querySelector('p')).fontSize) };
  });
  const ok79 = r.band79 <= 160, ok44c = r.heroEnd >= h * 0.84 && r.heroEnd <= h + 8, ok44a = !(r.topPad > 24 && r.bottomPad < r.topPad - 8);
  console.log(`${w}x${h}`, JSON.stringify(r, (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v));
  console.log(`   gate 79 (band <= 160): ${ok79 ? 'pass' : 'FAIL'} ${Math.round(r.band79)}px | 44c (hero ends ${Math.round(h * 0.84)}..${h + 8}; 760 or later at 900): ${ok44c ? 'pass' : 'FAIL'} ${Math.round(r.heroEnd)} | 44a (below >= above - 8): ${ok44a ? 'pass' : 'FAIL'} above ${Math.round(r.topPad)} below ${Math.round(r.bottomPad)}`);
  await page.close();
}
await browser.close();
