// End to end against the real endpoint. THIS WRITES TEST LEADS (made-up people) to private_leads/.
// Run: node tools/checks/e2e.mjs   (local server must be up). It empties the local rate-limit file first.
import fs from 'node:fs';
import { launch, open, BASE, shot, HERE } from './lib.mjs';
fs.writeFileSync(HERE + '/../../private_leads/ratelimit.json', '{}');
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const browser = await launch();

/* With JavaScript: the sheet, a real send, the thank-you state. */
{
  const { ctx, page, errors } = await open(browser);
  await page.goto(BASE + '/trips/kashmir-couple/', { waitUntil: 'networkidle' });
  await page.click('main [data-quote-open]:visible');
  await page.waitForTimeout(900); // the sheet slides in
  await page.selectOption('#quote-form-month', '2027-03');
  await page.check('#quote-form [name=hub][value=jaipur]', { force: true });
  await page.click('#quote-form [data-form-next]');
  await page.check('#quote-form [name=budget_band][value="40_60"]', { force: true });
  await page.fill('#quote-form-name', 'Test Visitor One');
  await page.fill('#quote-form-wa', '9000000001');
  await page.fill('#quote-form-note', 'Automated test from tools/checks/e2e.mjs. Not a real enquiry.');
  await page.check('#quote-form [name=consent]');
  await page.waitForTimeout(3200); // the endpoint refuses a send within 3 seconds of the page being made
  const [res] = await Promise.all([page.waitForResponse('**/api/lead.php'), page.click('#quote-form [data-form-send]')]);
  const body = await res.json().catch(() => ({}));
  await page.waitForTimeout(1200);
  const seen = await page.evaluate(() => ({ done: !document.querySelector('[data-form-done="quote-form"]').hidden, ref: document.querySelector('[data-done-ref]').textContent, name: document.querySelector('[data-done-name]').textContent, wa: document.querySelector('[data-done-wa]').href }));
  ok('with JavaScript: real send answers 200 and the sheet shows the server reference', res.status() === 200 && seen.done && /^UR-\d{4}-[0-9A-Z]{4,}$/.test(seen.ref) && seen.ref === body.lead_ref && seen.name === 'Test Visitor One' && seen.wa === body.wa_url, `${res.status()} ${JSON.stringify(seen)}`);
  ok('with JavaScript: WhatsApp message carries the reference and the trip', decodeURIComponent(seen.wa).includes(seen.ref) && /Kashmir/.test(decodeURIComponent(seen.wa)), decodeURIComponent(seen.wa));
  await page.screenshot({ path: shot('390-e2e-js-thanks') });
  ok('no console errors (with JavaScript)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* Without JavaScript: refused once by the server (answers kept, reasons shown), then sent. */
fs.writeFileSync(HERE + '/../../private_leads/ratelimit.json', '{}'); // the endpoint allows one saved lead per address in 10 seconds
{
  const { ctx, page, errors } = await open(browser, { javaScriptEnabled: false });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  const f = page.locator('#quote-form');
  await f.locator('[name=travel_month]').selectOption('2027-04');
  await f.locator('[name=pax]').fill('4');
  await f.locator('[name=hub][value=delhi]').check({ force: true });
  await f.locator('[name=budget_band][value="15_25"]').check({ force: true });
  await f.locator('[name=name]').fill('=Asha'); // a sign the server refuses in a name (digits are allowed)
  await f.locator('[name=whatsapp]').fill('9000000002');
  await f.locator('[name=consent]').check();
  await page.waitForTimeout(3200);
  await Promise.all([page.waitForNavigation(), f.locator('[data-form-send]').click()]);
  const back = new URL(page.url());
  const alert = page.locator('#form-error');
  ok('no JavaScript, refused: back on the same page with ?form=err, scrolled to the message', back.pathname === '/trips/goa-couple-getaway/' && back.searchParams.get('form') === 'err' && back.hash === '#form-error' && await alert.isVisible() && await alert.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }).catch(() => true), page.url());
  ok('no JavaScript, refused: the reason is beside the field', (await f.locator('[data-field="name"] .ur-error').textContent()) === 'Enter your name in 2 to 60 characters: letters, numbers, spaces and . , \' - & ( )' && (await alert.textContent()).includes('1 thing to fix below. What you typed is kept.'));
  ok('no JavaScript, refused: answers kept', await f.locator('[name=name]').inputValue() === '=Asha' && await f.locator('[name=whatsapp]').inputValue() === '9000000002' && await f.locator('[name=pax]').inputValue() === '4' && await f.locator('[name=travel_month]').inputValue() === '2027-04' && await f.locator('[name=hub][value=delhi]').isChecked() && await f.locator('[name=budget_band][value="15_25"]').isChecked() && await f.locator('[name=consent]').isChecked() && await f.locator('select[name=package_slug]').inputValue() === 'goa-couple-getaway');
  await page.waitForTimeout(600); // let the page-to-page cross-fade finish
  await page.screenshot({ path: shot('390-e2e-nojs-refused') });
  await f.locator('[name=name]').fill('Test Visitor Two');
  await page.waitForTimeout(3200);
  await Promise.all([page.waitForNavigation(), f.locator('[data-form-send]').click()]);
  const done = new URL(page.url());
  const h1 = await page.locator('h1').textContent();
  const ref = done.searchParams.get('ref') || '';
  ok('no JavaScript, sent: lands on /thank-you/?ref=… and greets by name', done.pathname === '/thank-you/' && /^UR-\d{4}-[0-9A-Z]{4,}$/.test(ref) && h1 === 'Got it, Test Visitor Two.' && (await page.locator('main').textContent()).includes(ref), `${page.url()} | ${h1}`);
  ok('no JavaScript, sent: "Continue on WhatsApp" carries the reference', decodeURIComponent(await page.locator('main a.ur-btn--wa').getAttribute('href')).includes(ref));
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot('390-e2e-nojs-thanks') });
  await page.reload({ waitUntil: 'networkidle' });
  ok('no JavaScript: reloading the thank-you page no longer shows the name (the cookie is used once)', (await page.locator('h1').textContent()) === 'Got it.');
  ok('no console errors (no JavaScript)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(HERE + '/../../private_leads/ratelimit.json', '{}');
console.log(out.join('\n'));
console.log(`\n${out.filter((l) => l.startsWith('PASS')).length} passed, ${out.filter((l) => l.startsWith('FAIL')).length} failed`);
