// focused states at full resolution
import { launch, BASE, S, sleep } from './lib.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await sleep(1500);
const cdp = await ctx.newCDPSession(page);
const scrollTo = async (y) => { let cur = await page.evaluate(() => scrollY); while (Math.abs(cur - y) > 4) { const d = Math.max(-300, Math.min(300, y - cur)); await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 420, yDistance: -d, speed: 1600 }); await sleep(60); const n = await page.evaluate(() => scrollY); if (n === cur) break; cur = n; } await sleep(900); };
for (const y of [1900, 2250, 2600, 3500, 3850]) { await scrollTo(y); await page.screenshot({ path: S('z-home-' + y) }); }
await page.goto(BASE + '/about/', { waitUntil: 'load' }); await sleep(1200);
await scrollTo(560); await sleep(1500); await page.screenshot({ path: S('z-about-one') });
await ctx.close(); await browser.close();
