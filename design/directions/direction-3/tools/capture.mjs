// Screenshots for direction 3. Usage: node tools/capture.mjs   (opens index.html by file:// URL, one browser, closes it)
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(dir, 'index.html')).href;
const out = n => path.join(dir, 'screens', n);

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  { // the small-phone case: an in-app browser leaves about 360x640
    const p0 = await b.newPage({ viewport: { width: 360, height: 640 } }); await p0.goto(url); await p0.waitForTimeout(400);
    await p0.screenshot({ path: out('360x640-first-screen-small-phone.png') }); await p0.close();
  }
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(url); await p.waitForTimeout(500);
    await p.screenshot({ path: out(`${w}-1-first-screen.png`) });
    // read the whole page once so the road is built, then capture it all
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= H; y += 300) { await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(40); }
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
    await p.screenshot({ path: out(`${w}-2-full-page.png`), fullPage: true });
    // mid-page view (road half built is only visible on a fresh load)
    const p2 = await ctx.newPage(); await p2.goto(url); await p2.waitForTimeout(300);
    await p2.evaluate(() => window.scrollTo(0, 620)); await p2.waitForTimeout(500);
    await p2.screenshot({ path: out(`${w}-2b-scrolled.png`) }); await p2.close();
    // form step 1
    await p.click('.hero [data-quote]'); await p.waitForTimeout(400);
    await p.screenshot({ path: out(`${w}-3-form-step1.png`) });
    // step 2 with errors showing
    await p.selectOption('#month', 'March 2027');
    for (let i = 0; i < 10; i++) await p.click('[data-bump="1"]');
    await p.check('input[name="from"][value="Jaipur"]', { force: true });
    await p.screenshot({ path: out(`${w}-3b-form-step1-filled.png`) });
    await p.click('#next'); await p.waitForTimeout(200);
    await p.fill('#phone', '98765');
    await p.click('#send'); await p.waitForTimeout(300);
    await p.screenshot({ path: out(`${w}-4-form-step2-errors.png`) });
    await p.evaluate(() => { document.querySelector('dialog').scrollTop = 99999; }); await p.waitForTimeout(200);
    await p.screenshot({ path: out(`${w}-4b-form-step2-errors-lower.png`) });
    // thank-you
    await p.check('input[name="budget"][value="₹15–25k"]', { force: true });
    await p.check('input[name="stay"][value="Homestay"]', { force: true });
    await p.fill('#name', 'Riya');
    await p.fill('#phone', '+91 98765 43210');
    await p.check('#consent');
    await p.click('#send'); await p.waitForTimeout(300);
    await p.screenshot({ path: out(`${w}-5-thank-you.png`) });
    console.log(w, 'errors:', errs.length ? errs : 'none', '| wa link:', decodeURIComponent(await p.getAttribute('#done-wa', 'href')).replace(/\n/g, ' / '));
    await ctx.close();
  }
} finally { await b.close(); }
