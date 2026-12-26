// Shared helpers for the accessibility audit. Tester-only: nothing here writes under site/src.
// Run any script from this folder: node 01-axe.mjs   (QA_BASE overrides the server address)
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const BASE = process.env.QA_BASE ?? 'http://localhost:3240';
export const OUT = path.dirname(fileURLToPath(import.meta.url));
export const SHOTS = path.join(OUT, 'shots');
export const DATA = path.join(OUT, 'data');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(DATA, { recursive: true });

export const AXE = readFileSync('/home/recruitkr-server/tools/design-skills/_deps/node_modules/axe-core/axe.min.js', 'utf8');
export const THEMES = ['valley', 'mist', 'dusk'];
export const phone = (width, height = 844) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
export const desktop = (width = 1440, height = 900) => ({ viewport: { width, height }, deviceScaleFactor: 1 });
export const VIEWS = { 390: phone(390, 844), 1440: desktop(1440, 900) };

export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome' });
export const save = (name, data) => writeFileSync(path.join(DATA, name), JSON.stringify(data, null, 2));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A fresh context and page.
 *  theme: 'valley' (default, no attribute), 'mist' or 'dusk' -> data-theme on <html> before first paint and kept there.
 *  onboarded: true writes localStorage ur:prefs {hasOnboarded:true} the way the app does, so the pop-up stays shut.
 */
export async function open(browser, { view = VIEWS[390], theme = 'valley', onboarded = true, url = '/?loader=off', context: extra = {}, wait = 500 } = {}) {
  const context = await browser.newContext({ ...view, ...extra });
  await context.addInitScript(
    ([theme, onboarded]) => {
      if (theme !== 'valley') {
        // At init-script time <html> may not exist yet: wait for it, then keep the attribute on through hydration.
        const set = () => {
          const root = document.documentElement;
          if (root && root.getAttribute('data-theme') !== theme) root.setAttribute('data-theme', theme);
        };
        set();
        new MutationObserver(set).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-theme'] });
      }
      if (onboarded) {
        try {
          if (!localStorage.getItem('ur:prefs')) localStorage.setItem('ur:prefs', JSON.stringify({ hasOnboarded: true }));
        } catch {}
      }
    },
    [theme, onboarded],
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + url, { waitUntil: 'load' });
  await page.waitForTimeout(wait);
  page.errors = errors;
  return page;
}

// ---------- colour maths (WCAG 2.x) ----------
export const lum = ([r, g, b]) => {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export const r2 = (n) => Math.round(n * 100) / 100;

// ---------- pixels: decode a PNG in a helper page, return RGBA + size ----------
let decoder;
export async function pixels(browser, png) {
  if (!decoder) {
    const ctx = await browser.newContext();
    decoder = await ctx.newPage();
    await decoder.goto('about:blank');
  }
  return decoder.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { colorSpace: 'srgb' });
    g.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, data: Array.from(g.getImageData(0, 0, img.width, img.height).data) };
  }, png.toString('base64'));
}
export const px = (img, x, y) => {
  const i = (Math.min(img.h - 1, Math.max(0, Math.round(y))) * img.w + Math.min(img.w - 1, Math.max(0, Math.round(x)))) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
};
/** Colours in an image by pixel count, quantised to 4 levels per channel step so anti-aliasing collapses. */
export function histogram(img, box) {
  const m = new Map();
  const [x0, y0, x1, y1] = box ?? [0, 0, img.w, img.h];
  for (let y = Math.max(0, y0 | 0); y < Math.min(img.h, y1 | 0); y++)
    for (let x = Math.max(0, x0 | 0); x < Math.min(img.w, x1 | 0); x++) {
      const i = (y * img.w + x) * 4;
      const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
      m.set(k, (m.get(k) ?? 0) + 1);
    }
  return [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ rgb: [(k >> 16) & 255, (k >> 8) & 255, k & 255], n }));
}

// ---------- in-page: describe an element briefly ----------
export const DESCRIBE = `(el) => {
  if (!el) return null;
  const t = (el.getAttribute('aria-label') || el.innerText || el.value || '').trim().replace(/\\s+/g, ' ').slice(0, 50);
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.type && el.tagName === 'INPUT' ? '[' + el.type + (el.value && el.type === 'radio' ? '=' + el.value : '') + ']' : '') + (t ? ' "' + t + '"' : '');
}`;
