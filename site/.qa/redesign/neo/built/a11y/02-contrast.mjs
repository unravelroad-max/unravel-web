// Contrast measured in place. For every piece of visible text, every bordered control, every icon, the slider
// and the switch: the foreground is the computed colour, the background is the colour actually painted behind it,
// read from a screenshot (so overlaps, pills, scrims and opacity are all included).
// Usage: node 02-contrast.mjs            -> data/contrast.json and a console summary
import { THEMES, VIEWS, launch, save, ratio, hex, r2, SHOTS, open, sleep } from './lib.mjs';
import { STATES } from './states.mjs';
import path from 'node:path';

const browser = await launch();
const dctx = await browser.newContext();
const decoder = await dctx.newPage();
await decoder.goto('about:blank');

// ---- extra states for contrast only ----
const extra = [
  {
    // A selected option row: Solo is the saved type, the pop-up is reopened with "Personalise".
    name: 'popup-1-selected',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme, url: '/?loader=off&for=solo&budget=20000' });
      await page.locator('header button[aria-haspopup="dialog"]').first().click();
      await page.waitForSelector('dialog[open] [aria-pressed="true"]');
      await page.waitForTimeout(350);
      return page;
    },
  },
  {
    // "Request sent" cannot happen on this server (no webhook), so the API answer is mocked. Colours only.
    name: 'callback-sent-MOCKED',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await page.route('**/api/callback', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
      await page.getByRole('button', { name: 'Call me back', exact: true }).first().click();
      await page.fill('input[name="name"]', 'Asha Rao');
      await page.fill('input[name="phone"]', '9876543210');
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForTimeout(500);
      return page;
    },
  },
];
const WANT = ['show-all', 'home', 'solo-20000', 'solo-5000-empty', 'corporate', 'popup-1-who', 'popup-2-city', 'popup-3-budget', 'callback-empty', 'callback-invalid', 'callback-sending', 'callback-not-sent', 'callback-from-trip'];
const states = [...STATES.filter((s) => WANT.includes(s.name)), ...extra];

