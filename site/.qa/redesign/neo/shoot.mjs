// Neo-brutalist layer, design phase (docs/REDESIGN.md section 15): inject an override stylesheet into the running
// build and take the comparison screenshots. Nothing under src/ is touched.
// Run from site/:  node .qa/redesign/neo/shoot.mjs <tag> [override.css ...]     (no css = the current design)
// Optional: QA_BASE (default http://localhost:3240), NEO_ONLY=top,card,... to shoot a subset.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3240';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const [tag, ...cssFiles] = process.argv.slice(2);
if (!tag) throw new Error('usage: shoot.mjs <tag> [override.css ...]');
const only = process.env.NEO_ONLY?.split(',');
const want = (name) => !only || only.includes(name);
const css = cssFiles.map((f) => readFileSync(f, 'utf8')).join('\n');

// The 800 weight is not in the build. For the proof it is added under the build's own family name.
const FONT_DIR = process.env.NEO_FONT_DIR;
const font = (file) => readFileSync(path.join(FONT_DIR, file)).toString('base64');
const fontFace = (family) =>
  !FONT_DIR || !css.includes('800')
    ? ''
    : `@font-face{font-family:${family};font-weight:800;font-style:normal;src:url(data:font/woff2;base64,${font('bc800-latin.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}
@font-face{font-family:${family};font-weight:800;font-style:normal;src:url(data:font/woff2;base64,${font('bc800-latin-ext.woff2')}) format('woff2');unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF;}`;

const phone = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const results = [];
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${tag}] ${text}`);
  results.push({ ok, text });
};
const shot = (target, name, opts = {}) => target.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), ...opts });

const open = async (options) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => note(false, `page error: ${e.message}`));
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  if (css) {
    const family = await page.evaluate(() => getComputedStyle(document.querySelector('h1')).fontFamily.split(',')[0].trim());
    await page.addStyleTag({ content: fontFace(family) + css });
    await page.evaluate(() => document.fonts.ready);
  }
  await page.waitForTimeout(500);
  return page;
};
const closePopup = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};
const overflow = async (page, where) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  note(extra <= 0, `${where}: no sideways scroll (${extra}px)`);
};
// box-shadow never adds to scrollWidth, so a hard shadow is checked by geometry: box edge plus offset stays on screen.
const shadows = async (page, where) => {
  const out = await page.evaluate(() => {
    const bad = [];
    let worst = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('#ur-intro')) continue;
      const m = getComputedStyle(el).boxShadow.match(/(-?[\d.]+)px (-?[\d.]+)px 0px 0px$/);
      const box = el.getBoundingClientRect();
      if (!m || box.width === 0) continue;
      const right = box.right + parseFloat(m[1]);
      worst = Math.max(worst, right);
      if (right > document.documentElement.clientWidth) bad.push(`${el.tagName.toLowerCase()} ends at ${Math.round(right)}`);
    }
    return { bad, worst: Math.round(worst), width: document.documentElement.clientWidth };
  });
  note(out.bad.length === 0, `${where}: every hard shadow ends on screen (furthest right edge ${out.worst} of ${out.width})${out.bad.length ? ': ' + out.bad.join('; ') : ''}`);
};
// Every visible control is at least 44px both ways. A hidden radio is measured by its label.
const targets = async (page, where) => {
  const small = await page.evaluate(() => {
    const out = [];
    const scope = document.querySelector('dialog[open]') ?? document;
    for (const el of scope.querySelectorAll('a, button, input, select, textarea')) {
      if (el.closest('#ur-intro') || el.matches('a[href="#main"]')) continue; // the frozen loader, and the skip link (off-screen until focused)
      const box = (el.type === 'radio' ? el.closest('label') : el).getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      if (box.width < 44 || box.height < 44)
        out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.id || el.value).trim().slice(0, 24)}" ${Math.round(box.width)}x${Math.round(box.height)}`);
    }
    return out;
  });
  note(small.length === 0, `${where}: every control is at least 44x44${small.length ? ` (too small: ${small.join('; ')})` : ''}`);
};
// A box round an element, with room for its hard shadow.
const clipOf = async (page, selector, pad = 12) => {
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const b = await el.boundingBox();
  return { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 };
};

