// The audit's border check reads a strip at the bounding box's left edge. The headline tag is tilted 3 degrees, so its
// real edge at mid-height is a few px inside that box. This walks across the real edge and prints what is painted.
// Also: at every Tab stop on a phone, is the floating button both visible and over the focused control?
import { chromium } from 'playwright-core';
import { PNG } from '/home/recruitkr-server/unraveled road/site/node_modules/playwright-core/lib/utilsBundle.js';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const seen = () => { localStorage.setItem('ur:prefs', JSON.stringify({ hasOnboarded: true })); sessionStorage.setItem('ur:intro', '1'); };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.addInitScript(seen);
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  const b = await page.locator('h1 .tag-zero').boundingBox();
  const y = Math.round(b.y + b.height / 2), x0 = Math.round(b.x) - 4;
  const png = PNG.sync.read(await page.screenshot({ clip: { x: x0, y, width: 16, height: 1 } }));
  const px = []; for (let i = 0; i < 16; i++) px.push([png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]]);
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  console.log('1440 headline tag, mid-height, from 4px left of its box:', px.map(hex).join(' '));
  const outside = px[0], inside = px[15], line = px.reduce((m, c) => (lum(c) < lum(m) ? c : m));
  console.log(`   line ${hex(line)} vs page ${hex(outside)}: ${ratio(line, outside)}:1 | vs the tag's fill ${hex(inside)}: ${ratio(line, inside)}:1`);
  await page.close();
}
for (const [w, h] of [[390, 844], [360, 680]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.addInitScript(seen);
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  let stops = 0, covered = 0, floatStops = 0; const list = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(350);
    const r = await page.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const f = document.querySelector('a[aria-label^="Plan on WhatsApp"]'); const cs = getComputedStyle(f);
      const shown = cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0;
      const a = (e.type === 'radio' ? e.closest('label') : e).getBoundingClientRect(), b = f.getBoundingClientRect();
      const over = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return { isFloat: e === f, shown, over: e === f ? 0 : over, what: (e.textContent || e.id || e.value || '').trim().slice(0, 24) };
    });
    if (!r) break;
    stops++; if (r.isFloat) { floatStops++; if (!r.shown) list.push('the floating button took focus while hidden'); break; }
    if (r.shown && r.over > 0) { covered++; list.push(`${r.what} (${Math.round(r.over)}px2)`); }
  }
  console.log(`${w}x${h}: ${stops} Tab stops; the visible floating button is over the focused control at ${covered}${list.length ? ': ' + list.join('; ') : ''}; it took focus itself ${floatStops} time(s), at the end`);
  await page.close();
}
await browser.close();
