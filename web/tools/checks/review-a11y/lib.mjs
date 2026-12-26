// Accessibility review helpers. One browser at a time; every script closes its browser.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
export const { chromium } = require('playwright-core');
export const BASE = 'http://127.0.0.1:8032';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'out');
export const AXE = fs.readFileSync('/home/recruitkr-server/unraveled road/site/node_modules/axe-core/axe.min.js', 'utf8');
export const PAGES = ['/?loader=off', '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/how-it-works/', '/about/',
  '/custom-trip/', '/payment-terms/', '/cancellation-policy/', '/privacy/', '/thank-you/', '/no-such-page/'];
export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
export const save = (name, data) => fs.writeFileSync(path.join(OUT, name), typeof data === 'string' ? data : JSON.stringify(data, null, 1));
export async function ctxPage(browser, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, ...opts });
  const page = await ctx.newPage();
  return { ctx, page };
}
/** Scroll the whole page so every reveal has run, then return to the top. */
export async function settle(page) {
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y < h; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(2500);
}
