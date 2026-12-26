// quote sheet: step 1, step-1 errors, step 2 (top + bottom), on phone and desktop. Never submits.
import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
for (const [W, H] of [[390, 844], [360, 640], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await sleep(1500);
  await page.locator('[data-quote-open]:visible').first().click();
  for (const t of [80, 200, 400]) { await sleep(t === 80 ? 80 : t - (t === 200 ? 80 : 200)); await page.screenshot({ path: S(`q-${W}-open-${t}ms`) }); }
  await sleep(700); await page.screenshot({ path: S(`q-${W}-step1`) });
  // scroll the sheet body to the bottom for step 1
  await page.evaluate(() => { const b = document.querySelector('.ur-sheet__body'); b && (b.scrollTop = 1e5); document.querySelector('.ur-sheet').scrollTop = 1e5; });
  await sleep(400); await page.screenshot({ path: S(`q-${W}-step1-bottom`) });
  await page.locator('#quote-form [data-form-next]').click(); await sleep(900);
  await page.screenshot({ path: S(`q-${W}-step1-errors`) });
  await page.selectOption('#quote-form-month', { index: 1 });
  await page.check('#quote-form [name=hub][value=delhi]', { force: true });
  await sleep(300);
  await page.locator('#quote-form [data-form-next]').click();
  await sleep(150); await page.screenshot({ path: S(`q-${W}-stepchange-150ms`) });
  await sleep(900); await page.screenshot({ path: S(`q-${W}-step2`) });
  await page.evaluate(() => { const b = document.querySelector('.ur-sheet__body'); b && (b.scrollTop = 1e5); document.querySelector('.ur-sheet').scrollTop = 1e5; });
  await sleep(400); await page.screenshot({ path: S(`q-${W}-step2-bottom`) });
  const info = await page.evaluate(() => { const s = document.querySelector('.ur-sheet'); const r = s.getBoundingClientRect(); return { rect: [r.x, r.y, r.width, r.height], yellow: [...document.querySelectorAll('.ur-btn--primary')].filter(e => e.offsetParent).map(e => e.textContent.trim()) }; });
  console.log(W, JSON.stringify(info));
  await ctx.close();
}
await browser.close();
