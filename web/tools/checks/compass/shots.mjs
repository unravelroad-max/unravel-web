// Screenshots of the compass pages. Run: BASE=http://127.0.0.1:8022 node tools/checks/compass/shots.mjs [filter]
// First screen, full page (after scrolling through it so every reveal has run) and the quote sheet opened from a trip.
// The endpoint is mocked: nothing is saved. Also prints sideways scroll and console errors.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, open, BASE } from '../lib.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const shot = (name) => path.join(HERE, 'shots', name + '.png');
const only = process.argv[2] || '';
const SIZES = [[360, 640], [390, 844], [768, 1024], [1440, 900], [1920, 1080]];
const PAGES = { trips: '/trips/', trip: '/trips/goa-couple-getaway/', delhi: '/trips/?hub=delhi', kashmir: '/trips/kashmir-couple/?hub=delhi', jaisalmer: '/trips/jaisalmer-desert-camp/' };
const browser = await launch();
const report = [];
for (const [width, height] of SIZES) {
  for (const [name, url] of Object.entries(PAGES)) {
    const tag = `${width}-${name}`;
    if (only && !tag.includes(only)) continue;
    const { ctx, page, errors } = await open(browser, { viewport: { width, height } });
    await page.route('**/api/lead.php', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=Hi' }) }));
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2600);
    await page.screenshot({ path: shot(`${tag}-1-first`) });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += Math.round(height * 0.6)) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(450); }
    await page.waitForTimeout(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot(`${tag}-2-full`), fullPage: true });
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    report.push(`${tag}: sideways scroll ${side} px; console errors: ${errors.join(' | ') || 'none'}`);
    if (name === 'trip' || name === 'trips') {
      // the sheet, opened from a trip: the row's own button on /trips/, the page's button on a trip page
      const opener = name === 'trips' ? '[data-cp-row="kashmir-couple"] [data-quote-open]' : (width < 1024 ? '.ur-bar [data-quote-open]' : '.cp-hero .cp-cta [data-quote-open]');
      await page.locator(opener).scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.click(opener);
      await page.waitForTimeout(1100);
      await page.screenshot({ path: shot(`${tag}-3-sheet`) });
      report.push(`${tag}: sheet title "${await page.textContent('[data-sheet-title]')}", trip "${await page.textContent('[data-sheet-sub]')}", sideways scroll ${await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)} px`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(report.join('\n'));
