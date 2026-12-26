// Shared by the check scripts. One browser at a time: every script closes its browser when it ends.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
export const { chromium } = require('playwright-core');
export const BASE = process.env.BASE || 'http://127.0.0.1:8010';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const shot = (name) => path.join(HERE, 'shots', name + '.png');
export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
/** A page that records console errors and failed requests into `errors`. */
export async function open(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400 && !page._allow404) errors.push(r.status() + ' ' + r.url()); });
  return { ctx, page, errors };
}
/** Fill both steps of the quote sheet with valid answers (does not send). */
export async function fillQuote(page) {
  await page.selectOption('#quote-form-month', { index: 1 });
  await page.check('#quote-form [name=hub][value=delhi]', { force: true });
  await page.click('#quote-form [data-form-next]');
  await page.check('#quote-form [name=budget_band][value="25_40"]', { force: true });
  await page.fill('#quote-form-name', 'Asha Verma');
  await page.fill('#quote-form-wa', '9812345678');
  await page.check('#quote-form [name=consent]');
}
