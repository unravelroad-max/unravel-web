// The floating WhatsApp button with keyboard focus, over the page (1440) and over the deep footer (390), plus the
// large-text layouts (browser font size 32px at 390). Run from site/: node .qa/redesign/neo/built/float-focus.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const seen = () => { localStorage.setItem('ur:prefs', JSON.stringify({ hasOnboarded: true })); sessionStorage.setItem('ur:intro', '1'); };
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await page.addInitScript(seen);
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
  // Tab from the last footer link lands on the button
  await page.locator('footer a').last().focus();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e), b = e.getBoundingClientRect(); return { label: e.getAttribute('aria-label'), visible: c.visibility, outline: `${c.outlineWidth} ${c.outlineStyle} ${c.outlineColor} offset ${c.outlineOffset}`, shadow: c.boxShadow, box: [b.left, b.top, b.width, b.height] }; });
  console.log(w, JSON.stringify(r));
  // a viewport picture cut down with a second step, so the clip cannot be misread as page coordinates
  const [x, y, bw, bh] = r.box;
  const buf = await page.screenshot({ path: path.join(OUT, `state-floating-focus-${w}.png`), clip: { x: x - 30 , y: y - 30 + (await page.evaluate(() => 0)), width: bw + 46, height: bh + 46 } });
  await page.close();
}
// large text: Chrome's own font-size setting at 32px on a 390 phone
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.enable');
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
  await page.addInitScript(seen);
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const bar = await page.evaluate(() => { const h = document.querySelector('header'); return { position: getComputedStyle(h).position, height: h.getBoundingClientRect().height, cols: getComputedStyle(h.querySelector('[role=radiogroup]')).gridTemplateColumns, root: getComputedStyle(document.documentElement).fontSize }; });
  console.log('390 at 32px', JSON.stringify(bar));
  await page.locator('input[name="traveller-type"][value="corporate"]').check({ force: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'large-text-390-top.png') });
  await page.locator('header button[aria-label="Personalise"], header button:has-text("Personalise")').first().click();
  await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'large-text-390-popup.png') });
  await context.close();
}
await browser.close();
