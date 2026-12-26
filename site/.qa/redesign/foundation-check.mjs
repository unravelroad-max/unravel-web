// Checks for the redesign's shared files (docs/REDESIGN.md, step 0). Needs the built site running.
// Run from site/: QA_BASE=http://localhost:3221 node .qa/redesign/foundation-check.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3221';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const FINAL = path.join(OUT, '..', 'final');
const VIEWS = [
  { tag: '390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const failures = [];
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
};

const open = async (options, url = '/?loader=off') => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => note(false, `page error: ${e.message}`));
  await page.goto(BASE + url);
  return page;
};
const closePopup = async (page) => {
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};
// Smooth scrolling is on, so wait until the page has stopped moving.
const settle = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still > 8) done();
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );

// F2: Shift+Tab from the bottom of the page to the top. Every focused element's top edge must be below the stuck bar.
// `stuck` pins the header so only that many pixels stay on screen: the height the redesigned top bar keeps on a phone.
async function shiftTabUp(tag, options, stuck) {
  const page = await open(options);
  await closePopup(page);
  // QA_NO_FIX=1 switches the fix off, to show that this check can fail.
  if (process.env.QA_NO_FIX) await page.addStyleTag({ content: 'html{scroll-padding-top:0!important}*{scroll-margin-top:0!important}' });
  if (stuck) {
    await page.evaluate((px) => {
      const header = document.querySelector('header');
      header.style.top = `${px - header.offsetHeight}px`;
    }, stuck);
  }
  await page.evaluate(() => {
    const all = [...document.querySelectorAll('footer a, footer button')];
    all[all.length - 1].focus();
  });
  let stops = 0;
  let worst = Infinity;
  const under = [];
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Shift+Tab');
    await settle(page);
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (el.closest('header')) return 'header';
      if (getComputedStyle(el).position === 'fixed') return 'fixed';
      const bar = document.querySelector('header').getBoundingClientRect().bottom;
      return { top: el.getBoundingClientRect().top, bar, what: `${el.tagName.toLowerCase()} "${(el.textContent || el.id).trim().slice(0, 30)}"` };
    });
    if (stop === null || stop === 'header') break;
    if (stop === 'fixed') continue;
    stops++;
    worst = Math.min(worst, stop.top - stop.bar);
    if (stop.top < stop.bar) under.push(`${stop.what} top ${Math.round(stop.top)} < bar ${Math.round(stop.bar)}`);
  }
  const label = `F2 at ${tag}${stuck ? `, bar pinned to ${stuck}px` : ', top bar as built'}: ${stops} stops, smallest gap below the bar ${Math.round(worst)}px`;
  note(under.length === 0 && stops > 5, under.length ? `${label}; under the bar: ${under.slice(0, 4).join('; ')}` : label);
  await page.context().close();
}

// The loader must not change. Compares a fresh frame with the one kept from before the redesign.
async function loaderUnchanged(options, t) {
  const page = await open(options, `/?loaderT=${t}`);
  await page.waitForTimeout(700);
  const now = await page.screenshot({ path: path.join(OUT, `foundation-loader-${t}.png`) });
  const before = readFileSync(path.join(FINAL, `390-loader-${t}.png`));
  const diff = await page.evaluate(
    async ([a, b]) => {
      const load = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height);
      };
      const [x, y] = [await load(a), await load(b)];
      if (x.width !== y.width || x.height !== y.height) return { size: `${x.width}x${x.height} against ${y.width}x${y.height}` };
      let changed = 0;
      for (let i = 0; i < x.data.length; i += 4) {
        if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 24) changed++;
      }
      return { changed, total: x.data.length / 4 };
    },
    [now.toString('base64'), before.toString('base64')],
  );
  note(diff.changed === 0, `loader at t=${t}: ${diff.size ? `sizes differ, ${diff.size}` : `${diff.changed} of ${diff.total} pixels differ from .qa/final/390-loader-${t}.png`}`);
  await page.context().close();
}

