import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
for (const [W, H, y] of [[390, 844, 2250], [1440, 900, 1750]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await sleep(1500);
  await page.evaluate(yy => scrollTo({ top: yy, behavior: 'instant' }), y);
  await sleep(900); await page.screenshot({ path: S(`stops-${W}-jump-900`) });
  await sleep(3000); await page.screenshot({ path: S(`stops-${W}-jump-3900`) });
  console.log(W, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[class*=stop], [class*=dot], [class*=node]')].filter(e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.top < innerHeight && r.width < 60 && r.width > 0; }).slice(0, 8).map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return [String(e.className.baseVal ?? e.className).slice(0, 30), Math.round(r.left), Math.round(r.top), Math.round(r.width), cs.opacity, cs.transform.slice(0, 28), e.textContent.trim().slice(0, 3)]; }))));
  await ctx.close();
}
await browser.close();