// ---- phone, 390 x 844 ----
{
  const page = await open(phone(390, 844));
  if (want('popup')) await shot(page, 'popup-390');
  await overflow(page, '390 pop-up open');
  await targets(page, '390 pop-up');
  await closePopup(page);
  if (want('top')) await shot(page, 'top-390');
  if (want('top')) {
    // The design review's fix B1 hides the floating button on a phone while the hero is in view: the same screen as it will then look.
    const hide = await page.addStyleTag({ content: 'a.fixed{visibility:hidden}' });
    await shot(page, 'top-390-b1');
    await hide.evaluate((el) => el.remove());
  }
  if (want('full')) await shot(page, 'full-390', { fullPage: true });
  await overflow(page, '390 page');
  await shadows(page, '390 page');
  await targets(page, '390 page');
  if (want('card')) {
    // The floating button would sit on the card's corner: hidden for this one picture.
    const hide = await page.addStyleTag({ content: 'a.fixed{visibility:hidden}' });
    await shot(page, 'card-390', { clip: await clipOf(page, '#trips article') });
    await hide.evaluate((el) => el.remove());
  }
  if (want('callback')) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('header button', { hasText: 'Call me back' }).click();
    await page.waitForSelector('dialog[open]');
    await page.waitForTimeout(400);
    await shot(page, 'callback-390');
    await overflow(page, '390 call-back open');
    await targets(page, '390 call-back form');
    await closePopup(page);
  }
  if (want('focus')) {
    // Keyboard focus on the primary button, a quiet button and a field: the ring must read apart from the outline.
    await page.evaluate(() => window.scrollTo(0, 0));
    const primary = page.locator('main a', { hasText: 'Plan on WhatsApp' }).first();
    await primary.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    await shot(page, 'focus-390', { clip: await clipOf(page, 'main section:first-of-type .mt-6:last-child', 16) });
  }
  if (want('focus')) {
    // The same for the three rings that are not the plain global one: a switch option, a time chip, the floating button over the footer.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('input[name="traveller-type"]').nth(1).focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    await shot(page, 'focus-390-switch', { clip: { x: 0, y: 0, width: 390, height: 124 } });
    await page.locator('input[name="traveller-type"]').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.locator('input[name="traveller-type"]').first().check({ force: true });
    await page.locator('header button', { hasText: 'Call me back' }).click();
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    await shot(page, 'focus-390-chip', { clip: await clipOf(page, 'dialog[open] fieldset', 12) });
    await closePopup(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator('a.fixed').focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    await shot(page, 'focus-390-floating-footer', { clip: { x: 250, y: 724, width: 140, height: 120 } });
  }
  await page.context().close();
}

// ---- phone, 360 x 740: measurements only ----
{
  const page = await open(phone(360, 740));
  await overflow(page, '360 pop-up open');
  await closePopup(page);
  await overflow(page, '360 page');
  await shadows(page, '360 page');
  await targets(page, '360 page');
  const h1 = await page.evaluate(() => {
    const line = document.querySelector('#hero-title span:last-child');
    const range = document.createRange();
    range.selectNodeContents(line);
    return { lines: range.getClientRects().length, right: Math.round(range.getBoundingClientRect().right), height: Math.round(line.getBoundingClientRect().height) };
  });
  note(h1.right <= 344, `360: the headline's second line ends at x=${h1.right} (content edge 344), ${h1.height}px tall`);
  const foot = await page.evaluate(() => {
    const [a, b] = document.querySelectorAll('#trips article > .flex.flex-wrap > *');
    return { oneRow: Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) < 2, right: Math.round(b.getBoundingClientRect().right), cardRight: Math.round(a.closest('article').getBoundingClientRect().right) };
  });
  console.log(`note [${tag}] 360: the two card buttons are on ${foot.oneRow ? 'one row' : 'TWO rows'} (second ends at x=${foot.right}, card ends at x=${foot.cardRight})`);
  if (want('top360')) await shot(page, 'top-360');
  if (want('card360')) await shot(page, 'card-360', { clip: await clipOf(page, '#trips article') });
  await page.context().close();
}

// ---- phone, 320 x 640: the narrowest width the design review tested ----
{
  const page = await open(phone(320, 640));
  await closePopup(page);
  await overflow(page, '320 page');
  await shadows(page, '320 page');
  await targets(page, '320 page');
  const h1 = await page.evaluate(() => {
    const line = document.querySelector('#hero-title span:last-child');
    const range = document.createRange();
    range.selectNodeContents(line);
    return { right: Math.round(range.getBoundingClientRect().right), height: Math.round(line.getBoundingClientRect().height), size: parseFloat(getComputedStyle(line).fontSize) };
  });
  note(h1.height < h1.size * 1.6 && h1.right <= 304, `320: the headline's second line is one line (${h1.height}px tall at ${h1.size}px) and ends at x=${h1.right} (content edge 304)`);
  if (want('top320')) await shot(page, 'top-320');
  await page.context().close();
}

// ---- desktop, 1440 x 900 ----
{
  const page = await open(desk);
  await closePopup(page);
  if (want('desk')) await shot(page, 'top-1440');
  await overflow(page, '1440 page');
  await shadows(page, '1440 page');
  if (want('grid')) {
    await page.evaluate(() => window.scrollTo(0, document.querySelector('#trips').getBoundingClientRect().top + window.scrollY - 60));
    await page.waitForTimeout(300);
    await shot(page, 'trips-1440');
  }
  const rows = await page.evaluate(() => [...document.querySelectorAll('#trips article')].slice(0, 3).map((a) => Math.round(a.querySelector('.lane').getBoundingClientRect().top)));
  note(new Set(rows).size === 1, `1440: the perforations of the first row of tickets line up (${rows.join(', ')})`);
  const priceRows = await page.evaluate(() => [...document.querySelectorAll('#trips article .text-price')].filter((p) => Math.abs(p.getBoundingClientRect().bottom - p.nextElementSibling.getBoundingClientRect().bottom) > 20).length);
  note(priceRows === 0, `1440: every total has "per person, door to door" beside it (${priceRows} wrapped)`);
  if (want('deskfull')) await shot(page, 'full-1440', { fullPage: true });
  await page.context().close();
}

await browser.close();
const bad = results.filter((r) => !r.ok);
console.log(bad.length ? `\n[${tag}] ${bad.length} check(s) failed` : `\n[${tag}] all checks passed`);
