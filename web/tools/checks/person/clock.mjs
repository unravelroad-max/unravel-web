// The Jaipur time bar at fixed times: before 9 AM, inside hours, after 9 PM, and on the edges.
// 1. Without JavaScript: a second local server is started with UR_TEST_NOW (read by the preview server only)
//    and the HTML is read with fetch. 2. With JavaScript: the browser clock is fixed with Playwright's page.clock.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/clock.mjs
import { spawn } from 'node:child_process';
import { launch, open, BASE } from '../lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const WEB = '/home/recruitkr-server/unraveled road/web';
const CASES = [ // Jaipur time, UTC instant of the same moment, expected text, expected position, open?
  ['07:40', '2027-02-03T02:10:00Z', '7:40 AM', 31.94, false, 'Outside reply hours. We reply from 9 AM.'],
  ['08:59', '2027-02-03T03:29:00Z', '8:59 AM', 37.43, false, 'Outside reply hours. We reply from 9 AM.'],
  ['09:00', '2027-02-03T03:30:00Z', '9:00 AM', 37.5, true, 'Inside reply hours'],
  ['16:12', '2027-02-03T10:42:00Z', '4:12 PM', 67.5, true, 'Inside reply hours'],
  ['20:59', '2027-02-03T15:29:00Z', '8:59 PM', 87.43, true, 'Inside reply hours'],
  ['21:00', '2027-02-03T15:30:00Z', '9:00 PM', 87.5, false, 'It’s late — expect us by 10 AM.'],
  ['22:30', '2027-02-03T17:00:00Z', '10:30 PM', 93.75, false, 'It’s late — expect us by 10 AM.'],
  ['00:05', '2027-02-03T18:35:00Z', '12:05 AM', 0.35, false, 'Outside reply hours. We reply from 9 AM.'],
];
const read = (html) => ({
  time: (html.match(/data-ps-time>([^<]+)</) || [])[1],
  when: (html.match(/data-ps-when>([^<]+)</) || [])[1],
  state: (html.match(/data-ps-state>([^<]+)</) || [])[1],
  now: parseFloat((html.match(/style="--now:([\d.]+)%"/) || [])[1]),
  open: /class="ps-day is-open"/.test(html),
});

/* 1. server render, no JavaScript */
for (const [t, , text, pos, isOpen, say] of CASES) {
  const php = spawn('php', ['-S', '127.0.0.1:8323', '-t', 'public_html', 'public_html/router.php'], { cwd: WEB, env: { ...process.env, UR_TEST_NOW: t }, stdio: 'ignore' });
  let gone = false;
  const exited = new Promise((r) => php.on('exit', () => { gone = true; r(); }));
  try {
    let html = '';
    for (let i = 0; i < 40 && !html; i++) { await new Promise((r) => setTimeout(r, 100)); try { html = await (await fetch('http://127.0.0.1:8323/about/')).text(); } catch {} }
    if (gone) throw new Error('the test server did not start: is port 8323 in use?');
    const how = read(await (await fetch('http://127.0.0.1:8323/how-it-works/')).text()), about = read(html);
    for (const [name, got] of [['about', about], ['how', how]]) {
      ok(`server ${t} ${name}: "${got.time} in Jaipur ${got.when}", ${got.now}%, ${got.open ? 'open' : 'closed'}`,
        got.time === text && got.when === 'when this page loaded' && Math.abs(got.now - pos) < 0.02 && got.open === isOpen && got.state.replace(/&#039;|&rsquo;/g, '’').includes(say), got.state);
    }
  } finally { php.kill(); await exited; }
}

/* 2. with JavaScript: the browser's clock is fixed; the server printed the real time, the script must correct it */
const browser = await launch();
for (const [t, utc, text, pos, isOpen, say] of CASES) {
  const { ctx, page, errors } = await open(browser, { timezoneId: 'America/New_York' }); // the visitor's own zone must not matter
  await page.clock.setFixedTime(new Date(utc));
  for (const url of ['/about/', '/how-it-works/']) {
    await page.goto(BASE + url, { waitUntil: 'load' });
    const got = await page.evaluate(() => { const d = document.querySelector('[data-ps-day]'); return { say: d.querySelector('.ps-day__say').textContent, now: parseFloat(d.querySelector('.ps-day__bar').style.getPropertyValue('--now')), open: d.classList.contains('is-open') }; });
    ok(`script ${t} ${url}: "${got.say.slice(0, 26)}…", ${got.now}%, ${got.open ? 'open' : 'closed'}`,
      got.say.startsWith(text + ' in Jaipur now.') && got.say.includes(say) && Math.abs(got.now - pos) < 0.02 && got.open === isOpen, got.say);
  }
  ok(`script ${t}: no console errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