for (const { tag, ...options } of VIEWS) {
  // Screenshots: the page with the pop-up closed and a quiet button focused, then the pop-up itself.
  const page = await open(options);
  await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `foundation-${tag}-dialog.png`) });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.locator('main').getByRole('button', { name: 'Call me back' }).first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await settle(page);
  await page.screenshot({ path: path.join(OUT, `foundation-${tag}.png`) });

  const facts = await page.evaluate(() => {
    const css = (el, prop) => getComputedStyle(el).getPropertyValue(prop);
    const quiet = document.activeElement;
    const filled = document.querySelector('main a[href*="wa.me"]');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: [css(document.body, 'background-color'), css(document.body, 'color')],
      clip: [css(document.documentElement, 'overflow-x'), css(document.body, 'overflow-x')],
      quiet: [css(quiet, 'border-top-color'), css(quiet, 'border-top-width'), css(quiet, 'color'), css(quiet, 'outline-color'), css(quiet, 'outline-width'), css(quiet, 'text-transform')],
      filled: [css(filled, 'background-color'), css(filled, 'color'), css(filled, 'border-radius'), css(filled, 'letter-spacing')],
    };
  });
  note(facts.overflow <= 0, `${tag}: no sideways scroll`);
  note(facts.body.join() === 'rgb(192, 217, 243),rgb(32, 59, 110)', `${tag}: body is ground with ground-ink text (${facts.body.join(' / ')})`);
  note(facts.clip.join() === 'clip,clip', `${tag}: overflow-x is clip on html and body`);
  // Chrome floors a 1.5px border to 1px on a 1x screen, and headless Chrome is one whatever deviceScaleFactor says.
  note(/^rgb\(87, 118, 160\),1(\.5)?px,rgb\(32, 59, 110\),rgb\(32, 59, 110\),2px,none$/.test(facts.quiet.join()), `${tag}: quiet button, focused (${facts.quiet.join(' / ')})`);
  note(facts.filled[0] === 'rgb(249, 115, 34)' && facts.filled[1] === 'rgb(9, 25, 56)' && facts.filled[2] === '8px', `${tag}: primary button (${facts.filled.join(' / ')})`);

  if (tag === '1440') {
    // Hover, then the disabled and aria-disabled states, which must undo hover.
    const wa = page.locator('main a[href*="wa.me"]').first();
    const bg = () => wa.evaluate((el) => getComputedStyle(el).backgroundColor);
    await wa.hover();
    await page.waitForTimeout(250);
    note((await bg()) === 'rgb(234, 99, 12)', `primary under a pointer is accent-hover (${await bg()})`);
    await wa.evaluate((el) => el.setAttribute('aria-disabled', 'true'));
    await page.waitForTimeout(250);
    const off = await wa.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).opacity, getComputedStyle(el).cursor].join(' / '));
    note(off === 'rgb(249, 115, 34) / 0.55 / not-allowed', `aria-disabled primary under a pointer (${off})`);
    const call = page.locator('main').getByRole('button', { name: 'Call me back' }).first();
    await call.hover();
    await page.waitForTimeout(250);
    const hovered = await call.evaluate((el) => getComputedStyle(el).backgroundColor);
    note(hovered === 'rgb(231, 241, 252)', `quiet under a pointer is the hover fill (${hovered})`);
    await call.evaluate((el) => (el.disabled = true));
    await page.waitForTimeout(250);
    const dis = await call.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).opacity, getComputedStyle(el).cursor].join(' / '));
    note(dis === 'rgba(0, 0, 0, 0) / 0.55 / not-allowed', `disabled quiet under a pointer (${dis})`);
  }
  await page.context().close();

  await shiftTabUp(tag, options, 0);
  if (tag === '390') await shiftTabUp(tag, options, 64);
}

for (const t of [1.6, 3.75]) await loaderUnchanged(VIEWS[0], t);

await browser.close();
console.log(failures.length ? `\n${failures.length} failed.` : '\nAll passed.');
process.exit(failures.length ? 1 : 0);
