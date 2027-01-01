// The founder's panel at 390 and 1440: no sideways scroll, no console errors, nothing to tap under 44 px,
// a visible focus ring; one full-page screenshot of every screen. From web/:
//
//   UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test_ops;user=root;pass=...' node tools/checks/ops/screens.mjs
//
// It starts `php tests/ops.php --serve` (a throwaway folder, a demo in the TEST database, its own server)
// and stops it at the end. SHOTS=/some/folder says where the pictures go (default: tools/checks/shots).
// UR_OPS_DEMO_JPG=/a/photo.jpg gives the demo stay two photos (this PC's PHP has no GD to make one).
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { launch, open, HERE } from '../lib.mjs';

const WEB = path.resolve(HERE, '../..');
const SHOTS = process.env.SHOTS || path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.env.UR_TEST_DB) { console.error('set UR_TEST_DB (a database whose name contains "test")'); process.exit(2); }

const php = spawn('php', ['tests/ops.php', '--serve'], { cwd: WEB, stdio: ['pipe', 'pipe', 'inherit'] });
const ready = await new Promise((resolve, reject) => {
  let out = '';
  php.stdout.on('data', (d) => { out += d; const m = out.match(/READY (.*)\n/); if (m) resolve(Object.fromEntries(m[1].split(' ').map((kv) => kv.split('=')))); });
  php.on('exit', (code) => reject(new Error('tests/ops.php --serve stopped early (' + code + ')')));
});
const BASE = ready.base, PASS = decodeURIComponent(ready.pass);

let failed = 0;
const say = (ok, what, extra = '') => { if (!ok) failed++; console.log((ok ? '  ok    ' : '  FAIL  ') + what + (ok || !extra ? '' : '\n        ' + extra)); };

/** Things a finger has to hit, measured in the page. An inline link inside a sentence is left out: its line is the target. */
const small = () => [...document.querySelectorAll('.dash a, .dash button, .dash input:not([type=hidden]):not([type=checkbox]), .dash select, .dash textarea, .dash summary, .dash label.ur-check')]
  .filter((el) => el.offsetParent !== null && !(el.tagName === 'A' && el.parentElement.tagName === 'P' && el.parentElement.childNodes.length > 1))
  .map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.height < 43.5 || r.width < 43.5)
  .map(({ el, r }) => el.tagName.toLowerCase() + ' "' + (el.textContent || el.name || '').trim().slice(0, 30) + '" ' + Math.round(r.width) + '×' + Math.round(r.height));

