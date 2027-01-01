// The owner side in a real browser, at 390 and 1440 px: sign-up and a price proposal by keyboard only,
// focus on the first wrong field, no sideways scroll, no console errors, 44 px targets, and the main
// path again with JavaScript switched off.
//
// It starts its own server on a free port with a throwaway site folder, and EMPTIES the owner and stay
// tables of the database it is given (the name must contain "test"). Emails are written to files.
// Run from web/:
//   UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test_partner;user=root;pass=...' node tools/checks/partner/check.mjs
// SHOTS=/some/folder puts the screenshots there (default: tools/checks/partner/shots/).
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { launch, open, HERE } from '../lib.mjs';

const WEB = path.resolve(HERE, '../..');
const SHOTS = process.env.SHOTS || path.join(HERE, 'partner/shots');
fs.mkdirSync(SHOTS, { recursive: true });
const db = Object.fromEntries((process.env.UR_TEST_DB || '').split(';').filter(Boolean).map((kv) => [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)]));
if (!/test/.test(db.name || '')) { console.log('Set UR_TEST_DB to a database whose name contains "test".'); process.exit(2); }

/* A throwaway site folder: its config (with the database password) lives outside web/ and is deleted at the end. */
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ur-partner-check-'));
for (const d of ['private_config', 'private_data', 'private_leads']) fs.mkdirSync(path.join(root, d), { mode: 0o700 });
const q = (s) => "'" + String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
fs.writeFileSync(path.join(root, 'private_config/config.php'), `<?php return ['secret' => 'partner-check-secret-0123456789abcdef', 'mail' => ['transport' => 'file'],
  'db' => ['host' => ${q(db.host)}, 'port' => ${q(db.port)}, 'name' => ${q(db.name)}, 'user' => ${q(db.user)}, 'pass' => ${q(db.pass)}]];`, { mode: 0o600 });
fs.copyFileSync(path.join(WEB, 'private_data/packages.json'), path.join(root, 'private_data/packages.json'));
const env = { PATH: process.env.PATH, UR_TEST_ROOT: root };
const port = await new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const BASE = 'http://127.0.0.1:' + port;
const server = spawn('php', ['-d', 'error_log=' + root + '/php-error.log', '-d', 'log_errors=1', '-d', 'display_errors=0', '-S', '127.0.0.1:' + port, '-t', WEB + '/public_html', WEB + '/public_html/router.php'], { cwd: WEB, env, stdio: 'ignore' });
const admin = (...args) => execFileSync('php', [path.join(HERE, 'partner/db.php'), ...args], { env }).toString().trim();
for (let i = 0; i < 100; i++) { try { await fetch(BASE + '/robots.txt'); break; } catch { await new Promise((r) => setTimeout(r, 50)); } }

