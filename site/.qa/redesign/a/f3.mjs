// Task F3 (docs/REDESIGN.md section 7): after "Show my trips" on a first visit, focus is on #trips-count
// and the Trips heading is in view below the stuck bar. Run from site/: QA_BASE=http://localhost:3231 node .qa/redesign/a/f3.mjs
import { chromium } from 'playwright-core';

const BASE = process.env.QA_BASE ?? 'http://localhost:3231';
const VIEWS = [
  { tag: '390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
let failed = 0;
for (const { tag, ...options } of VIEWS) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await page.getByRole('button', { name: /Solo/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Show my trips' }).click();
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => {
    const bar = document.querySelector('header').getBoundingClientRect().bottom;
    const h = document.getElementById('trips-heading')?.getBoundingClientRect();
    return {
      active: document.activeElement?.id || document.activeElement?.tagName,
      hasCount: !!document.getElementById('trips-count'),
      bar: Math.round(bar),
      headingTop: h && Math.round(h.top),
      headingBottom: h && Math.round(h.bottom),
      viewport: innerHeight,
      scrollY: Math.round(scrollY),
    };
  });
  const ok = at.active === 'trips-count' && at.headingTop >= at.bar && at.headingBottom <= at.viewport;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} F3 at ${tag}: ${JSON.stringify(at)}`);
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