const browser = await launch();
try {
  for (const width of [390, 1440]) {
    console.log('\n' + width + ' px');
    const { ctx, page, errors } = await open(browser, { viewport: { width, height: width === 390 ? 844 : 900 } });
    const check = async (name, url, opts = {}) => {
      if (url) await page.goto(BASE + url, { waitUntil: 'networkidle' });
      else await page.waitForLoadState('networkidle'); // the page a form just answered with
      await page.evaluate(async () => { for (const img of document.images) { img.loading = 'eager'; await img.decode().catch(() => {}); } window.scrollTo(0, 0); });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const tiny = await page.evaluate(small);
      await page.screenshot({ path: path.join(SHOTS, 'ops-' + width + '-' + name + '.png'), fullPage: true });
      const blank = await page.evaluate(() => [...document.querySelectorAll('.ops img')].filter((i) => !i.naturalWidth).length);
      say(blank === 0, name + ': every photo loads', blank + ' did not');
      say(over <= 0, name + ': no sideways scroll', 'wider than the screen by ' + over + ' px');
      say(tiny.length === 0, name + ': nothing to tap under 44 px', tiny.join(' | '));
      // A refused form answers 401 or 422 on purpose, and Chrome notes that in its console: that one line is not an error of ours.
      const real = errors.filter((t) => !(opts.refused && /^Failed to load resource: the server responded with a status of (401|422)/.test(t)));
      say(real.length === 0, name + ': no console error, no failed request', real.join(' | '));
      errors.length = 0;
    };
    await check('login', '/ops/login/');
    await page.fill('#ops-user', 'adi');
    await page.fill('#ops-pass', 'not the password');
    page._allow404 = true; // a refused form answers 401 or 422 on purpose
    await page.click('.ops-form button');
    await check('login-wrong', '', { refused: true });
    await page.fill('#ops-user', 'adi');
    await page.fill('#ops-pass', PASS);
    await page.click('.ops-form button');
    await page.waitForURL(BASE + '/ops/');
    page._allow404 = false;
    await check('home', '/ops/');
    await check('owners', '/ops/owners/');
    await check('owner', '/ops/owner/?id=' + ready.owner);
    await check('stays', '/ops/stays/');
    await check('stay', '/ops/stay/?id=' + ready.stay);
    await check('stay-draft', '/ops/stay/?id=' + ready.draft);
    await check('prices', '/ops/prices/');
    await check('add', '/ops/add/');
    await check('rooms', '/ops/rooms/');
    await check('team', '/ops/team/');
    const fit = await page.evaluate(() => [...document.querySelectorAll('.dash-tabs, .dash-side')].map((e) => getComputedStyle(e).display !== 'none'));
    say(fit.join() === (width === 390 ? 'false,true' : 'true,false'), width === 390 ? 'a phone has the tabs along the bottom' : 'a computer has the side menu', fit.join());
    if (width === 390) { // the rest of the menu opens with the keyboard and closes with Escape
      await page.focus('.dash-more summary');
      await page.keyboard.press('Enter');
      const links = await page.evaluate(() => [...document.querySelectorAll('.dash-sheet a, .dash-sheet button')].filter((e) => e.offsetParent).map((e) => e.textContent.trim()).join());
      say(links === 'Stays,Team,Notifications,Add a hotel,Log out', 'the phone menu lists the rest', links);
      await page.screenshot({ path: path.join(SHOTS, 'ops-390-menu.png') });
      await page.keyboard.press('Escape');
      say(!(await page.isVisible('.dash-sheet')), '... and Escape closes it');
    }

    // The bell: the decisions of this run are in it; it opens in place, marks as read, and Escape gives the focus back.
    await page.click('[data-bell]');
    await page.waitForSelector('.dash-pop__foot');
    say(await page.getAttribute('[data-bell]', 'aria-expanded') === 'true' && await page.evaluate(() => { const r = document.querySelector('.dash-pop').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'the bell opens the newest notifications, all of it on the screen');
    await page.screenshot({ path: path.join(SHOTS, 'ops-' + width + '-bell.png') });
    await page.keyboard.press('Escape');
    say(!(await page.isVisible('.dash-pop')) && await page.evaluate(() => document.activeElement.matches('[data-bell]')), '... Escape closes it and the focus is on the bell again');
    await check('notices', '/ops/notices/');

    // Focus: the first control reached by Tab inside the panel shows a ring.
    await page.goto(BASE + '/ops/prices/', { waitUntil: 'networkidle' });
    await page.focus('#main');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return document.activeElement.closest('.ops') ? s.outlineStyle + ' ' + s.outlineWidth : 'outside the panel'; });
    say(/^solid [3-9]px/.test(ring), 'keyboard focus shows a ring (' + ring + ')');

    // A refused change: going live with things missing, and a price under the floor. The page says why and is still whole.
    page._allow404 = true;
    await page.goto(BASE + '/ops/stay/?id=' + ready.draft, { waitUntil: 'networkidle' });
    await page.click('#status button[value=live]');
    await page.waitForSelector('.ops-alert');
    say((await page.textContent('.ops-alert')).includes('This stay cannot go live yet'), 'going live with things missing: the list is shown');
    await check('stay-refused', '', { refused: true });
    await page.goto(BASE + '/ops/prices/', { waitUntil: 'networkidle' });
    const card = page.locator('article.ops-block', { hasText: 'NOT ON THE SITE' }).first();
    await card.locator('summary', { hasText: 'Set your own price' }).click();
    await card.locator('input[name=sell]').fill('1');
    await card.locator('button[value=change]').click();
    await page.waitForSelector('.ops-alert');
    say((await page.textContent('.ops-alert')).includes('less than 8%'), 'a price under the floor: refused in a sentence');
    await check('prices-refused', '', { refused: true });
    page._allow404 = false;

    // The confirm before something that cannot be undone (dash.js): "Cancel" stops the form.
    await page.goto(BASE + '/ops/owner/?id=' + ready.owner, { waitUntil: 'networkidle' });
    if (await page.locator('button[value=approve]').count()) { // the first width approves the demo owner; the second finds them approved
      await page.click('button[value=approve]');
      await page.waitForSelector('.ops-note');
      say((await page.textContent('.ops-note')).includes('Approved'), 'approve: the page says what happened');
    }
    let asked = '';
    page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await page.click('button[value=suspend]');
    await page.waitForTimeout(300);
    say(asked.startsWith('Suspend this owner') && await page.locator('button[value=suspend]').count() === 1, 'suspend asks first, and "Cancel" changes nothing');
    await check('owner-approved', '');
    await ctx.close();
  }
} finally {
  await browser.close();
  php.stdin.end(); // tests/ops.php --serve cleans up and stops when its input closes
  await new Promise((r) => php.on('exit', r));
}
console.log('\n' + (failed ? failed + ' FAILED' : 'all passed') + '. Screenshots: ' + SHOTS);
process.exit(failed ? 1 : 0);
