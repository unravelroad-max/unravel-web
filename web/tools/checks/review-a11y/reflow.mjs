// Reflow at 320 px (and 320x256 = 400% of 1280x1024), 200% zoom (640 px layout and text-only 200%), and the text-spacing override.
import { launch, ctxPage, PAGES, BASE, OUT, settle } from './lib.mjs';
import path from 'node:path';
const browser = await launch();
const log = (...a) => console.log(...a);
const CHECK = () => {
  const vw = document.documentElement.clientWidth;
  const out = { scrollW: document.documentElement.scrollWidth, vw, wide: [], clipped: [], overlap: [] };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
  for (let t; (t = walker.nextNode());) {
    if (!t.nodeValue.trim()) continue; const el = t.parentElement;
    if (seen.has(el) || el.closest('svg,script,style,[hidden],.ur-vh,.ur-hp,.ur-skip,dialog:not([open]),[aria-hidden=true]')) continue; seen.add(el);
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); if (!r.width || !r.height) continue;
    texts.push({ el, r });
    if (r.right > vw + 1 || r.left < -1) out.wide.push(name(el) + ' "' + t.nodeValue.trim().slice(0, 24) + '" ' + Math.round(r.left) + '..' + Math.round(r.right));
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      const clipX = /hidden|clip/.test(s.overflowX), clipY = /hidden|clip/.test(s.overflowY);
      if (!clipX && !clipY) continue; if (n.matches('.ur-vh')) break;
      const b = n.getBoundingClientRect();
      if ((clipX && (r.right > b.right + 2 || r.left < b.left - 2)) || (clipY && (r.bottom > b.bottom + 2 || r.top < b.top - 2))) { out.clipped.push(name(el) + ' "' + t.nodeValue.trim().slice(0, 24) + '" cut by ' + name(n)); break; }
    }
    if (el.scrollWidth > el.clientWidth + 2 && /hidden|clip/.test(cs.overflowX)) out.clipped.push(name(el) + ' own overflow');
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ix > 3 && iy > 3 && ix * iy > 0.15 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) out.overlap.push(name(a.el) + ' "' + a.el.textContent.trim().slice(0, 18) + '" x ' + name(b.el) + ' "' + b.el.textContent.trim().slice(0, 18) + '"');
  }
  out.wide = out.wide.slice(0, 6); out.clipped = [...new Set(out.clipped)].slice(0, 6); out.overlap = [...new Set(out.overlap)].slice(0, 6);
  return out;
};
const report = (label, r) => log(`${label.padEnd(46)} scrollWidth ${r.scrollW}/${r.vw} ${r.scrollW > r.vw + 1 ? 'SIDEWAYS SCROLL' : 'ok'}${r.wide.length ? ' | beyond viewport: ' + r.wide.join(' ; ') : ''}${r.clipped.length ? ' | CLIPPED: ' + r.clipped.join(' ; ') : ''}${r.overlap.length ? ' | OVERLAP: ' + r.overlap.join(' ; ') : ''}`);
const SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
try {
  for (const [label, w, h, css, shots] of [['320 reflow', 320, 640, '', ['/?loader=off', '/trips/', '/trips/meghalaya/', '/how-it-works/']], ['640 (=200% zoom of 1280)', 640, 450, '', ['/trips/']], ['text 200% @390', 390, 844, 'html{font-size:200%!important}', ['/?loader=off', '/trips/', '/trips/meghalaya/', '/how-it-works/', '/trips/goa-couple-getaway/', '/about/']], ['text 200% @1440', 1440, 900, 'html{font-size:200%!important}', ['/?loader=off', '/trips/', '/how-it-works/']], ['text spacing @390', 390, 844, SPACING, ['/?loader=off', '/trips/', '/trips/meghalaya/', '/how-it-works/']], ['text spacing @1440', 1440, 900, SPACING, ['/trips/']]]) {
    log(`\n######## ${label}`);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      if (css) await page.addStyleTag({ content: css });
      await page.waitForTimeout(500);
      report(p, await page.evaluate(CHECK));
      if (shots.includes(p)) await page.screenshot({ fullPage: true, path: path.join(OUT, `${label.replace(/[^a-z0-9]+/gi, '-')}${p.replace(/[^a-z0-9]+/gi, '-')}.png`) });
      if (p === '/trips/' || p === '/custom-trip/') {
        // states: menu open, the sheet on both steps with errors, exact dates
        if (await page.isVisible('[data-menu-toggle]')) { await page.click('[data-menu-toggle]'); await page.waitForTimeout(200); report(p + ' menu open', await page.evaluate(CHECK)); await page.click('[data-menu-toggle]'); }
        if (p === '/trips/') {
          await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(300);
          await page.click('#quote-form [data-when-toggle]'); await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
          const d = await page.evaluate(() => { const q = document.querySelector('#quote'); const hd = q.querySelector('.ur-sheet__head').getBoundingClientRect(); const texts = [...q.querySelectorAll('label,legend,p,button,span,a,input,select')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > q.getBoundingClientRect().right + 1).map((e) => e.className || e.tagName).slice(0, 5); return { sw: q.scrollWidth, cw: q.clientWidth, h: Math.round(q.getBoundingClientRect().height), vh: innerHeight, head: Math.round(hd.height), beyond: texts }; });
          log(`   sheet step 1 + errors + dates: scrollWidth ${d.sw}/${d.cw} ${d.sw > d.cw + 1 ? 'SIDEWAYS SCROLL' : 'ok'}; sheet ${d.h}px of ${d.vh}px viewport, sticky head ${d.head}px; beyond: ${d.beyond.join(',') || 'none'}`);
          await page.screenshot({ path: path.join(OUT, `${label.replace(/[^a-z0-9]+/gi, '-')}-sheet1.png`) });
          await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        }
      }
    }
    await ctx.close();
  }
  log('\n######## 320 x 256 (1280 x 1024 at 400%)');
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 256 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const p of ['/trips/', '/how-it-works/']) {
      await page.goto(BASE + p, { waitUntil: 'load' }); await page.waitForTimeout(400);
      await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(400);
      const f = await page.evaluate(() => [...document.querySelectorAll('.ur-bar,.cp-strip,.ur-header')].map((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return (e.className.split(' ')[0]) + ' ' + s.position + ' vis=' + s.visibility + ' ' + Math.round(r.top) + '..' + Math.round(r.bottom); }));
      log(`${p} scrolled: ${f.join(' | ')} of 256`);
      await page.screenshot({ path: path.join(OUT, `320x256${p.replace(/[^a-z0-9]+/gi, '-')}.png`) });
      await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(300);
      const d = await page.evaluate(() => { const q = document.querySelector('#quote'); const hd = q.querySelector('.ur-sheet__head').getBoundingClientRect(); return { h: Math.round(q.getBoundingClientRect().height), head: Math.round(hd.height), scroll: q.scrollHeight }; });
      log(`   sheet: ${d.h}px tall, sticky head ${d.head}px, leaves ${d.h - d.head}px to read the form (content ${d.scroll}px)`);
      await page.screenshot({ path: path.join(OUT, `320x256${p.replace(/[^a-z0-9]+/gi, '-')}-sheet.png`) });
    }
    await ctx.close();
  }
} finally { await browser.close(); }
