// Screenshots of the shared parts at 360, 390 and 1440 px, plus sideways-scroll figures.
// Run: node tools/checks/shots.mjs   (local server must be up)
import { launch, open, BASE, shot, fillQuote } from './lib.mjs';
const browser = await launch();
const report = [];
for (const width of [360, 390, 1440]) {
  const { ctx, page, errors } = await open(browser, { viewport: { width, height: width > 1000 ? 900 : 780 } });
  page._allow404 = true;
  // The endpoint is mocked so that screenshots write no lead: a server "yes" at 360 and 1440, a dead network at 390.
  await page.route('**/api/lead.php', (r) => width === 390 ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=Hi' }) }));
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' }); // without the intro, which has its own screenshots (tools/checks/intro/)
  await page.waitForTimeout(1200);
  const scroll = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.push(`${width}: page sideways scroll ${await scroll()} px`);
  await page.screenshot({ path: shot(`${width}-1-header`) });
  if (width < 1000) {
    await page.click('[data-menu-toggle]');
    await page.waitForTimeout(600);
    await page.screenshot({ path: shot(`${width}-2-menu-open`) });
    await page.click('[data-menu-toggle]');
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: shot(`${width}-3-footer`) });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);

  await page.click('.ur-actions [data-quote-open]');
  await page.waitForTimeout(1000);
  report.push(`${width}: sheet step 1 sideways scroll ${await scroll()} px, sheet inner ${await page.evaluate(() => { const s = document.querySelector('.ur-sheet'); return s.scrollWidth - s.clientWidth; })} px`);
  await page.screenshot({ path: shot(`${width}-4-sheet-step1`) });
  await page.click('#quote-form [data-form-next]'); // nothing chosen: step 1 errors
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot(`${width}-5-sheet-step1-errors`) });
  await page.selectOption('#quote-form-month', { index: 1 });
  await page.fill('#quote-form-pax', '12');
  await page.check('#quote-form [name=hub][value=delhi]', { force: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot(`${width}-6-sheet-over10`) });
  await page.click('#quote-form [data-form-next]');
  await page.waitForTimeout(600);
  await page.fill('#quote-form-wa', '12345');
  await page.click('#quote-form [data-form-send]');
  await page.waitForTimeout(700);
  report.push(`${width}: sheet step 2 sideways scroll ${await scroll()} px, sheet inner ${await page.evaluate(() => { const s = document.querySelector('.ur-sheet'); return s.scrollWidth - s.clientWidth; })} px`);
  await page.screenshot({ path: shot(`${width}-7-sheet-step2-errors`) });
  await page.evaluate(() => { document.querySelector('.ur-sheet').scrollTop = 0; });
  await page.screenshot({ path: shot(`${width}-7b-sheet-step2-errors-top`) });
  await page.check('#quote-form [name=budget_band][value="25_40"]', { force: true });
  await page.fill('#quote-form-name', 'Asha Verma');
  await page.fill('#quote-form-wa', '9812345678');
  await page.check('#quote-form [name=consent]');
  await page.click('#quote-form [data-form-send]');
  await page.waitForTimeout(1500);
  const sent = await page.evaluate(() => !document.querySelector('[data-form-done="quote-form"]').hidden);
  report.push(`${width}: after send: ${sent ? 'thank-you state' : 'failure state'}`);
  await page.screenshot({ path: shot(`${width}-8-sheet-${sent ? 'thanks' : 'failed'}`) });
  report.push(`${width}: console errors: ${errors.filter((e) => !/lead\.php|ERR_FAILED/.test(e)).join(' | ') || 'none'}`);
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
