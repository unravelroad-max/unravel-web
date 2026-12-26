import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
for (const [W, H] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' }); await sleep(1500);
  const state = () => page.evaluate(() => [...document.querySelectorAll('main li, main [data-reveal], main [class*=step]')].filter(e => /step/i.test(e.className)).map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return [e.className.slice(0, 40), Math.round(r.top), Math.round(r.height), cs.opacity, cs.visibility, cs.transform.slice(0, 30)]; }));
  // slow real scrolling: 100px every 120ms
  const cdp = await ctx.newCDPSession(page);
  for (let i = 0; i < 16; i++) {
    if (W < 800) await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 400, yDistance: -110, speed: 900 });
    else await page.mouse.wheel(0, 110);
    await sleep(120);
    if (i % 4 === 3) await page.screenshot({ path: S(`how-${W}-slow-${i}`) });
  }
  console.log(W, 'after slow scroll', await page.evaluate(() => scrollY), JSON.stringify(await state()));
  await sleep(4000);
  await page.screenshot({ path: S(`how-${W}-slow-wait4s`) });
  console.log(W, 'after 4s', JSON.stringify(await state()));
  await ctx.close();
}
await browser.close();
