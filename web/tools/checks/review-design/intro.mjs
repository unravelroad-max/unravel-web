import { launch, BASE, S, sleep, sheet } from './lib.mjs';
const browser = await launch();
for (const [W, H] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'commit' });
  const files = [];
  for (const t of [250, 900, 1800, 2800, 3800, 4500, 4800, 5000, 5200, 5500, 6000, 7200]) {
    const d = t - (Date.now() - t0); if (d > 0) await sleep(d);
    const f = S(`intro-${W}-${String(t).padStart(4, '0')}`); await page.screenshot({ path: f }); files.push(f);
  }
  console.log(W, 'errs', errs, await page.evaluate(() => ({ cls: document.documentElement.className, y: scrollY, intro: !!document.querySelector('[class*=intro]'), overflow: getComputedStyle(document.documentElement).overflow + '/' + getComputedStyle(document.body).overflow })));
  // second visit in same session: no intro
  await page.goto(BASE + '/', { waitUntil: 'load' }); await sleep(250);
  const f2 = S(`intro-${W}-second-visit-250`); await page.screenshot({ path: f2 }); files.push(f2);
  await ctx.close();
  const cols = W < 800 ? 4 : 2, cell = W < 800 ? 390 : 900;
  for (let k = 0, n = 0; k < files.length; k += 4, n++) await sheet(browser, files.slice(k, k + 4), S(`sheet-intro-${W}-${n}`), cols, cell);
}
// load frames without intro
for (const [W, H, p, name] of [[390, 844, '/?loader=off', 'home'], [390, 844, '/trips/', 'trips'], [390, 844, '/about/', 'about'], [390, 844, '/trips/meghalaya/', 'megh']]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const t0 = Date.now();
  await page.goto(BASE + p, { waitUntil: 'commit' });
  const files = [];
  for (const t of [200, 450, 800, 1400]) { const d = t - (Date.now() - t0); if (d > 0) await sleep(d); const f = S(`load-${name}-${t}`); await page.screenshot({ path: f }); files.push(f); }
  await ctx.close();
  await sheet(browser, files, S(`sheet-load-${name}`), 4, 390);
}
await browser.close();
