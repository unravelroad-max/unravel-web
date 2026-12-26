// usage: node shots.mjs  -> writes screens/*.png for both sizes
import { createRequire } from 'module';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');
const DIR = '/home/recruitkr-server/unraveled road/design/directions/direction-1/';
const URL = 'file://' + encodeURI(DIR) + 'index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  for (const [tag, w, h] of [['390x844', 390, 844], ['1440x900', 1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: w < 500, isMobile: w < 500 });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await p.goto(URL); await p.waitForTimeout(500);
    const S = n => p.screenshot({ path: `${DIR}screens/${tag}-${n}.png` });
    await S('1-first-screen');
    await p.screenshot({ path: `${DIR}screens/${tag}-2-full-page.png`, fullPage: true });
    console.log(tag, 'sideways overflow px:', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
    await p.click('#hero-actions [data-quote]'); await p.waitForTimeout(200);
    await S('3-form-step-1');
    await p.selectOption('#q-month', 'March 2027');
    await p.fill('#q-pax', '12');
    await p.click('#f-start .chip:first-of-type');
    await S('3b-form-step-1-over-10');
    await p.click('#to-2'); await p.waitForTimeout(100);
    await p.fill('#q-phone', '98765');
    await p.click('#step-2 button[type=submit]'); await p.waitForTimeout(100);
    await p.evaluate(() => { document.querySelector('#quote').scrollTop = 0; });
    await S('4-form-step-2-errors');
    await p.evaluate(() => { document.querySelector('#quote').scrollTop = 430; });
    await S('4b-form-step-2-errors-lower');
    await p.click('#f-budget .chip:nth-of-type(3)'); await p.click('#f-stay .chip:first-of-type');
    await p.fill('#q-name', 'Meera'); await p.fill('#q-phone', '+91 98765 43210'); await p.check('#q-consent');
    await p.click('#step-2 button[type=submit]'); await p.waitForTimeout(100);
    await S('5-thank-you');
    console.log(tag, 'wa link:', decodeURIComponent(await p.getAttribute('#done-wa', 'href')).replace(/\n/g, ' | '));
    console.log(tag, 'errors:', JSON.stringify(errors));
    await ctx.close();
    // motion on: part-way down, to see the road being drawn, the dock (phone) and the header (desktop)
    const c2 = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 500, isMobile: w < 500 });
    const q = await c2.newPage(); await q.goto(URL); await q.waitForTimeout(400);
    await q.evaluate(y => scrollTo(0, y), w < 500 ? 1150 : 330); await q.waitForTimeout(400);
    await q.screenshot({ path: `${DIR}screens/${tag}-2b-scrolled-motion-on.png` });
    await q.evaluate(y => scrollTo(0, y), w < 500 ? 1900 : 520); await q.waitForTimeout(400);
    await q.screenshot({ path: `${DIR}screens/${tag}-2c-scrolled-further.png` });
    await c2.close();
  }
} finally { await b.close(); }
