// The six pages with reduced motion, with JavaScript off and with anime.js blocked: all content shows,
// the time bar is right, nothing is left hidden. Also: sideways scroll at every size, headings, tables, targets.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/fallbacks.mjs
import { launch, open, BASE } from '../lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const PAGES = { how: '/how-it-works/', about: '/about/', cancel: '/cancellation-policy/', pay: '/payment-terms/', privacy: '/privacy/', custom: '/custom-trip/' };
const browser = await launch();

// What a visitor can see: every text node in <main> that is not rendered, or is fully transparent or scaled away.
const hidden = () => {
  const bad = [];
  const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!n.textContent.trim()) continue;
    let el = n.parentElement, why = '';
    if (el.closest('[hidden], .ur-vh, .ur-hp, .ur-pax-note, [data-form-done], option, select')) continue; // the over-10 note shows only above 10 travellers
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none') { why = e.matches('[data-js],[data-nojs]') ? '' : 'display:none'; if (!why) { why = 'skip'; } break; }
      if (+cs.opacity < 0.99) { why = 'opacity ' + cs.opacity; break; }
      if (cs.visibility === 'hidden') { why = 'visibility'; break; }
      if (/matrix\(0, 0, 0, 0|matrix\(0, 0, 0, 1/.test(cs.transform)) { why = 'scaled to 0'; break; }
    }
    if (why && why !== 'skip') bad.push(why + ': ' + n.textContent.trim().slice(0, 40));
  }
  // drawings that must not be left at their starting state
  document.querySelectorAll('.ps-day__fill, .ps-day__dot, .ps-step__dot, .ps-step__line, .ps-meter i').forEach((e) => {
    const t = getComputedStyle(e).transform, zero = e.matches('.ps-meter i') && e.style.getPropertyValue('--v') === '0';
    if (!zero && getComputedStyle(e).display !== 'none' && /^matrix\(0, 0, 0, [01],|^matrix\(1, 0, 0, 0,/.test(t)) bad.push('drawing at start: ' + e.className);
  });
  const one = document.querySelector('.ps-one__fig path');
  if (one && getComputedStyle(one).strokeOpacity === '0') bad.push('the 1 is invisible');
  return bad;
};
const facts = () => ({
  text: document.querySelector('main').innerText.replace(/\s+/g, ' ').trim().length,
  day: [...document.querySelectorAll('[data-ps-day]')].map((d) => ({ say: d.querySelector('.ps-day__say').textContent, now: parseFloat(d.querySelector('.ps-day__bar').style.getPropertyValue('--now')), open: d.classList.contains('is-open') })),
  motion: document.documentElement.classList.contains('motion'),
  waiting: document.querySelectorAll('.ps-wait').length,
  side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  wide: [...document.querySelectorAll('main *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > document.documentElement.clientWidth + 1 && !e.closest('.ur-vh, .ur-hp'); }).map((e) => e.className || e.tagName).slice(0, 3),
  running: document.getAnimations().filter((a) => a.playState === 'running').length,
});
// the time in Jaipur according to this machine, for comparing with what the page shows
const jaipur = () => { const t = new Date(Date.now() + 19800000), h = t.getUTCHours(), m = t.getUTCMinutes(); return { mins: h * 60 + m, open: h >= 9 && h < 21 }; };
const dayRight = (day) => { const j = jaipur(); return day.every((d) => Math.abs(d.now - j.mins / 14.4) < 0.2 && d.open === j.open && /^\d{1,2}:\d\d [AP]M in Jaipur (now|when this page loaded)\./.test(d.say) && /(Inside|Outside) reply hours/.test(d.say)); };

const base = {};
for (const [name, url] of Object.entries(PAGES)) { // the reference: the page with everything on, fully scrolled
  const { ctx, page } = await open(browser);
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += 500) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(250); }
  await page.waitForTimeout(2500);
  base[name] = await page.evaluate(facts);
  const bad = await page.evaluate(hidden);
  ok(`${name} motion on, after scrolling: nothing hidden`, bad.length === 0, bad.join(' | '));
  await ctx.close();
}

const MODES = {
  'reduced motion': { opts: { reducedMotion: 'reduce' } },
  'JavaScript off': { opts: { javaScriptEnabled: false } },
  'anime.js blocked': { opts: {}, block: true },
};
for (const [mode, m] of Object.entries(MODES)) {
  for (const [name, url] of Object.entries(PAGES)) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 360, height: 640 }, ...m.opts });
    if (m.block) await page.route('**/anime.v1.min.js*', (r) => r.abort());
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const f = await page.evaluate(facts), bad = await page.evaluate(hidden); // no scrolling: nothing may wait for it
    const errs = errors.filter((e) => !/anime\.v1\.min\.js|ERR_FAILED/.test(e));
    // without JavaScript the page also holds the no-script form at its foot, so it has more text, never less
    ok(`${name} ${mode}: all content shows`, bad.length === 0 && f.waiting === 0 && !f.motion && f.text >= base[name].text - 40, `${bad.join(' | ')} text ${f.text} vs ${base[name].text}`);
    if (f.day.length) ok(`${name} ${mode}: time bar right (${f.day[0].say.slice(0, 44)}…)`, dayRight(f.day), JSON.stringify(f.day));
    ok(`${name} ${mode}: sideways scroll 0 at 360`, f.side === 0 && f.wide.length === 0, `${f.side}px ${f.wide.join(', ')}`);
    ok(`${name} ${mode}: nothing animating, no console errors`, f.running === 0 && errs.length === 0, `${f.running} running; ${errs.join(' | ')}`);
    await ctx.close();
  }
}

