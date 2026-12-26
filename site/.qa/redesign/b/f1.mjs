// Task F1: at 390x420 (keyboard open), a valid call-back with no webhook must leave the whole
// "Your request was not sent" box on screen and focused. Also: the page behind the dialog must not scroll.
// Run from site/: QA_BASE=http://localhost:3232 node .qa/redesign/b/f1.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const BASE = process.env.QA_BASE ?? 'http://localhost:3232';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const context = await browser.newContext({ viewport: { width: 390, height: 420 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
await page.goto(`${BASE}/?loader=off`);
await page.waitForSelector('dialog[open]');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('#trips').getByRole('button', { name: /Call me back/ }).first().click();
await page.waitForSelector('dialog[open] input[name="name"]');
// The page behind must not scroll: a wheel turn and a finger drag, both started on the backdrop.
// (window.scrollBy() is not a fair test: script can always scroll an overflow:hidden root.)
// QA_NO_LOCK=1 takes the lock off, to show that this check can fail.
if (process.env.QA_NO_LOCK) await page.evaluate(() => (document.documentElement.style.overflow = ''));
const before = await page.evaluate(() => window.scrollY);
await page.mouse.move(195, 8);
await page.mouse.wheel(0, 600);
const cdp = await context.newCDPSession(page);
await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 8, yDistance: -300, gestureSourceType: 'touch' }).catch((e) => console.log('touch gesture not run:', e.message));
await page.waitForTimeout(300);
const after = await page.evaluate(() => window.scrollY);
const root = await page.evaluate(() => getComputedStyle(document.documentElement).overflowY);
await page.fill('input[name="name"]', 'Asha Rao');
await page.fill('input[name="phone"]', '9876543210');
await page.keyboard.press('Enter');
await page.waitForSelector('dialog [role="alert"]');
for (const wait of [0, 300, 1000]) {
  await page.waitForTimeout(wait);
  console.log(
    `+${wait}ms`,
    await page.evaluate(() => {
      const box = document.querySelector('dialog [role="alert"]');
      const r = box.getBoundingClientRect();
      const a = document.activeElement;
      return {
        active: a === box ? 'the box' : `${a.tagName} ${a.className.slice(0, 40)}`,
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        viewport: innerHeight,
        inside: r.top >= 0 && r.bottom <= innerHeight,
      };
    }),
  );
}
await page.screenshot({ path: fileURLToPath(new URL('./f1-390x420-not-sent.png', import.meta.url)) });
console.log(`page scroll behind the dialog: ${before} -> ${after} (${before === after ? 'locked' : 'MOVED'}); html overflow-y while open: ${root}`);
await page.locator('dialog[open] button', { has: page.locator('svg[aria-label="Close"]') }).click();
await page.waitForTimeout(300);
console.log('html overflow after closing:', JSON.stringify(await page.evaluate(() => document.documentElement.style.overflow)), '(empty means the lock is released)');
await browser.close();
