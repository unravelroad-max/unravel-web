// Contrast from the real computed colours. Sweeps every element with its own text; then named states.
import { launch, ctxPage, PAGES, BASE, save, settle } from './lib.mjs';
const browser = await launch();
const rows = new Map();
const SWEEP = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const bgOf = (el) => {
    const stack = []; let note = '';
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' && !/^url\("data:image\/svg/.test(s.backgroundImage)) note = 'bg-image on ' + (n.className || n.tagName);
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; }
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const c of stack.reverse()) bg = over(c, bg);
    return { bg, note };
  };
  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    if (!t.nodeValue.trim()) continue;
    const el = t.parentElement;
    if (seen.has(el) || el.closest('svg,script,style,[hidden],.ur-vh,.ur-hp,dialog:not([open])')) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (s.display === 'none' || s.visibility === 'hidden' || !r.width || !r.height) continue;
    let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
    const { bg, note } = bgOf(el);
    const fg0 = parse(s.color); const fg = over({ ...fg0, a: fg0.a * op }, bg);
    const px = parseFloat(s.fontSize), w = +s.fontWeight;
    const large = px >= 24 || (px >= 18.66 && w >= 700);
    const stroke = s.webkitTextStrokeWidth !== '0px' ? ' stroke ' + s.webkitTextStrokeColor : '';
    out.push({ sel: (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '')), text: t.nodeValue.trim().slice(0, 30),
      fg: hex(fg), bg: hex(bg), ratio: +ratio(fg, bg).toFixed(2), px: +px.toFixed(1), w, large, need: large ? 3 : 4.5, note: note + stroke + (op < 1 ? ' opacity ' + op : '') });
  }
  return out;
};
try {
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: 'reduce' });
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await settle(page);
      const run = async (state) => {
        for (const r of await page.evaluate(SWEEP)) {
          const k = [r.fg, r.bg, r.px, r.w, r.note].join('|');
          if (!rows.has(k)) rows.set(k, { ...r, where: [] });
          const w = rows.get(k).where; const tag = `${p}@${width}${state}`; if (w.length < 4 && !w.includes(tag)) w.push(tag + ' ' + r.sel.slice(0, 60) + ' "' + r.text + '"');
        }
      };
      await run('');
      // the sheet, step 1 with errors and step 2 with errors
      if (await page.$('[data-quote-open]') && (p === '/trips/' || p === '/?loader=off')) {
        await page.evaluate(() => UR.openQuote({}));
        await page.waitForTimeout(400);
        await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
        await run(' sheet1err');
        await page.selectOption('#quote-form-month', { index: 1 });
        await page.check('#quote-form [name=hub][value=delhi]', { force: true });
        await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
        await page.click('#quote-form [data-form-send]'); await page.waitForTimeout(300);
        await run(' sheet2err');
      }
    }
    await ctx.close();
  }
} finally { await browser.close(); }
const list = [...rows.values()].sort((a, b) => a.ratio - b.ratio);
save('contrast.json', list);
for (const r of list) if (r.ratio < r.need + 1.2 || r.note) console.log(`${r.ratio < r.need ? 'FAIL' : 'ok  '} ${String(r.ratio).padEnd(6)} need ${r.need} ${r.fg} on ${r.bg} ${r.px}px/${r.w} ${r.note} :: ${r.where[0]}`);
console.log('unique pairs', list.length);