/* sideways scroll, headings, tables, targets, at every size */
for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  for (const [name, url] of Object.entries(PAGES)) {
    const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const de = document.documentElement, vw = de.clientWidth;
      const wide = [...document.querySelectorAll('main *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > vw + 1 || b.left < -1) && !e.closest('.ur-vh, .ur-hp, dialog'); }).map((e) => e.className || e.tagName).slice(0, 4);
      const hs = [...document.querySelectorAll('main h1, main h2, main h3')].filter((e) => !e.closest('dialog')).map((e) => +e.tagName[1]);
      const small = [...document.querySelectorAll('main a, main button, main input:not([type=hidden]), main select, main textarea')].filter((e) => { if (e.closest('dialog, .ur-hp, [hidden]')) return false; const b = (e.matches('.ur-chip input') ? e.parentElement : e).getBoundingClientRect(); if (!b.width) return false; const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline'; return !inline && (b.height < 43.5 || b.width < 43.5) && !e.matches('[type=checkbox]'); }).map((e) => (e.textContent || e.name).trim().slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
      const inline = [...document.querySelectorAll('main a')].filter((e) => !e.closest('dialog') && getComputedStyle(e).display === 'inline' && e.getBoundingClientRect().width).map((e) => e.textContent.trim().slice(0, 30));
      const tables = [...document.querySelectorAll('main table')].map((t) => ({ caption: !!t.caption, cols: t.querySelectorAll('thead th[scope=col]').length, rows: t.querySelectorAll('tbody th[scope=row]').length, cells: t.querySelectorAll('tbody td').length }));
      const fonts = [...document.querySelectorAll('main p, main li, main td, main th, main label, main a, main span, main small')].filter((e) => !e.closest('dialog, .ur-vh, [aria-hidden=true]') && e.getBoundingClientRect().width && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.className + ' ' + getComputedStyle(e).fontSize).slice(0, 4);
      return { side: de.scrollWidth - vw, wide, h1: hs.filter((n) => n === 1).length, skips: hs.some((n, i) => i && n > hs[i - 1] + 1), small, inline, tables, fonts };
    });
    ok(`${name} ${w}: sideways scroll 0`, r.side === 0 && r.wide.length === 0, `${r.side}px; ${r.wide.join(', ')}`);
    if (w === 390 || w === 1440) {
      ok(`${name} ${w}: one h1, headings in order`, r.h1 === 1 && !r.skips);
      ok(`${name} ${w}: targets at least 44 px`, r.small.length === 0, r.small.join(' | '));
      ok(`${name} ${w}: no text under 14 px`, r.fonts.length === 0, r.fonts.join(' | '));
      if (r.tables.length) ok(`${name} ${w}: table has a caption, column and row headers`, r.tables.every((t) => t.caption && t.cols === 2 && t.rows === 4 && t.cells === 4), JSON.stringify(r.tables));
      if (w === 390) out.push(`INFO  ${name}: links inside running text (not 44 px tall by nature): ${r.inline.join(' · ') || 'none'}`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
