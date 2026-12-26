// Full Tab pass of every page at 1440 and 390: order, visible indicator, obscured focus, focus on hidden things.
import { launch, ctxPage, PAGES, BASE, save } from './lib.mjs';
const browser = await launch();
const out = [];
const INFO = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (n) => { for (n = n.parentElement; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a === 1) return c; } return { r: 255, g: 255, b: 255 }; };
  const r = el.getBoundingClientRect();
  // the element that carries the ring: itself, or the chip's span
  let ringEl = el;
  if (el.matches('.ur-chip input')) ringEl = el.nextElementSibling;
  const s = getComputedStyle(ringEl);
  let ring = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? `${s.outlineWidth} ${s.outlineColor}` : 'NONE';
  let ringRatio = null;
  if (ring !== 'NONE') { const a = lum(parse(s.outlineColor)), b = lum(bgOf(ringEl)); ringRatio = +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2); }
  if (el.closest('.cp-mark')) { const h = getComputedStyle(el.querySelector('.cp-mark__halo')); ring = 'halo ' + h.strokeWidth + ' ' + h.stroke + ' op ' + h.opacity; }
  const rr = ringEl.getBoundingClientRect();
  const cx = Math.min(Math.max(rr.left + rr.width / 2, 0), innerWidth - 1), cy = rr.top + rr.height / 2;
  const top = document.elementFromPoint(cx, cy);
  const covered = top && !(el.contains(top) || top.contains(el) || ringEl.contains(top) || (el.closest('label') && el.closest('label').contains(top))) ? (top.className || top.tagName).toString().slice(0, 40) : '';
  const inView = rr.bottom > 0 && rr.top < innerHeight && rr.right > 0 && rr.left < innerWidth;
  const cs = getComputedStyle(el);
  let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
  const name = (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('alt') || (el.labels && el.labels[0] && el.labels[0].innerText) || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  return { tag: el.tagName.toLowerCase() + (el.type ? '[' + el.type + ']' : ''), cls: (el.className.baseVal ?? el.className).toString().slice(0, 40), name, w: Math.round(rr.width), h: Math.round(rr.height),
    ring, ringRatio, covered, inView, op: +op.toFixed(2), vis: cs.visibility, y: Math.round(rr.top + scrollY) };
};
try {
  for (const width of [1440, 390]) {
    const { ctx, page } = await ctxPage(browser, width);
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      const stops = [];
      for (let i = 0; i < 120; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(60);
        const s = await page.evaluate(INFO);
        if (!s) break;
        stops.push(s);
      }
      out.push({ page: p, width, stops });
      console.log(`\n== ${p} @${width}: ${stops.length} stops`);
      stops.forEach((s, i) => {
        const flags = [s.ring === 'NONE' ? 'NO-RING' : '', s.ringRatio !== null && s.ringRatio < 3 ? 'RING<3:' + s.ringRatio : '', s.covered ? 'COVERED-BY ' + s.covered : '', !s.inView ? 'OFFSCREEN' : '', s.op < 1 ? 'OPACITY ' + s.op : '', s.vis !== 'visible' ? 'VIS ' + s.vis : '', (s.w < 24 || s.h < 24) ? `SMALL ${s.w}x${s.h}` : ''].filter(Boolean).join(' ');
        console.log(`${String(i + 1).padStart(3)} ${s.tag.padEnd(16)} ${s.name.padEnd(50)} ${s.w}x${s.h} ${flags}`);
      });
    }
    await ctx.close();
  }
} finally { await browser.close(); }
save('tab.json', out);
