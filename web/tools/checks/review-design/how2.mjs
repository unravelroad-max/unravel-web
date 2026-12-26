import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' }); await sleep(1800);
const st = () => page.evaluate(() => [...document.querySelectorAll('.ps-step')].map(e => { const r = e.getBoundingClientRect(); const b = e.querySelector('.ps-step__body'); return [Math.round(r.top), e.classList.contains('ps-wait'), getComputedStyle(b).opacity]; }));
console.log('load', JSON.stringify(await st()));
await page.evaluate(() => window.scrollTo({ top: 760, behavior: 'instant' }));
for (const t of [300, 900, 2000, 4000, 8000]) { await sleep(t === 300 ? 300 : t - [0,300,900,2000,4000][[300,900,2000,4000,8000].indexOf(t)]); console.log(t, JSON.stringify(await st())); if (t !== 300) await page.screenshot({ path: S('how-390-jump-' + t) }); }
// user flings: touch scroll fast
await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' }); await sleep(1800);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 600, yDistance: -760, speed: 3000 });
for (const t of [200, 800, 1600, 3000]) { await sleep(t === 200 ? 200 : t - [0,200,800,1600][[200,800,1600,3000].indexOf(t)]); console.log('fling', t, await page.evaluate(() => scrollY), JSON.stringify(await st())); await page.screenshot({ path: S('how-390-fling-' + t) }); }
await browser.close();