// ---- in the page: list what to measure ----
const COLLECT = () => {
  const dlg = document.querySelector('dialog[open]');
  const root = dlg ?? document.body;
  const sx = scrollX, sy = scrollY;
  const vis = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const opacityChain = (el) => {
    let o = 1;
    for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
    return o;
  };
  const where = (el) => {
    const parts = [];
    for (let e = el, i = 0; e && e !== document.body && i < 4; e = e.parentElement, i++) {
      parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.split(/\s+/).filter((c) => !c.includes(':') && !c.includes('[')).slice(0, 2).join('.') : ''));
    }
    return parts.join(' > ');
  };
  const section = (el) => (el.closest('dialog') ? 'dialog' : el.closest('header') ? 'top bar' : el.closest('footer') ? 'footer' : el.closest('article') ? 'trip card' : el.closest('section')?.id || (el.closest('section') ? 'hero' : 'page'));
  const skip = (el) => !el || !vis(el) || el.closest('script,style,noscript,[inert]') || (!dlg && el.closest('dialog')) || el.closest('#ur-intro');
  const R = (r) => ({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height });
  const out = [];

  // text nodes
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) {
    const s = n.nodeValue.trim();
    if (!s) continue;
    const el = n.parentElement;
    if (skip(el)) continue;
    const er = el.getBoundingClientRect();
    if (er.width <= 1 || er.height <= 1) continue; // sr-only
    const range = document.createRange();
    range.selectNodeContents(n);
    const rc = [...range.getClientRects()].find((q) => q.width > 1 && q.height > 1);
    if (!rc) continue;
    const cs = getComputedStyle(el);
    out.push({ kind: 'text', text: s.slice(0, 44), where: where(el), section: section(el), rect: R(rc), fg: cs.color, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight, 10), opacity: opacityChain(el), ariaDisabled: !!el.closest('[aria-disabled="true"],:disabled') });
  }
  // values shown inside selects and inputs
  for (const el of root.querySelectorAll('select, input[type="text"], input[type="tel"]')) {
    if (skip(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const shown = el.tagName === 'SELECT' ? el.selectedOptions[0]?.textContent : el.value;
    if (!shown) continue;
    out.push({ kind: 'text', text: 'value: ' + shown, where: where(el), section: section(el), rect: { x: r.left + sx + 10, y: r.top + sy + 8, w: Math.min(r.width - 50, 160), h: r.height - 16 }, fg: cs.color, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight, 10), opacity: opacityChain(el), ariaDisabled: false });
  }
  // anything with a visible border
  for (const el of root.querySelectorAll('*')) {
    if (skip(el)) continue;
    const cs = getComputedStyle(el);
    const bw = parseFloat(cs.borderLeftWidth);
    if (!(bw > 0) || cs.borderLeftStyle === 'none') continue;
    const m = cs.borderLeftColor.match(/[\d.]+/g).map(Number);
    if (m.length > 3 && m[3] === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    out.push({ kind: 'border', text: `${el.tagName.toLowerCase()} "${label}"`, where: where(el), section: section(el), rect: R(r), fg: cs.borderLeftColor, bw, style: cs.borderLeftStyle, opacity: opacityChain(el), state: el.getAttribute('aria-pressed') === 'true' ? 'selected' : el.getAttribute('aria-invalid') === 'true' ? 'invalid' : el.matches('.peer:checked ~ span, input:checked ~ span') ? 'selected' : '' });
  }
  // icons
  for (const el of root.querySelectorAll('svg')) {
    if (skip(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4) continue;
    const owner = el.closest('a,button,label,p,span,h3');
    out.push({ kind: 'icon', text: `icon in "${(owner?.getAttribute('aria-label') || owner?.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`, where: where(el), section: section(el), rect: R(r), fg: getComputedStyle(el).color, opacity: opacityChain(el) });
  }
  // sliders: filled track, empty track, thumb
  for (const el of root.querySelectorAll('input[type="range"]')) {
    if (skip(el)) continue;
    const r = el.getBoundingClientRect();
    const frac = (el.value - el.min) / (el.max - el.min);
    const cy = r.top + sy + r.height / 2;
    const tx = r.left + sx + 16 + (r.width - 32) * frac;
    out.push({ kind: 'slider', text: `slider #${el.id} value ${el.value}`, where: where(el), section: section(el), rect: R(r), frac, points: { above: [r.left + sx + r.width / 2, cy - 12], filled: frac > 0.08 ? [r.left + sx + 8, cy] : null, empty: frac < 0.9 ? [r.right + sx - 8, cy] : null, thumb: [tx, cy], thumbGap: [tx - 14.5, cy], ring1: [tx - 17.5, cy], ring2: [tx - 17, cy], ring3: [tx - 16.5, cy], ring4: [tx - 16, cy], ring5: [tx, cy - 16.5], ring6: [tx, cy - 17] } });
  }
  // the traveller switch: track, pill, label colours come from the text rows
  const group = !dlg && document.querySelector('[role="radiogroup"]');
  if (group) {
    const pill = group.querySelector('span[aria-hidden="true"]');
    const g = group.getBoundingClientRect(), p = pill.getBoundingClientRect();
    out.push({ kind: 'switch', text: 'switch pill against its track', where: where(group), section: 'top bar', rect: R(g), points: { pill: [p.left + sx + 8, p.top + sy + p.height / 2], track: [g.left + sx + g.width / 2 + (p.left > g.left + g.width / 2 ? -60 : 60), g.top + sy + 2], trackMid: [p.left > g.left + 20 ? g.left + sx + 12 : g.right + sx - 12, g.top + sy + g.height / 2], outside: [g.left + sx + g.width / 2, g.top + sy - 3] } });
  }
  return { items: out, docH: document.documentElement.scrollHeight, dialog: !!dlg };
};

// ---- in the decoder page: tiles + stats ----
const DECODE = async ({ b64, dpr, y0, queries }) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + b64;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const at = (x, y) => {
    const d = g.getImageData(Math.max(0, Math.min(img.width - 1, Math.round(x * dpr))), Math.max(0, Math.min(img.height - 1, Math.round((y - y0) * dpr))), 1, 1).data;
    return [d[0], d[1], d[2]];
  };
  return queries.map((q) => {
    const res = { i: q.i };
    if (q.rect) {
      const x = Math.max(0, Math.floor(q.rect.x * dpr)), y = Math.max(0, Math.floor((q.rect.y - y0) * dpr));
      const w = Math.max(1, Math.min(img.width - x, Math.ceil(q.rect.w * dpr))), h = Math.max(1, Math.min(img.height - y, Math.ceil(q.rect.h * dpr)));
      const d = g.getImageData(x, y, w, h).data;
      const m = new Map();
      for (let k = 0; k < d.length; k += 4) {
        const key = (d[k] << 16) | (d[k + 1] << 8) | d[k + 2];
        m.set(key, (m.get(key) ?? 0) + 1);
      }
      res.total = w * h;
      res.top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => [(k >> 16) & 255, (k >> 8) & 255, k & 255, n]);
    }
    if (q.points) res.points = Object.fromEntries(Object.entries(q.points).map(([k, p]) => [k, p ? at(p[0], p[1]) : null]));
    return res;
  });
};

