// Shared helper for the first-time-visitor walkthrough. One browser per script, closed at the end.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');

export const DIR = '/home/recruitkr-server/unraveled road/web/tools/checks/review-visitor';
export const SHOTS = path.join(DIR, 'shots');
export const BASE = 'http://127.0.0.1:8034';

const PHONE_UA = 'Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

// who: 'p1' (phone, slow 4G, 4x CPU) or 'p2' (laptop). fresh=true drops the saved session.
export async function open(who, { fresh = false } = {}) {
  const state = path.join(DIR, `state-${who}.json`);
  if (fresh && fs.existsSync(state)) fs.unlinkSync(state);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const phone = who === 'p1';
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone, hasTouch: phone,
    userAgent: phone ? PHONE_UA : undefined,
    storageState: fs.existsSync(state) ? state : undefined,
  });
  // never follow WhatsApp links
  await context.route(/wa\.me|whatsapp\.com/, r => r.abort());
  const page = await context.newPage();
  if (phone) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const log = [];
  page.on('console', m => { if (m.type() === 'error') log.push('console.error: ' + m.text()); });
  page.on('pageerror', e => log.push('pageerror: ' + e.message));
  page.on('requestfailed', r => log.push('requestfailed: ' + r.url() + ' ' + (r.failure()?.errorText || '')));
  const shot = async (name, opts = {}) => {
    const f = path.join(SHOTS, `${who}-${name}.png`);
    await page.screenshot({ path: f, ...opts });
    console.log('SHOT', f);
    return f;
  };
  const close = async () => {
    await context.storageState({ path: state });
    await browser.close();
    if (log.length) console.log('LOG\n' + [...new Set(log)].join('\n'));
  };
  return { browser, context, page, shot, close };
}

// visible text of what is on screen right now (what a person could read), trimmed
export async function visibleText(page, max = 1500) {
  const t = await page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const s = n.textContent.replace(/\s+/g, ' ').trim();
      if (!s) continue;
      const el = n.parentElement;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.width === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      out.push(s);
    }
    return out.join(' | ');
  });
  return t.slice(0, max);
}
