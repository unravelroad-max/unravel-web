// Screenshots of the six "one person" pages: first screen and full page at five sizes.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/shots.mjs [page ...] [--w=360,1440]
import { launch, open, BASE, HERE } from '../lib.mjs';
import path from 'node:path';
const PAGES = { how: '/how-it-works/', about: '/about/', cancel: '/cancellation-policy/', pay: '/payment-terms/', privacy: '/privacy/', custom: '/custom-trip/' };
const SIZES = [[360, 640], [390, 844], [768, 1024], [1440, 900], [1920, 1080]];
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const widths = (args.find((a) => a.startsWith('--w=')) || '').slice(4).split(',').filter(Boolean).map(Number);
const browser = await launch();
const problems = [];
for (const [w, h] of SIZES) {
  if (widths.length && !widths.includes(w)) continue;
  for (const [name, url] of Object.entries(PAGES)) {
    if (only.length && !only.includes(name)) continue;
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2600); // entrances finished
    await page.screenshot({ path: path.join(HERE, 'person/shots', `${w}-${name}-1-first.png`) });
    // walk the page so everything that arrives on scroll has arrived, then take the whole page
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += Math.round(h * 0.7)) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(350); }
    await page.waitForTimeout(1800);
    await page.evaluate(() => { scrollTo(0, 0); const b = document.querySelector('.ur-bar'); if (b) b.style.display = 'none'; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(HERE, 'person/shots', `${w}-${name}-2-full.png`), fullPage: true });
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (side) problems.push(`${w} ${name}: sideways scroll ${side}px`);
    const waiting = await page.evaluate(() => document.querySelectorAll('.ps-wait').length);
    if (waiting) problems.push(`${w} ${name}: ${waiting} elements still waiting`);
    if (errors.length) problems.push(`${w} ${name}: ${errors.join(' | ')}`);
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'no problems: sideways scroll 0, nothing left waiting, no console errors');
