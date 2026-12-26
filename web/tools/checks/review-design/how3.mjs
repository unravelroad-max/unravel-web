import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' }); await sleep(1800);
await page.evaluate(() => window.scrollTo({ top: 760, behavior: 'instant' }));
const t0 = Date.now();
for (let i = 0; i < 14; i++) {
  const s = await page.evaluate(() => [...document.querySelectorAll('.ps-step')].map(e => [e.tagName, e.classList.contains('ps-wait'), getComputedStyle(e).opacity, getComputedStyle(e.querySelector('.ps-step__body')).opacity.slice(0, 4)]));
  console.log(Date.now() - t0, JSON.stringify(s.slice(1)));
  await sleep(140);
}
await browser.close();
