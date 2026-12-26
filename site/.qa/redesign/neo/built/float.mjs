// What is under the floating WhatsApp button while the page scrolls (design review B1, accessibility finding 1).
// Steps through the whole page in 24px steps and counts the positions where the visible button covers a control
// or a rupee amount. Run from site/: QA_BASE=http://localhost:3251 node .qa/redesign/neo/built/float.mjs
import { chromium } from 'playwright-core';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const SIZES = (process.env.SIZES ?? '360x740,390x844,412x915,360x680,390x660,412x660,768x1024,1024x768,1280x800,1440x900').split(',').map((s) => s.split('x').map(Number));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const total = { controls: 0, amounts: 0 };
for (const [w, h] of SIZES) {
  const phone = w < 1000;
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.addInitScript(() => { localStorage.setItem('ur:prefs', JSON.stringify({ travellerType: 'all', cityId: 'delhi', budget: 100000, hasOnboarded: true })); sessionStorage.setItem('ur:intro', '1'); });
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  // first screen: is the slider's thumb (default position, far right) under the button, and who takes a tap there?
  const first = await page.evaluate(() => {
    const s = document.getElementById('hero-budget').getBoundingClientRect();
    const x = s.right - 16, y = s.top + s.height / 2;
    const f = document.querySelector('a[aria-label^="Plan on WhatsApp"]');
    const cs = getComputedStyle(f), b = f.getBoundingClientRect();
    const shown = cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0;
    const hit = document.elementFromPoint(x, y);
    return { thumbOnScreen: y < innerHeight, thumb: [Math.round(x), Math.round(y)], floatShown: shown, floatBox: [Math.round(b.left), Math.round(b.top)], thumbCovered: shown && x > b.left && x < b.right && y > b.top && y < b.bottom, hitAtThumb: hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') : null, tabbable: shown };
  });
  if (phone && first.thumbOnScreen) {
    // a real tap at the thumb: it must reach the slider, not open wa.me
    const pagesBefore = context.pages().length;
    await page.touchscreen.tap(first.thumb[0], first.thumb[1]);
    await page.waitForTimeout(400);
    first.tapOpenedNewPage = context.pages().length > pagesBefore;
    for (const p of context.pages().slice(1)) await p.close();
  }
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  let positions = 0, shownAt = 0, withControl = 0, withAmount = 0;
  const things = {};
  for (let y = 0; y <= height - h + 23; y += 24) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
    await page.waitForTimeout(60);
    const r = await page.evaluate(() => {
      const f = document.querySelector('a[aria-label^="Plan on WhatsApp"]');
      const cs = getComputedStyle(f);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return { shown: false, controls: [], amounts: [] };
      const b = f.getBoundingClientRect();
      const hits = (sel) => [...document.querySelectorAll(sel)].filter((el) => {
        if (el === f || f.contains(el) || el.closest('dialog, #ur-intro') || !el.checkVisibility({ visibilityProperty: true })) return false;
        const box = (el.type === 'radio' ? el.closest('label') : el).getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return false;
        return Math.min(box.right, b.right) - Math.max(box.left, b.left) > 1 && Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top) > 1;
      }).map((el) => (el.textContent || el.id || el.name || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 28));
      return { shown: true, controls: hits('a[href], button, input, select'), amounts: hits('.price, .tag-zero') };
    });
    positions++;
    if (r.shown) shownAt++;
    if (r.controls.length) withControl++;
    if (r.amounts.length) withAmount++;
    for (const t of r.controls) things['control: ' + t] = (things['control: ' + t] ?? 0) + 1;
    for (const t of r.amounts) things['amount: ' + t] = (things['amount: ' + t] ?? 0) + 1;
  }
  total.controls += withControl; total.amounts += withAmount;
  console.log(`${w}x${h}: ${positions} positions, button shown at ${shownAt}; a control under it at ${withControl}, an amount under it at ${withAmount}`);
  console.log(`   first screen: ${JSON.stringify(first)}`);
  const top = Object.entries(things).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (top.length) console.log('   under it: ' + top.map(([k, v]) => `${k} (${v})`).join('; '));
  await context.close();
}
console.log(`total positions with a control under the button: ${total.controls}; with an amount: ${total.amounts}`);
await browser.close();
