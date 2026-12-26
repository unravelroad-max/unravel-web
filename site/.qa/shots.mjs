// Screenshots of the built site for a visual check. Needs `npm run start -- -p 3211` running.
// Run from site/: node .qa/shots.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3211';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const VIEWS = [
  { tag: '390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const problems = [];

for (const { tag, ...options } of VIEWS) {
  // A fresh context each time: no saved prefs, so the first visit is really a first visit.
  const fresh = async () => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    // The 503 from /api/callback is the one error this run causes on purpose.
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('503') && problems.push(`${tag} console: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`${tag} pageerror: ${e.message}`));
    return page;
  };
  const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), ...opts });
  const settle = (page, ms = 450) => page.waitForTimeout(ms);
  const overflow = async (page, where) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (extra > 0) problems.push(`${tag} ${where}: page is ${extra}px wider than the screen`);
  };
  const toSection = async (page, id) => {
    await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id);
    await settle(page);
  };
  const setBudget = async (page, value) => {
    await page.evaluate((v) => {
      const el = document.getElementById('hero-budget');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    await settle(page);
  };

  // 1. The loader, frozen mid-tunnel and just after the exit.
  for (const [name, t] of [['01-loader-tunnel', 1.6], ['02-loader-exit', 3.25], ['02b-loader-valley', 3.75]]) {
    const page = await fresh();
    await page.goto(`${BASE}/?loaderT=${t}`);
    await settle(page, 700);
    await shot(page, name);
    await page.context().close();
  }

  // 2. First visit with the loader off: the onboarding pop-up opens by itself.
  let page = await fresh();
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await settle(page);
  await shot(page, '03-onboarding-who');
  await page.getByRole('button', { name: /Solo/ }).click();
  await settle(page);
  await shot(page, '04-onboarding-city');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle(page);
  await shot(page, '05-onboarding-budget');
  await page.keyboard.press('Escape');
  await settle(page);

  // 3. Home, pop-up closed.
  await shot(page, '06-home-top');
  await overflow(page, 'home');

  // 4. Trips grid, everything showing.
  await toSection(page, 'trips');
  await shot(page, '07-trips-all');

  // 5. Solo, lower budget.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.getByRole('radio', { name: 'Solo' }).check({ force: true });
  await setBudget(page, 20000);
  await shot(page, '08-home-solo-20000');
  await toSection(page, 'trips');
  await shot(page, '09-trips-solo-20000');

  // 6. Empty state.
  await setBudget(page, 5000);
  await toSection(page, 'trips');
  await shot(page, '10-trips-empty');
  await overflow(page, 'empty state');

  // 7. Call-back dialog, opened from the top bar.
  await page.getByRole('banner').getByRole('button', { name: 'Call me back' }).click();
  await page.waitForSelector('dialog[open]');
  await settle(page);
  await shot(page, '11-callback');
  const submit = page.locator('dialog[open] button[type="submit"]');
  await submit.click();
  await settle(page);
  await shot(page, '12-callback-invalid');
  // No webhook is set here, so the API answers 503 and the form must say the request was not sent.
  await page.locator('dialog[open] input[name="name"]').fill('Test Person');
  await page.locator('dialog[open] input[name="phone"]').fill('98765 43210');
  await submit.click();
  await page.waitForSelector('dialog[open] [role="alert"]');
  await settle(page);
  await shot(page, '13-callback-not-sent');
  await page.keyboard.press('Escape');
  await page.context().close();

  // 8. The other sections, then the corporate view (no meet-ups, "per head").
  page = await fresh();
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  for (const id of ['how-we-earn', 'meet-ups', 'trust']) {
    await toSection(page, id);
    await shot(page, `15-${id}`);
  }
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await settle(page);
  await shot(page, '16-footer');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.getByRole('radio', { name: 'Corporate' }).check({ force: true });
  await settle(page);
  await shot(page, '17-home-corporate');
  if (await page.locator('#meet-ups').count()) problems.push(`${tag} corporate: the meet-up section is still showing`);
  await toSection(page, 'trips');
  await shot(page, '18-trips-corporate');
  await page.context().close();

  // 9. Full page, All travellers, default budget.
  page = await fresh();
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await settle(page);
  await shot(page, '14-full-page', { fullPage: true });
  await overflow(page, 'full page');
  await page.context().close();
}

await browser.close();
console.log(problems.length ? problems.join('\n') : 'No console errors, no sideways overflow.');
