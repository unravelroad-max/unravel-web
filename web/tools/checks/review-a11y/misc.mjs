// Leftovers: sticky sheet head over focused fields, the bottom bar by keyboard, forced-colours focus ring, landscape phone.
import { launch, ctxPage, BASE, OUT } from './lib.mjs';
import path from 'node:path';
const browser = await launch();
const log = (...a) => console.log(...a);
const COVER = () => { const el = document.activeElement; const box = el.matches('.ur-chip input') ? el.nextElementSibling : el; const r = box.getBoundingClientRect(); const dlg = document.querySelector('#quote'); const d = dlg.getBoundingClientRect(); const h = document.querySelector('.ur-sheet__head').getBoundingClientRect();
  const iy = Math.max(0, Math.min(r.bottom, h.bottom) - Math.max(r.top, h.top)); const out = r.bottom > d.bottom + 1 || r.top < d.top - 1;
  return { name: (el.getAttribute('aria-label') || el.name || el.textContent || '').trim().slice(0, 28), headCover: h.contains ? 0 : 0, pct: el.closest('.ur-sheet__head') ? 0 : Math.round(100 * iy / r.height), outside: out, top: Math.round(r.top), bottom: Math.round(r.bottom), dTop: Math.round(d.top), dBottom: Math.round(d.bottom), headBottom: Math.round(h.bottom) }; };
try {
  for (const [w, h] of [[390, 844], [390, 500], [844, 390]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' }); await page.waitForTimeout(1200);
    await page.focus('.ur-header__cta'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    const sz = await page.evaluate(() => { const d = document.querySelector('#quote').getBoundingClientRect(); return Math.round(d.height) + 'px of ' + innerHeight; });
    const bad = [];
    for (const key of ['Tab', 'Shift+Tab']) for (let i = 0; i < 14; i++) {
      await page.keyboard.press(key); await page.waitForTimeout(120);
      const c = await page.evaluate(() => document.querySelector('#quote').contains(document.activeElement) && document.activeElement !== document.querySelector('#quote'));
      if (!c) continue;
      const s = await page.evaluate(COVER);
      if (s.pct > 0 || s.outside) bad.push(`${key} "${s.name}" ${s.pct}% under the sticky head${s.outside ? ', outside the sheet box' : ''} (${s.top}-${s.bottom}, head ends ${s.headBottom}, sheet ${s.dTop}-${s.dBottom})`);
    }
    log(`${w}x${h}: sheet ${sz}; focused fields hidden by the sticky head or out of the sheet: ${bad.join(' ; ') || 'none'}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(700);
    if (w < 1024) {
      await page.evaluate(() => window.scrollTo(0, 1200)); await page.waitForTimeout(700);
      const on = await page.evaluate(() => document.querySelector('.ur-bar').classList.contains('is-on'));
      if (on) { await page.focus('.ur-bar [data-quote-open]'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
        const open = await page.evaluate(() => document.querySelector('#quote').open); await page.keyboard.press('Escape'); await page.waitForTimeout(800);
        log(`   bottom bar: Enter opens sheet=${open}; after Esc focus on "${await page.evaluate(() => document.activeElement.textContent.trim())}" in ${await page.evaluate(() => document.activeElement.closest('.ur-bar') ? 'the bar' : 'elsewhere')}; bar takes ${await page.evaluate(() => Math.round(document.querySelector('.ur-bar').getBoundingClientRect().height))}px of ${h}`); }
      else log('   bottom bar not on at this scroll position');
    }
    await ctx.close();
  }
  for (const scheme of ['dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, forcedColors: 'active', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
    const a = await page.evaluate(() => { const e = document.activeElement; const b = e.matches('.ur-chip input') ? e.nextElementSibling : e; const s = getComputedStyle(b); return (e.name || e.textContent.trim().slice(0, 20)) + ' outline ' + s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor; });
    await page.keyboard.press('Space');
    log('forced colours: focus by keyboard on', a);
    await page.screenshot({ path: path.join(OUT, 'forced-dark-focus.png') });
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
    await page.screenshot({ path: path.join(OUT, 'forced-dark-trips-focus.png') });
    log('forced colours /trips/: focus on', await page.evaluate(() => document.activeElement.tagName + ' ' + (document.activeElement.textContent || document.activeElement.value).trim().slice(0, 20)));
    await ctx.close();
  }
} finally { await browser.close(); }
