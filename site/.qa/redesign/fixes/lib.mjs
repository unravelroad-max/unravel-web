// Shared helpers for the checks of the fixes round. Run each script from site/: node .qa/redesign/fixes/<script>.mjs
// The site must be up at QA_BASE (default http://localhost:3252). Nothing here prints a name or a phone number.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const BASE = process.env.QA_BASE ?? 'http://localhost:3252';
export const OUT = path.dirname(fileURLToPath(import.meta.url));
export const FINAL = path.join(OUT, '..', '..', 'final');
export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome' });
export const phone = (width = 390, height = 844) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
export const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

/** Lighthouse's "slow 4G" as DevTools applies it (the same numbers as tests/perf/lib.mjs). */
export const SLOW_4G = { offline: false, latency: 562.5, downloadThroughput: (1474.56 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 };
export async function throttle(page, { cpu = 1, net = null } = {}) {
  const cdp = await page.context().newCDPSession(page);
  if (net) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', net);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return cdp;
}

/** A visitor who has answered the pop-up and seen the intro this session. */
export const returning = (prefs = {}) => [
  (p) => {
    localStorage.setItem('ur:prefs', JSON.stringify(p));
    sessionStorage.setItem('ur:intro', '1');
  },
  { travellerType: 'all', cityId: 'delhi', budget: 100000, hasOnboarded: true, ...prefs },
];

const failures = [];
export const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
};
export const finish = async (browser) => {
  await browser.close();
  console.log(failures.length ? `\n${failures.length} failed.` : '\nAll passed.');
  process.exit(failures.length ? 1 : 0);
};

/** Pixels that differ between two PNG buffers, counted in a page (as .qa/redesign/foundation-check.mjs does). */
export const pixelDiff = (page, a, b) =>
  page.evaluate(
    async ([x, y]) => {
      const load = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height);
      };
      const [p, q] = [await load(x), await load(y)];
      if (p.width !== q.width || p.height !== q.height) return { size: `${p.width}x${p.height} against ${q.width}x${q.height}` };
      let changed = 0;
      for (let i = 0; i < p.data.length; i += 4) {
        if (p.data[i] !== q.data[i] || p.data[i + 1] !== q.data[i + 1] || p.data[i + 2] !== q.data[i + 2] || p.data[i + 3] !== q.data[i + 3]) changed++;
      }
      return { changed, total: p.data.length / 4 };
    },
    [a.toString('base64'), b.toString('base64')],
  );