const parse = (css) => {
  const m = css.match(/[\d.]+/g).map(Number);
  return { rgb: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 };
};
const over = (fg, a, bg) => fg.map((v, i) => v * a + bg[i] * (1 - a));
const all = [];

for (const theme of THEMES)
  for (const [w, view] of Object.entries(VIEWS))
    for (const state of states) {
      if (state.phoneOnly && w !== '390') continue;
      if (state.name === 'home' && w === '390') continue; // show-all covers it on the phone
      const page = await state.setup(browser, view, theme);
      const dpr = view.deviceScaleFactor;
      const probe = await page.evaluate(() => ({ docH: document.documentElement.scrollHeight, dialog: !!document.querySelector('dialog[open]') }));
      // One tall viewport, so every rect and the screenshot share one layout (sticky bar at the top, floating button at the bottom).
      await page.setViewportSize({ width: view.viewport.width, height: probe.dialog ? 1500 : Math.min(probe.docH + 50, 16000) });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(350);
      if (state.name === 'callback-sending') await page.waitForFunction(() => /Sending/.test(document.querySelector('dialog[open] button[type="submit"]')?.textContent ?? ''), null, { timeout: 2000 }).catch(() => {});
      const { items } = await page.evaluate(COLLECT);
      const vh = page.viewportSize().height;
      const TILE = 3500;
      const results = new Map();
      for (let y0 = 0; y0 < vh; y0 += TILE) {
        const hgt = Math.min(TILE, vh - y0);
        const png = await page.screenshot({ clip: { x: 0, y: y0, width: view.viewport.width, height: hgt } });
        const queries = items
          .map((it, i) => ({ i, rect: it.rect, points: it.points }))
          .filter((q) => {
            const cy = q.rect.y + q.rect.h / 2;
            return cy >= y0 && cy < y0 + hgt;
          });
        for (const r of await decoder.evaluate(DECODE, { b64: png.toString('base64'), dpr, y0, queries })) results.set(r.i, r);
      }
      if (theme === 'valley' || /dusk/.test(theme)) await page.screenshot({ path: path.join(SHOTS, `contrast-${theme}-${state.name}-${w}.png`), clip: { x: 0, y: 0, width: view.viewport.width, height: Math.min(vh, 3000) } }).catch(() => {});

      for (const [i, it] of items.entries()) {
        const res = results.get(i);
        if (!res) continue;
        const row = { theme, width: w, state: state.name, kind: it.kind, text: it.text, section: it.section, where: it.where };
        if (it.kind === 'text' || it.kind === 'icon') {
          const bg = res.top[0].slice(0, 3);
          const { rgb, a } = parse(it.fg);
          const fgc = over(rgb, a, bg);
          // The colour furthest from the background that really appears (at least 0.4% of the box, 3 px minimum).
          const min = Math.max(3, res.total * 0.004);
          let ext = bg, extR = 1;
          for (const [r, g, b, n] of res.top) {
            if (n < min) continue;
            const c = ratio([r, g, b], bg);
            if (c > extR) (extR = c), (ext = [r, g, b]);
          }
          row.bg = hex(bg);
          row.fgComputed = hex(fgc);
          row.ratioComputed = r2(ratio(fgc, bg));
          row.fgPixel = hex(ext);
          row.ratioPixel = r2(extR);
          row.opacity = r2(it.opacity);
          // Opacity below 1 changes what is painted: trust the pixels there.
          row.ratio = it.opacity < 0.999 ? row.ratioPixel : row.ratioComputed;
          if (it.kind === 'text') {
            row.size = it.size;
            row.weight = it.weight;
            row.large = it.size >= 24 || (it.size >= 18.66 && it.weight >= 700);
            row.need = row.large ? 3 : 4.5;
            row.disabled = it.ariaDisabled;
          } else row.need = 3;
        } else if (it.kind === 'border') {
          // Outside and inside colours: the most common colours in a strip just outside / just inside the left edge.
          row.fg = hex(parse(it.fg).rgb);
          row.bw = it.bw;
          row.style = it.style;
          row.ctl = it.state;
          row.opacity = r2(it.opacity);
          row.need = 3;
          row._edge = true;
          row._rect = it.rect;
        } else if (it.kind === 'slider' || it.kind === 'switch') {
          row.points = Object.fromEntries(Object.entries(res.points).map(([k, v]) => [k, v && hex(v)]));
          const P = res.points;
          if (it.kind === 'slider') {
            row.frac = r2(it.frac);
            row.filledVsPanel = P.filled && r2(ratio(P.filled, P.above));
            row.emptyVsPanel = P.empty && r2(ratio(P.empty, P.above));
            row.filledVsEmpty = P.filled && P.empty && r2(ratio(P.filled, P.empty));
            row.thumbVsPanel = r2(ratio(P.thumb, P.above));
            // The 1.5 px dark ring round the thumb: the darkest of six samples across where it is drawn.
            const ring = [P.ring1, P.ring2, P.ring3, P.ring4, P.ring5, P.ring6].sort((a, b) => ratio(b, P.above) - ratio(a, P.above))[0];
            row.thumbRing = hex(ring);
            row.thumbRingVsPanel = r2(ratio(ring, P.above));
            row.thumbRingVsThumb = r2(ratio(ring, P.thumb));
          } else {
            row.pillVsTrack = r2(ratio(P.pill, P.trackMid));
            row.trackVsBar = r2(ratio(P.trackMid, P.outside));
          }
        }
        all.push(row);
      }
      // second pass for borders: strips outside and inside the left edge at mid-height
      const edges = all.filter((r) => r._edge && r.theme === theme && r.width === w && r.state === state.name);
      for (let y0 = 0; y0 < vh && edges.length; y0 += TILE) {
        const hgt = Math.min(TILE, vh - y0);
        const png = await page.screenshot({ clip: { x: 0, y: y0, width: view.viewport.width, height: hgt } });
        const qs = [];
        edges.forEach((e, i) => {
          if (!e._rect) return;
          const cy = e._rect.y + e._rect.h / 2;
          if (cy < y0 || cy >= y0 + hgt) return;
          qs.push({ i, rect: { x: e._rect.x - 0.5, y: cy - 8, w: e.bw + 1, h: 16 }, points: { outside: [e._rect.x - 3, cy], inside: [e._rect.x + e.bw + 3, cy] } });
        });
        for (const r of await decoder.evaluate(DECODE, { b64: png.toString('base64'), dpr, y0, queries: qs })) {
          const e = edges[r.i];
          e.outside = hex(r.points.outside);
          e.inside = hex(r.points.inside);
          // The line itself: in a 16 px tall strip across the edge, the colour furthest from the outside colour
          // that fills at least a tenth of the strip (so a dashed border and a sub-pixel position are both found).
          let line = r.points.outside, best = 1;
          for (const [cr, cg, cb, n] of r.top) {
            if (n < r.total * 0.1) continue;
            const c = ratio([cr, cg, cb], r.points.outside);
            if (c > best) (best = c), (line = [cr, cg, cb]);
          }
          e.linePixel = hex(line);
          e.vsOutside = r2(ratio(line, r.points.outside));
          e.vsInside = r2(ratio(line, r.points.inside));
          // A border only has to stand out from one side when the other side is the control's own fill.
          e.ratio = Math.max(e.vsOutside, e.vsInside);
          delete e._edge;
          delete e._rect;
        }
      }
      console.log(`${theme} ${w} ${state.name}: ${items.length} items`);
      await page.context().close();
    }

