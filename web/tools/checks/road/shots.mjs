// Screenshots of the road pages. Usage: node shots.mjs [tag] [page ...]   (server on BASE, default 8021)
// One browser, closed at the end. Forms are never sent here.
// Pages: home, intro (home in a fresh session: the frames as the tunnel intro leaves), meghalaya, thanks, thanks-empty, notfound.
import { launch } from '../lib.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || 'http://127.0.0.1:8021';
const tag = process.argv[2] || 'r1';
const only = process.argv.slice(3);
const PAGES = { home: '/?loader=off', intro: '/', meghalaya: '/trips/meghalaya/', thanks: '/thank-you/?ref=UR-2701-0042', 'thanks-empty': '/thank-you/', notfound: '/no-such-road/' };
/* what to stop at on the way down: a selector is brought to 80 px under the top of the screen */
const STOPS = {
  home: ['#trips', '.rd-stop--soon', '#how', '.rd-whys', '#founder', '.rd-new', '.rd-end', '#closing'],
  meghalaya: ['.rd-mist', '#route-h', '#waitlist', '#checks-h', '#closing'],
};
const SIZES = (process.env.SIZES || '360x640,390x844,768x1024,1440x900').split(',').map((s) => s.split('x').map(Number));
const shot = (name) => path.join(HERE, 'shots', `${tag}-${name}.png`);
const browser = await launch();
const errors = [];
for (const [name, url] of Object.entries(PAGES)) {
  if (only.length && !only.includes(name)) continue;
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !(name === 'notfound' && /404/.test(m.text()))) errors.push(`${name} ${w}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${name} ${w}: pageerror ${e.message}`));
    await page.goto(BASE + url, { waitUntil: 'load' });
    if (name === 'intro') { // the hand-over: from the moment the cover starts to leave, a frame every 100 ms
      await page.waitForFunction(() => document.documentElement.getAttribute('data-intro') === 'out' || !document.documentElement.hasAttribute('data-intro'), null, { timeout: 15000 }).catch(() => errors.push(`intro ${w}: the cover never left`));
      for (let i = 0; i < 12; i++) { await page.screenshot({ path: shot(`intro-${w}x${h}-${String(i).padStart(2, '0')}`) }); await page.waitForTimeout(100); }
      await ctx.close();
      continue;
    }
    await page.waitForTimeout(2600); // entrances done
    await page.screenshot({ path: shot(`${name}-${w}x${h}-1-first`) });
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (side) errors.push(`${name} ${w}: sideways scroll ${side}px`);
    // scroll down in steps like a person, stopping at each section
    let y = 0, k = 0;
    for (const sel of STOPS[name] || []) {
      const to = await page.evaluate((s) => { const el = document.querySelector(s); return el ? Math.min(document.documentElement.scrollHeight - innerHeight, Math.round(el.getBoundingClientRect().top + scrollY - 80)) : -1; }, sel);
      if (to < 0) { errors.push(`${name} ${w}: nothing matches ${sel}`); continue; }
      while (y < to) { y = Math.min(to, y + 90); await page.mouse.wheel(0, 90); await page.waitForTimeout(16); }
      await page.waitForTimeout(1300);
      await page.screenshot({ path: shot(`${name}-${w}x${h}-2-${String(++k).padStart(2, '0')}${sel.replace(/[^a-z]+/g, '-')}`) });
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(700);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot(`${name}-${w}x${h}-3-full`), fullPage: true });
    await ctx.close();
  }
}
await browser.close();
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors, no sideways scroll');
