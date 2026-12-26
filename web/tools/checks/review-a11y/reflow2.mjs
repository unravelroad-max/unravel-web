// Follow-up on reflow: name the elements that cause sideways scroll or are cut, and take close-up pictures.
import { launch, BASE, OUT } from './lib.mjs';
import path from 'node:path';
const browser = await launch();
const log = (...a) => console.log(...a);
const SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
const CULPRITS = (rootSel) => {
  const root = rootSel ? document.querySelector(rootSel) : document.documentElement;
  const limit = rootSel ? root.getBoundingClientRect().right : document.documentElement.clientWidth;
  const leftLimit = rootSel ? root.getBoundingClientRect().left : 0;
  const out = [];
  for (const el of (rootSel ? root : document.body).querySelectorAll('*')) {
    if (el.closest('.ur-vh,.ur-hp,[hidden],dialog:not([open]),svg') && !el.matches('svg')) continue;
    if (!rootSel && el.closest('dialog')) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.right > limit + 1 || r.left < leftLimit - 1) {
      if ([...el.children].some((c) => { const q = c.getBoundingClientRect(); return (q.right > limit + 1 || q.left < leftLimit - 1) && !c.matches('.ur-vh') && getComputedStyle(c).display !== 'none'; })) continue; // report the deepest only
      out.push(el.tagName.toLowerCase() + '.' + (el.className.baseVal ?? el.className).toString().split(' ').slice(0, 2).join('.') + ' "' + (el.textContent || '').trim().slice(0, 22) + '" ' + Math.round(r.left) + '..' + Math.round(r.right) + ' (limit ' + Math.round(limit) + ')');
    }
  }
  return [...new Set(out)].slice(0, 8);
};
try {
  const ONLY = process.argv.slice(2);
  for (const [label, w, h, css] of [['320', 320, 640, ''], ['360', 360, 740, ''], ['390', 390, 844, ''], ['spacing390', 390, 844, SPACING], ['text200-390', 390, 844, 'html{font-size:200%!important}']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    if (ONLY.length && !ONLY.includes(label)) { await ctx.close(); continue; }
    const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'load' }); if (css) await page.addStyleTag({ content: css }); await page.waitForTimeout(400); };
    log(`\n######## ${label}`);
    for (const p of ['/?loader=off', '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/how-it-works/', '/about/', '/custom-trip/']) {
      await go(p);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      const c = await page.evaluate(CULPRITS, '');
      log(`${p.padEnd(28)} scrollWidth ${sw}/${w} | outside the viewport: ${c.join(' ; ') || 'none'}`);
    }
    // close-ups
    await go('/trips/meghalaya/');
    await page.locator('.rd-map').screenshot({ path: path.join(OUT, `close-${label}-meghalaya-map.png`) });
    await go('/how-it-works/');
    await page.locator('.ps-steps').screenshot({ path: path.join(OUT, `close-${label}-hiw-steps.png`) });
    await page.locator('.ps-table').screenshot({ path: path.join(OUT, `close-${label}-hiw-table.png`) });
    await page.locator('.ps-card').screenshot({ path: path.join(OUT, `close-${label}-hiw-card.png`) });
    await go('/trips/');
    await page.screenshot({ path: path.join(OUT, `close-${label}-trips-top.png`) });
    await page.locator('#trip-goa-couple-getaway').screenshot({ path: path.join(OUT, `close-${label}-trips-row.png`) });
    await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(300);
    log(`sheet, month mode: scrollWidth ${await page.evaluate(() => document.querySelector('#quote').scrollWidth)}/${await page.evaluate(() => document.querySelector('#quote').clientWidth)} | ${(await page.evaluate(CULPRITS, '#quote')).join(' ; ') || 'none outside'}`);
    await page.click('#quote-form [data-when-toggle]'); await page.waitForTimeout(200);
    log(`sheet, exact dates: scrollWidth ${await page.evaluate(() => document.querySelector('#quote').scrollWidth)}/${await page.evaluate(() => document.querySelector('#quote').clientWidth)} | ${(await page.evaluate(CULPRITS, '#quote')).join(' ; ') || 'none outside'}`);
    await page.screenshot({ path: path.join(OUT, `close-${label}-sheet-dates.png`) });
    await page.keyboard.press('Escape'); await page.waitForTimeout(600);
    await go('/custom-trip/');
    await page.click('#custom [data-when-toggle]'); await page.waitForTimeout(200);
    log(`custom-trip form, exact dates: ${(await page.evaluate(CULPRITS, '.ps-custom__form')).join(' ; ') || 'nothing outside the panel'}`);
    await go('/?loader=off');
    await page.locator('.rd-trips').screenshot({ path: path.join(OUT, `close-${label}-home-trips.png`) });
    await page.locator('.rd-hero').screenshot({ path: path.join(OUT, `close-${label}-home-hero.png`) });
    await go('/trips/goa-couple-getaway/');
    await page.screenshot({ path: path.join(OUT, `close-${label}-goa-top.png`) });
    await ctx.close();
  }
} finally { await browser.close(); }
