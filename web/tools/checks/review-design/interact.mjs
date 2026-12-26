import { launch, BASE, S, sleep, sheet } from './lib.mjs';
const browser = await launch();
const mk = async (W, H) => { const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800 }); return [ctx, await ctx.newPage()]; };
const files = [];
const snap = async (page, n) => { const f = S('ix-' + n); await page.screenshot({ path: f }); files.push(f); };
let [ctx, page] = await mk(390, 844);
// trips: Delhi, women-first, couples
await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await sleep(1800);
await page.getByText('Delhi', { exact: true }).first().tap({ force: true }); await sleep(1500); await snap(page, 'trips-delhi');
await page.evaluate(() => scrollTo(0, 560)); await sleep(700);
await page.getByText('Women-first').first().tap({ force: true }); await sleep(900); await snap(page, 'trips-women');
await page.getByText('Couples', { exact: true }).first().tap({ force: true }); await sleep(1200); await snap(page, 'trips-couples');
await page.evaluate(() => scrollTo(0, 1300)); await sleep(900); await snap(page, 'trips-couples-list');
// home: chips
await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await sleep(1500);
await page.evaluate(() => scrollTo(0, 760)); await sleep(900);
await page.getByText('Women-first').first().tap({ force: true }); await sleep(900); await snap(page, 'home-women');
await page.getByText('Small groups', { exact: true }).first().tap({ force: true }); await sleep(1200); await snap(page, 'home-groups');
// menu
await page.evaluate(() => scrollTo(0, 0)); await sleep(400);
await page.locator('[data-menu-toggle]').tap(); await sleep(700); await snap(page, 'home-menu');
await page.locator('[data-menu-toggle]').tap(); await sleep(400);
// quote from hero
await page.locator('main [data-quote-open]').first().tap({ force: true }); await sleep(1200); await snap(page, 'quote-from-hero');
console.log('hero sheet:', await page.evaluate(() => ({ title: document.querySelector('[data-sheet-title]').textContent, sub: document.querySelector('[data-sheet-sub]').textContent, send: [...document.querySelectorAll('#quote-form [data-form-send]')].map(e => e.textContent.trim()), trip: document.querySelector('#quote-form select')?.selectedOptions[0]?.textContent })));
await page.locator('[data-sheet-close]').tap(); await sleep(700);
await page.evaluate(() => scrollTo(0, 1200)); await sleep(900);
await page.locator('a:visible', { hasText: 'Get a quote' }).first().tap(); await sleep(1200); await snap(page, 'quote-from-row');
console.log('row sheet:', await page.evaluate(() => ({ title: document.querySelector('[data-sheet-title]').textContent, sub: document.querySelector('[data-sheet-sub]').textContent, send: [...document.querySelectorAll('#quote-form [data-form-send]')].map(e => e.textContent.trim()), trip: document.querySelector('#quote-form select')?.selectedOptions[0]?.textContent })));
await ctx.close();
await sheet(browser, files.slice(0, 4), S('sheet-ix-0'), 4, 390);
await sheet(browser, files.slice(4), S('sheet-ix-1'), 5, 390);
// desktop: focus rings + hover
[ctx, page] = await mk(1440, 900);
await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await sleep(1500);
for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
await sleep(300); await page.screenshot({ path: S('ix-1440-focus-7tabs') });
await page.locator('main [data-quote-open]').first().hover(); await sleep(400); await page.screenshot({ path: S('ix-1440-hover-primary'), clip: { x: 0, y: 0, width: 1440, height: 620 } });
// font sizes below 16px across pages
for (const p of ['/?loader=off', '/trips/', '/trips/goa-couple-getaway/', '/how-it-works/', '/about/', '/trips/meghalaya/']) {
  await page.goto(BASE + p, { waitUntil: 'load' }); await sleep(800);
  const r = await page.evaluate(() => { const m = {}; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el.offsetParent || el.closest('dialog,script,style')) continue; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) { const k = fs.toFixed(1); (m[k] = m[k] || []).push(t.slice(0, 28)); } } return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.length + ': ' + v.slice(0, 4).join(' | ')])); });
  console.log(p, JSON.stringify(r));
}
await ctx.close();
await browser.close();