save('contrast.json', all);

// ---- summary: lowest ratio per (theme, kind, fg, bg, need) ----
const groups = new Map();
for (const r of all) {
  if (r.ratio === undefined) continue;
  const key = [r.theme, r.kind, r.kind === 'border' ? r.fg + '/' + r.outside + '/' + r.inside : r.fgComputed + '/' + r.bg, r.need, r.opacity < 1 ? 'op' + r.opacity : ''].join('|');
  const g = groups.get(key) ?? { ...r, n: 0, min: 99 };
  g.n++;
  if (r.ratio < g.min) Object.assign(g, r, { min: r.ratio, n: g.n });
  groups.set(key, g);
}
const list = [...groups.values()].sort((a, b) => a.min / a.need - b.min / b.need);
save('contrast-summary.json', list);
console.log('\nBELOW THE MINIMUM');
for (const g of list.filter((g) => g.min < g.need)) console.log(`${g.theme.padEnd(6)} ${g.kind.padEnd(6)} ${String(g.min).padEnd(5)} need ${g.need}  x${g.n}  ${g.section} | ${g.text} | ${g.kind === 'border' ? `${g.fg} out ${g.outside} in ${g.inside} ${g.style} ${g.bw}px ${g.ctl}` : `${g.fgComputed} on ${g.bg} px:${g.ratioPixel} ${g.size ?? ''}px/${g.weight ?? ''} op ${g.opacity}`} | ${g.state} ${g.width}`);
console.log('\nLOWEST PASSING (ten per theme)');
for (const t of THEMES) for (const g of list.filter((g) => g.theme === t && g.min >= g.need).slice(0, 10)) console.log(`${g.theme.padEnd(6)} ${g.kind.padEnd(6)} ${String(g.min).padEnd(5)} need ${g.need}  x${g.n}  ${g.section} | ${g.text} | ${g.kind === 'border' ? `${g.fg} out ${g.outside} in ${g.inside}` : `${g.fgComputed} on ${g.bg}`}`);
console.log('\nSLIDER AND SWITCH (unique)');
const uniq = new Set();
for (const r of all.filter((r) => r.kind === 'slider' || r.kind === 'switch')) {
  const line = `${r.theme} ${r.kind} ${JSON.stringify({ ...r, theme: undefined, width: undefined, state: undefined, text: undefined, where: undefined, kind: undefined, section: undefined, points: undefined })}`;
  if (!uniq.has(line)) uniq.add(line), console.log(line, '| e.g.', r.state, r.width);
}
await browser.close();
