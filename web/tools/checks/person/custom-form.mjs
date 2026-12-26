// The custom-trip form, end to end against the real endpoint, with and without JavaScript, with bad input.
// THIS WRITES TEST LEADS (made-up people) to private_leads/. It empties the local rate-limit file between runs.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/custom-form.mjs
import fs from 'node:fs';
import path from 'node:path';
import { launch, open, BASE, HERE } from '../lib.mjs';
const RATE = HERE + '/../../private_leads/ratelimit.json';
const shot = (n) => path.join(HERE, 'person/shots', n + '.png');
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const browser = await launch();
const errorsIn = (page) => page.evaluate(() => [...document.querySelectorAll('#custom .ur-field.is-bad .ur-error')].map((p) => p.textContent));

/* 1. With JavaScript, by keyboard where it matters: bad input on both steps, then a real send. */
fs.writeFileSync(RATE, '{}');
{
  const { ctx, page, errors } = await open(browser);
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'networkidle' });
  const t0 = Date.now();
  const first = await page.evaluate(() => ({
    type: document.querySelector('#custom [name=type]').value,
    step1: !document.querySelector('#custom [data-step="1"]').hidden, step2: document.querySelector('#custom [data-step="2"]').hidden,
    where: !!document.querySelector('#custom-where') && document.querySelector('#custom-where').offsetWidth > 0,
    vibes: [...document.querySelectorAll('#custom [name=vibe]')].map((i) => i.value).join(','),
    honest: [...document.querySelectorAll('#custom .ur-hint')].some((p) => p.offsetWidth && p.textContent.includes('If we don’t have checked stays there yet, we’ll tell you honestly.')),
    bar: !!document.querySelector('.ur-bar'), sheetOpen: document.querySelector('.ur-sheet').open,
  }));
  ok('page: the form is in the page as type custom, step 1 showing, with the place field and the chips', first.type === 'custom' && first.step1 && first.step2 && first.where && first.vibes.split(',').length >= 5, JSON.stringify(first));
  ok('page: "If we don’t have checked stays there yet, we’ll tell you honestly." shows under the button', first.honest);
  ok('page: no phone bottom bar, no dialog opened by itself', !first.bar && !first.sheetOpen);

  // step 1 with nothing chosen
  await page.focus('#custom [data-form-next]'); await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  let bad = await errorsIn(page);
  ok('step 1, nothing chosen: says what to do', bad.includes('Choose a month, or use exact dates') && bad.includes('Choose where you start from'), bad.join(' | '));
  ok('step 1 errors: focus on the first wrong answer, WhatsApp offered', await page.evaluate(() => document.activeElement.name === 'travel_month' && !!document.querySelector('#custom [data-form-alert] a[href^="https://wa.me/"]')));
  await page.screenshot({ path: shot('390-custom-form-1-errors') });
  // travellers out of range
  await page.focus('#custom-pax'); await page.keyboard.press('Control+A'); await page.keyboard.type('25');
  await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  bad = await errorsIn(page);
  ok('step 1, 25 travellers: "Enter a number of travellers from 1 to 20"', bad.includes('Enter a number of travellers from 1 to 20'), bad.join(' | '));
  await page.focus('#custom-pax'); await page.keyboard.press('Control+A'); await page.keyboard.type('11');
  ok('11 travellers: the groups-of-8–10 note shows', await page.evaluate(() => getComputedStyle(document.querySelector('#custom [data-pax-note]')).display !== 'none'));
  await page.keyboard.press('Control+A'); await page.keyboard.type('3');
  await page.focus('#custom-where'); await page.keyboard.type('Spiti Valley');
  // chips by keyboard; the chosen chip springs (site.js) — look for its transform while it moves
  await page.focus('#custom [name=vibe][value=snow]'); await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  const sprang = await page.evaluate(() => { const s = document.querySelector('#custom [name=vibe][value=snow] + span'); return { checked: document.querySelector('#custom [name=vibe][value=snow]').checked, moving: /scale/.test(s.getAttribute('style') || '') }; });
  ok('chips: chosen with Space, and the chosen chip springs', sprang.checked && sprang.moving, JSON.stringify(sprang));
  await page.focus('#custom-month'); await page.keyboard.type('March');
  await page.focus('#custom [name=hub][value=jaipur]'); await page.keyboard.press('Space');
  await page.keyboard.press('Enter'); await page.waitForTimeout(700);
  ok('step 1 fixed: Enter moves to step 2 and focus follows', await page.evaluate(() => !document.querySelector('#custom [data-step="2"]').hidden && document.querySelector('#custom [data-step="1"]').hidden && document.activeElement.matches('#custom [data-step="2"] legend')));

  // step 2 with bad input
  await page.focus('#custom-name'); await page.keyboard.type('A');
  await page.focus('#custom-wa'); await page.keyboard.type('12345');
  await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  bad = await errorsIn(page);
  ok('step 2, bad input: each message says what to do', ['Choose a budget band', 'Enter your name', 'Enter a 10-digit mobile number', 'Tick the box so we can reply to you on WhatsApp'].every((m) => bad.includes(m)), bad.join(' | '));
  ok('step 2, bad input: what was typed is kept', await page.evaluate(() => document.querySelector('#custom-name').value === 'A' && document.querySelector('#custom-wa').value === '12345'));
  await page.screenshot({ path: shot('390-custom-form-2-errors'), fullPage: true });
  await page.focus('#custom [name=budget_band][value="25_40"]'); await page.keyboard.press('Space');
  await page.focus('#custom-name'); await page.keyboard.press('Control+A'); await page.keyboard.type('Test Custom One');
  await page.focus('#custom-wa'); await page.keyboard.press('Control+A'); await page.keyboard.type('+91 90000 00011');
  ok('phone: +91 and spaces cleaned to 10 digits', await page.evaluate(() => document.querySelector('#custom-wa').value === '9000000011'));
  await page.focus('#custom-note'); await page.keyboard.type('Automated test from tools/checks/person/custom-form.mjs. Not a real enquiry.');
  await page.focus('#custom [name=consent]'); await page.keyboard.press('Space');
  await page.waitForTimeout(Math.max(0, 3200 - (Date.now() - t0))); // the endpoint refuses a send within 3 seconds of the page being made
  await page.focus('#custom-name');
  const [res] = await Promise.all([page.waitForResponse('**/api/lead.php'), page.keyboard.press('Enter')]);
  const sent = res.request().postDataJSON(), body = await res.json().catch(() => ({}));
  await page.waitForTimeout(1300);
  const seen = await page.evaluate(() => ({ done: !document.querySelector('[data-form-done="custom"]').hidden, formHidden: document.querySelector('#custom').hidden, ref: document.querySelector('[data-form-done="custom"] [data-done-ref]').textContent, name: document.querySelector('[data-form-done="custom"] [data-done-name]').textContent, wa: document.querySelector('[data-form-done="custom"] [data-done-wa]').href, focus: document.activeElement.matches('[data-form-done="custom"]') }));
  ok('sent: posted type custom with the place, the chip and no trip', sent.type === 'custom' && sent.destination_idea === 'Spiti Valley' && sent.vibe === 'snow' && !sent.package_slug && sent.pax === '3' && sent.hub === 'jaipur' && sent.budget_band === '25_40' && sent.whatsapp === '9000000011' && sent.landing_path === '/custom-trip/', JSON.stringify(sent));
  ok('sent: 200, and the page shows "Got it, Test Custom One." with the server reference', res.status() === 200 && seen.done && seen.formHidden && seen.focus && /^UR-\d{4}-[0-9A-Z]{4,}$/.test(seen.ref) && seen.ref === body.lead_ref && seen.name === 'Test Custom One', `${res.status()} ${JSON.stringify(seen)} ${JSON.stringify(body)}`);
  ok('sent: "Continue on WhatsApp" carries the reference and the place', decodeURIComponent(seen.wa).includes(seen.ref) && /Spiti Valley/.test(decodeURIComponent(seen.wa)), decodeURIComponent(seen.wa));
  await page.screenshot({ path: shot('390-custom-form-3-thanks') });
  ok('with JavaScript: no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* 2. Without JavaScript: the browser blocks an empty send; the server refuses a bad name and keeps the answers; then a real send. */
fs.writeFileSync(RATE, '{}');
{
  const { ctx, page, errors } = await open(browser, { javaScriptEnabled: false });
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'networkidle' });
  const f = page.locator('#custom');
  ok('no JavaScript: both steps and the send button are on the page', await f.locator('[data-step="1"]').isVisible() && await f.locator('[data-step="2"]').isVisible() && await f.locator('[data-form-send]').isVisible() && await f.locator('[name=destination_idea]').isVisible() && await f.locator('[name=vibe][value=desert]').count() === 1);
  await f.locator('[data-form-send]').click();
  await page.waitForTimeout(500);
  ok('no JavaScript, empty send: the browser stops it (still on the page, a required field is invalid)', new URL(page.url()).pathname === '/custom-trip/' && !page.url().includes('form=err') && await page.evaluate(() => !document.querySelector('#custom').checkValidity()));
  await f.locator('[name=destination_idea]').fill('Rann of Kutch');
  await f.locator('[name=vibe][value=desert]').check({ force: true });
  await f.locator('[name=travel_month]').selectOption('2027-04');
  await f.locator('[name=pax]').fill('5');
  await f.locator('[name=hub][value=self]').check({ force: true });
  await f.locator('[name=budget_band][value="15_25"]').check({ force: true });
  await f.locator('[name=name]').fill('=Asha'); // starts with a sign: the browser allows it, the server does not (digits are allowed now)
  await f.locator('[name=whatsapp]').fill('9000000012');
  await f.locator('[name=consent]').check();
  await page.waitForTimeout(3200);
  await Promise.all([page.waitForNavigation(), f.locator('[data-form-send]').click()]);
  const back = new URL(page.url());
  const alert = page.locator('#form-error');
  ok('no JavaScript, refused by the server: back on /custom-trip/?form=err at the message', back.pathname === '/custom-trip/' && back.searchParams.get('form') === 'err' && back.hash === '#form-error' && await alert.isVisible(), page.url());
  ok('no JavaScript, refused: the reason is beside the field, WhatsApp offered', (await f.locator('[data-field="name"] .ur-error').textContent()).trim() === "Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )" && (await alert.textContent()).includes('What you typed is kept.') && await alert.locator('a[href^="https://wa.me/"]').count() === 1, await f.locator('[data-field="name"] .ur-error').textContent());
  ok('no JavaScript, refused: answers kept, the place and the chip too', await f.locator('[name=name]').inputValue() === '=Asha' && await f.locator('[name=whatsapp]').inputValue() === '9000000012' && await f.locator('[name=pax]').inputValue() === '5' && await f.locator('[name=travel_month]').inputValue() === '2027-04' && await f.locator('[name=destination_idea]').inputValue() === 'Rann of Kutch' && await f.locator('[name=vibe][value=desert]').isChecked() && await f.locator('[name=hub][value=self]').isChecked() && await f.locator('[name=budget_band][value="15_25"]').isChecked() && await f.locator('[name=consent]').isChecked());
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot('390-custom-form-4-nojs-refused') });
  await f.locator('[name=name]').fill('Test Custom Two');
  await page.waitForTimeout(3200);
  await Promise.all([page.waitForNavigation(), f.locator('[data-form-send]').click()]);
  const done = new URL(page.url()), ref = done.searchParams.get('ref') || '';
  ok('no JavaScript, sent: lands on /thank-you/?ref=… and greets by name', done.pathname === '/thank-you/' && /^UR-\d{4}-[0-9A-Z]{4,}$/.test(ref) && (await page.locator('h1').textContent()).includes('Test Custom Two'), page.url());
  ok('no JavaScript: no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* 3. anime.js blocked: the form still sends (mocked here, nothing saved). */
{
  const { ctx, page } = await open(browser);
  await page.route('**/anime.v1.min.js*', (r) => r.abort());
  await page.route('**/api/lead.php', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=test' }) }));
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'networkidle' });
  await page.selectOption('#custom-month', { index: 1 });
  await page.check('#custom [name=hub][value=delhi]', { force: true });
  await page.click('#custom [data-form-next]');
  await page.check('#custom [name=budget_band][value="25_40"]', { force: true });
  await page.fill('#custom-name', 'Test Custom Three'); await page.fill('#custom-wa', '9000000013'); await page.check('#custom [name=consent]');
  await page.click('#custom [data-form-send]'); await page.waitForTimeout(600);
  ok('anime.js blocked: two steps, send and thank-you state all work', await page.evaluate(() => !document.querySelector('[data-form-done="custom"]').hidden && document.querySelector('[data-form-done="custom"] [data-done-ref]').textContent === 'UR-2701-0042' && !document.documentElement.classList.contains('motion')));
  await ctx.close();
}
/* 4. reduced motion: the same, mocked. */
{
  const { ctx, page } = await open(browser, { reducedMotion: 'reduce' });
  await page.route('**/api/lead.php', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=test' }) }));
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'networkidle' });
  await page.selectOption('#custom-month', { index: 1 });
  await page.check('#custom [name=hub][value=delhi]', { force: true });
  await page.check('#custom [name=vibe][value=hills]', { force: true });
  const still = await page.evaluate(() => !(document.querySelector('#custom [name=vibe][value=hills] + span').getAttribute('style') || '').includes('scale'));
  await page.click('#custom [data-form-next]');
  await page.check('#custom [name=budget_band][value="25_40"]', { force: true });
  await page.fill('#custom-name', 'Test Custom Four'); await page.fill('#custom-wa', '9000000014'); await page.check('#custom [name=consent]');
  await page.click('#custom [data-form-send]'); await page.waitForTimeout(600);
  ok('reduced motion: the form works and the chip does not move', still && await page.evaluate(() => !document.querySelector('[data-form-done="custom"]').hidden));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(RATE, '{}');
console.log(out.join('\n'));
console.log(`\n${out.filter((l) => l.startsWith('PASS')).length} passed, ${out.filter((l) => l.startsWith('FAIL')).length} failed`);