const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note && !pass ? ' — ' + note : ''}`);
const shot = (n) => path.join(SHOTS, n + '.png');
/* A screenshot once the cross-fade between pages (base.css: @view-transition) has finished. */
const snap = async (page, name, full = false) => { await page.waitForTimeout(450); await page.screenshot({ path: shot(name), fullPage: full }); };
const EMAIL = 'keyboard.owner@example.test', PASS = 'a long password 1';
const mailLink = (kind) => {
  const dir = path.join(root, 'private_leads/outbox');
  for (const f of fs.readdirSync(dir).sort().reverse()) {
    const m = fs.readFileSync(path.join(dir, f), 'utf8').match(new RegExp('http://[^\\s]+/partner/' + kind + '/\\?t=[0-9a-f]{32}'));
    if (m) return m[0];
  }
  return '';
};
/* Keyboard helpers: Tab until the wanted control has the focus; type over what is there. */
const active = (page) => page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.name || document.activeElement.tagName));
async function tabTo(page, id, max = 80) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((id) => document.activeElement && document.activeElement.id === id, id)) return true;
    await page.keyboard.press('Tab');
  }
  return false;
}
async function typeIn(page, id, text) {
  const there = await tabTo(page, id);
  await page.keyboard.press('Control+A');
  await page.keyboard.type(text);
  return there;
}
/* What every page must hold to: nothing wider than the screen, targets of 44 px, one h1, labels on fields. */
const audit = (page) => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const small = [...document.querySelectorAll('main button, main select, main input:not([type=hidden]):not([type=checkbox]), main a.ur-btn, main a.pt-act, .pt-cal a, .ur-header a, .ur-header button, .dash-top a, .dash-tabs a, .dash-tabs summary, .dash-side a, .dash-side button')]
    .filter((el) => vis(el) && !el.closest('.ur-hp') && el.getBoundingClientRect().height < 43.5).map((el) => (el.textContent || el.name).trim().slice(0, 30) + ' ' + Math.round(el.getBoundingClientRect().height));
  const unlabelled = [...document.querySelectorAll('main input:not([type=hidden]), main select')].filter((el) => vis(el) && !el.closest('.ur-hp') && !(el.labels && el.labels.length)).map((el) => el.name);
  return { wide: document.documentElement.scrollWidth - window.innerWidth, small, unlabelled, h1: document.querySelectorAll('h1').length, title: document.title };
});
const expected4xx = (errors) => { const odd = errors.filter((e) => !/status of 4(01|03|22)|^4(01|03|22) /.test(e)); errors.length = 0; return odd; };

const browser = await launch();
let state;
try {
  admin('wipe');

  /* ---------------------------------------------------------------- 1. sign-up, by keyboard, on a phone */
  {
    const { ctx, page, errors } = await open(browser);
    page._allow404 = true;
    await page.goto(BASE + '/partners/', { waitUntil: 'networkidle' });
    const t0 = Date.now();
    let a = await audit(page);
    ok('390 /partners/: no sideways scroll, 44 px targets, every field labelled, one h1', a.wide <= 0 && !a.small.length && !a.unlabelled.length && a.h1 === 1, JSON.stringify(a));
    ok('390 /partners/: no console errors', errors.length === 0, errors.join(' | '));
    await snap(page, '390-partners', true);

    const typed = [];
    typed.push(await typeIn(page, 'f-owner_name', 'Keyboard Owner'));
    typed.push(await typeIn(page, 'f-whatsapp', '98123 00077'));
    typed.push(await typeIn(page, 'f-email', EMAIL));
    typed.push(await typeIn(page, 'f-password', PASS));
    typed.push(await typeIn(page, 'f-property_name', 'Keyboard Riverside Home'));
    typed.push(await tabTo(page, 'f-kind')); await page.keyboard.type('Homestay');
    typed.push(await typeIn(page, 'f-rooms_count', '6'));
    typed.push(await typeIn(page, 'f-address_line', '12 Testing Lane, Old Town'));
    typed.push(await typeIn(page, 'f-town', 'Manali'));
    typed.push(await typeIn(page, 'f-district', 'Kullu'));
    typed.push(await tabTo(page, 'f-state')); await page.keyboard.type('Himachal');
    typed.push(await typeIn(page, 'f-pincode', '175131'));
    typed.push(await typeIn(page, 'f-gstin', '27aapfu0939f1zw')); // the last character is wrong
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');  // registration number, then the terms box
    ok('sign-up: every field is reached with Tab, in the order on screen', typed.every(Boolean) && (await page.evaluate(() => document.activeElement.name)) === 'terms', JSON.stringify(typed) + ' ' + await active(page));
    const picked = await page.evaluate(() => [document.querySelector('#f-kind').value, document.querySelector('#f-state').value]);
    ok('sign-up: the two lists are chosen by typing', picked[0] === 'homestay' && picked[1] === 'Himachal Pradesh', picked.join(','));
    await page.keyboard.press('Space');
    await page.waitForTimeout(Math.max(0, 3300 - (Date.now() - t0))); // a form sent within 3 seconds is refused
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    const bad = await page.evaluate(() => ({
      focus: document.activeElement.id, msg: document.querySelector('#f-gstin-err').textContent, shown: !document.querySelector('#f-gstin-err').hidden,
      kept: [document.querySelector('#f-owner_name').value, document.querySelector('#f-email').value, document.querySelector('#f-kind').value, document.querySelector('#f-state').value, document.querySelector('#f-gstin').value],
      pw: document.querySelector('#f-password').value, terms: document.querySelector('[name=terms]').checked, alert: document.querySelector('[role=alert]')?.textContent.trim(),
      inView: (() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })(),
    }));
    ok('sign-up, wrong GST number: the focus is on that field, in view, with its message beside it', bad.focus === 'f-gstin' && bad.shown && /not valid/.test(bad.msg) && bad.inView, JSON.stringify(bad));
    ok('sign-up, wrong GST number: what was typed is kept; the password and the terms box are not', bad.kept.join('|') === 'Keyboard Owner|' + EMAIL + '|homestay|Himachal Pradesh|27aapfu0939f1zw' && bad.pw === '' && bad.terms === false && /1 thing to fix/.test(bad.alert || ''), JSON.stringify(bad));
    a = await audit(page);
    ok('390 sign-up with an error: no sideways scroll', a.wide <= 0, JSON.stringify(a));
    await snap(page, '390-partners-error');
    ok('sign-up with an error: no console errors but the 422 itself', expected4xx(errors).length === 0);

    const t1 = Date.now();
    await page.keyboard.press('Control+A'); await page.keyboard.type('27AAPFU0939F1ZV');
    await page.keyboard.press('Shift+Tab'); // back up the form to the password, by keyboard
    for (let i = 0; i < 30 && (await page.evaluate(() => document.activeElement.id)) !== 'f-password'; i++) await page.keyboard.press('Shift+Tab');
    await page.keyboard.type(PASS);
    for (let i = 0; i < 40 && (await page.evaluate(() => document.activeElement.name)) !== 'terms'; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.waitForTimeout(Math.max(0, 3300 - (Date.now() - t1)));
    await Promise.all([page.waitForURL('**/partners/?sent=1**'), page.keyboard.press('Enter')]);
    const sent = await page.evaluate(() => ({ h: document.querySelector('#signup-h').textContent, form: !!document.querySelector('[name=password]'), top: document.querySelector('#signup').getBoundingClientRect().top }));
    ok('sign-up sent: "Check your email", no form, and the page is scrolled to it', sent.h === 'Check your email' && !sent.form && sent.top < 300, JSON.stringify(sent));
    await snap(page, '390-partners-sent');
    ok('sign-up sent: no console errors', errors.length === 0, errors.join(' | '));

    /* the emailed link, then log in by keyboard */
    const link = mailLink('verify');
    await page.goto(link, { waitUntil: 'networkidle' });
    await Promise.all([page.waitForNavigation(), page.click('main button[type=submit], .pt-form button')]);
    ok('the emailed link and its button: "Your email is confirmed"', (await page.textContent('h1')) === 'Your email is confirmed', link ? '' : 'no link in the outbox');
    await snap(page, '390-verify');
    await page.goto(BASE + '/partner/login/', { waitUntil: 'networkidle' });
    await typeIn(page, 'f-email', EMAIL); await typeIn(page, 'f-password', 'the wrong password');
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    const wrong = await page.evaluate(() => ({ focus: document.activeElement.id, alert: document.querySelector('[role=alert]')?.textContent.trim(), email: document.querySelector('#f-email').value }));
    ok('log in, wrong password: one message, the email kept, the focus back on the email field', /do not match an account, or the email has not been confirmed/.test(wrong.alert || '') && wrong.email === EMAIL && wrong.focus === 'f-email', JSON.stringify(wrong));
    await snap(page, '390-login-error');
    expected4xx(errors);
    await typeIn(page, 'f-password', PASS);
    await Promise.all([page.waitForURL(BASE + '/partner/'), page.keyboard.press('Enter')]);
    a = await audit(page);
    ok('logged in: home says "Waiting for approval"', /Waiting for approval/.test(await page.textContent('main')) && a.wide <= 0 && !a.small.length, JSON.stringify(a));
    await snap(page, '390-home-pending', true);
    await page.goto(BASE + '/partner/rooms/');
    ok('before approval: the rooms page is locked, with the reason', /This page opens when we have approved your account/.test(await page.textContent('main')));
    await snap(page, '390-locked');
    expected4xx(errors);

    /* the phone menu */
    await page.goto(BASE + '/partner/', { waitUntil: 'networkidle' });
    const closed = !(await page.isVisible('.dash-sheet'));
    await page.focus('.dash-more summary'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    const menu = await page.evaluate(() => ({ links: [...document.querySelectorAll('.dash-tabs a, .dash-tabs button')].filter((e) => e.offsetParent).map((e) => e.textContent.trim()), wide: document.documentElement.scrollWidth - innerWidth }));
    ok('phone menu: four tabs; the rest opens with Enter: six pages and Log out in all', closed && menu.links.join(',') === 'Overview,Rooms,Availability,Prices,Notifications,Profile,Log out' && menu.wide <= 0, closed + ' ' + JSON.stringify(menu));
    await snap(page, '390-menu-open');

    /* approved: a room, by keyboard */
    admin('approve', EMAIL);
    await page.goto(BASE + '/partner/rooms/', { waitUntil: 'networkidle' });
    await typeIn(page, 'f-name', 'Deluxe double, valley side');
    await typeIn(page, 'f-units_total', '3');
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    ok('a room is added with the keyboard, and the page says so', /is added\. Now propose a price for it\./.test(await page.textContent('[role=status]').catch(() => '')) && /Waiting for our check/.test(await page.textContent('.pt-table')));
    a = await audit(page);
    ok('390 rooms with a row: no sideways scroll, 44 px targets, the row is stacked under its column names', a.wide <= 0 && !a.small.length && (await page.evaluate(() => getComputedStyle(document.querySelector('.pt-table td'), '::before').content)) === '"Room"', JSON.stringify(a));
    await snap(page, '390-rooms', true);

    /* a price, by keyboard: too high first, then right, then confirm */
    await page.goto(BASE + '/partner/rates/', { waitUntil: 'networkidle' });
    await snap(page, '390-rates-step1', true);
    ok('price form: the only room is already chosen and the first bookable night is filled in', await page.evaluate(() => document.querySelector('#f-room').value !== '' && document.querySelector('#f-valid_from').value === document.querySelector('#f-valid_from').min));
    await typeIn(page, 'f-regular', '1200'); await typeIn(page, 'f-net', '1100');
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    const high = await page.evaluate(() => ({ focus: document.activeElement.id, msg: document.querySelector('#f-net-err').textContent, kept: document.querySelector('#f-regular').value + '/' + document.querySelector('#f-net').value,
      inView: (() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })() }));
    ok('price too high: the focus is on "your price", in view, and the message says the most they can ask (₹1,080)', high.focus === 'f-net' && /at most ₹1,080/.test(high.msg) && high.kept === '1200/1100' && high.inView, JSON.stringify(high));
    await snap(page, '390-rates-error');
    expected4xx(errors);
    await page.keyboard.press('Control+A'); await page.keyboard.type('1000');
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    const step2 = await page.evaluate(() => ({ text: document.querySelector('.pt-confirm')?.textContent.replace(/\s+/g, ' ') || '', focus: document.activeElement.id, top: document.querySelector('#confirm-h')?.getBoundingClientRect().top }));
    ok('step 2: "With our share, travellers would pay: ₹1,150 a night", that we approve it first, and the focus is on that box, in view', /With our share, travellers would pay: ₹1,150 a night\./.test(step2.text) && /It goes on the site only after we approve it\./.test(step2.text) && step2.focus === 'confirm-h' && step2.top >= 0 && step2.top < 600, JSON.stringify(step2));
    a = await audit(page);
    ok('390 step 2: no sideways scroll, 44 px targets', a.wide <= 0 && !a.small.length, JSON.stringify(a));
    await snap(page, '390-rates-step2', true);
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => document.activeElement.textContent.trim());
    ok('step 2: the first Tab stop after the heading is "Confirm this price"', next === 'Confirm this price', next);
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    const done = await page.evaluate(() => ({ note: document.querySelector('[role=status]')?.textContent || '', row: document.querySelector('.pt-table')?.textContent.replace(/\s+/g, ' ') || '' }));
    ok('confirmed with Enter: the page says it is not live yet, and the list shows it waiting with a Withdraw button', /is sent\. It is not on the site yet/.test(done.note) && /Waiting/.test(done.row) && /₹1,150/.test(done.row) && /Withdraw/.test(done.row), JSON.stringify(done));
    a = await audit(page);
    ok('390 prices with a row: no sideways scroll, 44 px targets', a.wide <= 0 && !a.small.length, JSON.stringify(a));
    await snap(page, '390-rates-list', true);

    /* sold-out dates (the date boxes are filled directly: typing a date depends on the browser's language) */
    await page.goto(BASE + '/partner/dates/', { waitUntil: 'networkidle' });
    const day = (n) => new Date(Date.now() + n * 864e5 + 5.5 * 36e5).toISOString().slice(0, 10);
    await page.fill('#f-date_from', day(12)); await page.fill('#f-date_to', day(10)); await page.fill('#f-units', '2');
    await Promise.all([page.waitForNavigation(), page.press('#f-units', 'Enter')]);
    ok('sold-out dates, the last night before the first: the focus is on the last night', (await page.evaluate(() => document.activeElement.id)) === 'f-date_to');
    expected4xx(errors);
    await page.fill('#f-date_to', day(14));
    await Promise.all([page.waitForNavigation(), page.press('#f-units', 'Enter')]);
    a = await audit(page);
    ok('sold-out dates are saved and listed; no sideways scroll, 44 px targets', /2 rooms/.test(await page.textContent('.pt-table')) && a.wide <= 0 && !a.small.length, JSON.stringify(a));
    await snap(page, '390-dates', true);
    /* the calendar: two taps fill the form, and the last free room makes the night "Full" and rings the bell */
    const far = new Date(Date.now() + 45 * 864e5); const month = far.toISOString().slice(0, 7);
    await page.goto(BASE + '/partner/dates/?month=' + month, { waitUntil: 'networkidle' });
    await page.click(`[data-day="${month}-10"]`); await page.click(`[data-day="${month}-12"]`);
    ok('calendar: two taps fill in the first and the last night', (await page.evaluate(() => document.querySelector('#f-date_from').value + ' ' + document.querySelector('#f-date_to').value + ' ' + document.querySelectorAll('.is-picked').length)) === `${month}-10 ${month}-12 3`);
    await page.fill('#f-units', '3');
    await Promise.all([page.waitForNavigation(), page.press('#f-units', 'Enter')]);
    ok('calendar: the three nights are Full, and the bell has one new line', (await page.locator('.pt-day.is-full').count()) === 3 && (await page.textContent('[data-bell-n]')) === '1', await page.textContent('[data-bell]'));
    a = await audit(page);
    ok('390 calendar: no sideways scroll, 44 px targets', a.wide <= 0 && !a.small.length, JSON.stringify(a));
    await snap(page, '390-calendar', true);
    await page.click('[data-bell]'); await page.waitForSelector('.dash-pop [data-notice]');
    ok('bell: it says which room is fully sold out', /fully sold out/.test(await page.textContent('.dash-pop')));
    await snap(page, '390-bell');
    await page.click('.dash-pop__foot button'); await page.waitForFunction(() => document.querySelector('[data-bell-n]').hidden);
    ok('bell: "Mark all as read" empties it', !(await page.isVisible('[data-bell-n]')));

    admin('live', EMAIL);
    await page.goto(BASE + '/partner/', { waitUntil: 'networkidle' });
    const home = await page.textContent('main');
    ok('home, once we have made it live: "Live on the site", what travellers pay now, a link to the public page', /Live on the site/.test(home) && /₹1,150 a night/.test(home) && !!(await page.$('main a[href^="/stays/ur-s-"]')), home.replace(/\s+/g, ' ').slice(0, 300));
    a = await audit(page);
    ok('390 home: no sideways scroll, 44 px targets, one h1', a.wide <= 0 && !a.small.length && a.h1 === 1, JSON.stringify(a));
    await snap(page, '390-home', true);
    await page.goto(BASE + '/partner/profile/', { waitUntil: 'networkidle' });
    a = await audit(page);
    ok('390 profile: no sideways scroll, 44 px targets, every field labelled', a.wide <= 0 && !a.small.length && !a.unlabelled.length, JSON.stringify(a));
    await snap(page, '390-profile', true);
    ok('the whole phone journey: no console errors beyond the refused forms', errors.length === 0, errors.join(' | '));
    state = await ctx.storageState();
    await ctx.close();
  }

  /* ---------------------------------------------------------------- 2. the same pages at 1440 */
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 }, storageState: state });
    for (const [name, url] of [['partners', '/partners/'], ['home', '/partner/'], ['rooms', '/partner/rooms/'], ['rates', '/partner/rates/'], ['dates', '/partner/dates/'], ['profile', '/partner/profile/'], ['notices', '/partner/notices/']]) {
      await page.goto(BASE + url, { waitUntil: 'networkidle' });
      const a = await audit(page);
      const table = await page.evaluate(() => { const t = document.querySelector('.pt-table td'); return t ? getComputedStyle(t).display : 'none-there'; });
      ok(`1440 ${url}: no sideways scroll, 44 px targets, labels, one h1` + (table === 'none-there' ? '' : ', the table is a table'), a.wide <= 0 && !a.small.length && !a.unlabelled.length && a.h1 === 1 && ['none-there', 'table-cell'].includes(table), JSON.stringify(a) + ' ' + table);
      await snap(page, '1440-' + name, true);
    }
    ok('1440: the menu is down the side, no tabs along the bottom', await page.isVisible('.dash-side nav a[href="/partner/profile/"]') && !(await page.isVisible('.dash-tabs')));
    await page.goto(BASE + '/partner/rates/', { waitUntil: 'networkidle' });
    await page.fill('#f-regular', '2000'); await page.fill('#f-net', '1500'); await page.fill('#f-weekend_regular', '2400'); await page.fill('#f-weekend_net', '2000');
    await Promise.all([page.waitForNavigation(), page.press('#f-net', 'Enter')]);
    const a = await audit(page);
    ok('1440 step 2 with weekend prices: both traveller prices, no sideways scroll', /₹1,700 a night, and ₹2,250 on Friday and Saturday nights/.test((await page.textContent('.pt-confirm')).replace(/\s+/g, ' ')) && a.wide <= 0, JSON.stringify(a));
    await snap(page, '1440-rates-step2', true);
    await Promise.all([page.waitForNavigation(), page.click('button[value=back]')]);
    ok('Back: step 1 again with all four prices still there', await page.evaluate(() => ['regular', 'net', 'weekend_regular', 'weekend_net'].map((n) => document.querySelector('#f-' + n).value).join(',') === '2000,1500,2400,2000'));
    ok('1440: no console errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  /* ---------------------------------------------------------------- 3. focus ring and contrast, measured */
  {
    const { ctx, page } = await open(browser, { storageState: state });
    await page.goto(BASE + '/partner/rates/', { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; });
    ok('keyboard focus is visible (a 3 px outline)', ring === 'solid 3px', ring);
    const low = await page.evaluate(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= c.startsWith('color(') ? 1 : 255; /* color-mix() answers 0 to 1 */ return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bg = (el) => { for (; el; el = el.parentElement) { const c = getComputedStyle(el).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
      return [...document.querySelectorAll('main *')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getBoundingClientRect().width > 0 && !el.closest('.ur-vh'))
        .map((el) => { const a = lum(getComputedStyle(el).color), b = lum(bg(el)); return [(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), el.className || el.tagName, el.textContent.trim().slice(0, 20)]; })
        .filter((x) => x[0] < 4.5).map((x) => x[0].toFixed(2) + ' ' + x[1] + ' "' + x[2] + '"');
    });
    ok('prices page: every piece of text has a contrast of 4.5 or more', low.length === 0, low.join(' | '));
    await ctx.close();
  }

  /* ---------------------------------------------------------------- 4. with JavaScript off */
  {
    const { ctx, page } = await open(browser, { storageState: state, javaScriptEnabled: false });
    await page.goto(BASE + '/partner/rates/');
    await page.click('.dash-more summary');
    ok('no JavaScript: the phone menu still opens', await page.isVisible('.dash-sheet a[href="/partner/profile/"]'));
    await page.click('.dash-more summary');
    await page.fill('#f-regular', '900'); await page.fill('#f-net', '800');
    await Promise.all([page.waitForNavigation(), page.click('main form.ur-form button[type=submit]')]);
    ok('no JavaScript: step 2 shows the traveller\'s price', /With our share, travellers would pay: ₹900 a night\./.test((await page.textContent('.pt-confirm')).replace(/\s+/g, ' ')));
    await Promise.all([page.waitForNavigation(), page.click('button[value=confirm]')]);
    ok('no JavaScript: Confirm saves it', (await page.locator('.pt-table button:has-text("Withdraw")').count()) === 1);
    await snap(page, '390-nojs-rates', true);
    await Promise.all([page.waitForNavigation(), page.locator('.pt-table button:has-text("Withdraw")').first().click()]);
    ok('no JavaScript: Withdraw removes it', (await page.locator('.pt-table button:has-text("Withdraw")').count()) === 0);
    await page.click('.dash-bell');
    ok('no JavaScript: the bell opens the notifications page', page.url() === BASE + '/partner/notices/');
    await page.click('.dash-more summary');
    await Promise.all([page.waitForNavigation(), page.click('.dash-sheet .dash-logout button')]);
    ok('no JavaScript: Log out ends at the log-in page', page.url() === BASE + '/partner/login/');
    await page.goto(BASE + '/partner/');
    ok('... and the dashboard is closed again', page.url() === BASE + '/partner/login/');
    await snap(page, '390-login');
    await ctx.close();
  }

  const log = fs.existsSync(root + '/php-error.log') ? fs.readFileSync(root + '/php-error.log', 'utf8') : '';
  ok('the PHP error log is empty', log.trim() === '', log.slice(0, 400));
} catch (e) {
  ok('the check ran to the end', false, String(e && e.stack || e).slice(0, 600));
} finally {
  await browser.close();
  server.kill();
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(out.join('\n'));
const failed = out.filter((l) => l.startsWith('FAIL')).length;
console.log(`\n${out.length - failed} passed, ${failed} failed. Screenshots: ${SHOTS}`);
process.exit(failed ? 1 : 0);
