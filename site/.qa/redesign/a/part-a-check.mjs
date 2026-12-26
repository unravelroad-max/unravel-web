// Part A of the redesign (docs/REDESIGN.md section 12): screenshots and measurements for the top bar, the hero,
// how we earn, the floating button and the onboarding pop-up.
// Run from site/: QA_BASE=http://localhost:3231 node .qa/redesign/a/part-a-check.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3231';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const phone = (width, height) => ({ tag: String(width), viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const VIEWS = [
  phone(360, 740),
  phone(390, 844),
  phone(412, 915),
  { tag: '1280', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  { tag: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const failures = [];
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
};
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });
const open = async (options, url = '/?loader=off') => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => note(false, `page error: ${e.message}`));
  await page.goto(BASE + url);
  await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(400);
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
// Every control inside `scope` is at least 44px in both directions. A hidden radio is measured by its label.
const targets = async (page, scope, where) => {
  const small = await page.evaluate((sel) => {
    const out = [];
    for (const root of document.querySelectorAll(sel)) {
      for (const el of root.querySelectorAll('a, button, input, select, textarea')) {
        const box = (el.type === 'radio' ? el.closest('label') : el).getBoundingClientRect();
        if (box.width === 0 && box.height === 0) continue;
        if (box.width < 44 || box.height < 44) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.id || el.value).trim().slice(0, 24)}" ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return out;
  }, scope);
  note(small.length === 0, `${where}: every control is at least 44x44${small.length ? ` (too small: ${small.join('; ')})` : ''}`);
};

for (const { tag, ...options } of VIEWS) {
  const full = tag === '390' || tag === '1440';

  // The pop-up, step by step, on a first visit.
  let page = await open(options);
  await targets(page, 'dialog[open]', `${tag} pop-up step 1`);
  if (full) await shot(page, `popup-${tag}-1-who`);
  await page.getByRole('button', { name: /Solo/ }).click();
  await page.waitForTimeout(250);
  await targets(page, 'dialog[open]', `${tag} pop-up step 2`);
  if (full) await shot(page, `popup-${tag}-2-city`);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.waitForTimeout(250);
  await targets(page, 'dialog[open]', `${tag} pop-up step 3`);
  if (full) await shot(page, `popup-${tag}-3-budget`);
  if (full) {
    // Back to step one: the choice just made shows as selected.
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.waitForTimeout(250);
    await shot(page, `popup-${tag}-1-who-selected`);
  }
  const box = await page.evaluate(() => {
    const b = document.querySelector('dialog[open]').getBoundingClientRect();
    return `${Math.round(b.width)}px wide`;
  });
  console.log(`     ${tag} pop-up is ${box}`);
  await closePopup(page);

  // The top of the page.
  await shot(page, `top-${tag}`);
  await overflow(page, `${tag} page`);
  await targets(page, 'header, main > section:first-child, #how-we-earn, a[aria-label^="Plan on WhatsApp"]', `${tag} top bar, hero, how we earn`);
  const floating = await page.evaluate(() => {
    const b = document.querySelector('body > a[aria-label^="Plan on WhatsApp"]').getBoundingClientRect();
    return `${Math.round(b.width)}x${Math.round(b.height)}`;
  });
  note(floating === '56x56', `${tag} floating button is ${floating}`);

  // The fold: headline, sentence and the primary button without scrolling.
  const fold = await page.evaluate(() => {
    const hero = document.querySelector('main > section');
    const bottom = (el) => Math.round(el.getBoundingClientRect().bottom);
    return {
      h1: bottom(hero.querySelector('h1')),
      sentence: bottom(hero.querySelector('h1 + p')),
      count: bottom(hero.querySelector('a[href="#trips"]')),
      primary: bottom(hero.querySelector('a[href*="wa.me"]')),
      heroEnds: bottom(hero),
      viewport: innerHeight,
      header: bottom(document.querySelector('header')),
    };
  });
  // Required at 390x844 and 1280x800; the other sizes are printed for the record.
  const inView = fold.h1 <= fold.viewport && fold.sentence <= fold.viewport && fold.primary <= fold.viewport;
  if (tag === '390' || tag === '1280') note(inView, `${tag} fold: ${JSON.stringify(fold)}`);
  else console.log(`     ${tag} fold (not required): ${JSON.stringify(fold)}`);

  // What stays stuck after scrolling.
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
  await page.waitForTimeout(200);
  const stuck = await page.evaluate(() => {
    const bar = document.querySelector('header').getBoundingClientRect();
    const sw = document.querySelector('[role="radiogroup"]').getBoundingClientRect();
    return { bottom: Math.round(bar.bottom), switchTop: Math.round(sw.top), switchBottom: Math.round(sw.bottom), barH: getComputedStyle(document.documentElement).getPropertyValue('--bar-h').trim() };
  });
  const want = options.viewport.width < 1024 ? 64 : 68;
  note(stuck.bottom === want && stuck.switchTop >= 0, `${tag} stuck bar: ${stuck.bottom}px on screen (want ${want}), switch from ${stuck.switchTop} to ${stuck.switchBottom}, --bar-h ${stuck.barH}`);
  if (tag === '390') await shot(page, 'stuck-390');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

  // How we earn.
  if (full) {
    await page.locator('#how-we-earn').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await shot(page, `earn-${tag}`, { clip: await page.locator('#how-we-earn').boundingBox() });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
  }

  // Keyboard focus: the slider, a button, the switch.
  if (full) {
    await page.focus('#hero-city');
    await page.keyboard.press('Tab');
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(250);
    note((await page.evaluate(() => document.activeElement.id)) === 'hero-budget', `${tag} Tab from the city moves to the slider`);
    await shot(page, `focus-${tag}-slider`, { clip: await page.locator('[aria-label="Your city and budget"]').boundingBox() });
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    const hero = await page.locator('main > section').first().boundingBox();
    await shot(page, `focus-${tag}-primary`, { clip: hero });
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    await shot(page, `focus-${tag}-quiet`, { clip: hero });
    await page.focus('[aria-haspopup="dialog"]');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(350);
    await shot(page, `focus-${tag}-switch`, { clip: await page.locator('header').boundingBox() });
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(250);
    await shot(page, `focus-${tag}-personalise`, { clip: await page.locator('header').boundingBox() });
  }
  // The floating button under keyboard focus: over the page, then over the deep footer.
  if (full) {
    const corner = { x: options.viewport.width - 96, y: options.viewport.height - 96, width: 96, height: 96 };
    await page.evaluate(() => [...document.querySelectorAll('footer a, footer button')].at(-1).focus());
    await page.keyboard.press('Tab');
    const label = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
    note(/^Plan on WhatsApp/.test(label ?? ''), `${tag} floating button takes focus after the footer ("${label}")`);
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(250);
    await shot(page, `focus-${tag}-floating`, { clip: corner });
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(250);
    await shot(page, `focus-${tag}-floating-over-footer`, { clip: corner });
  }
  await page.context().close();

  // Solo at ₹20,000, and at ₹5,000 where nothing fits.
  if (full) {
    for (const budget of [20000, 5000]) {
      page = await open(options, `/?loader=off&for=solo&budget=${budget}`);
      await closePopup(page);
      await shot(page, `solo-${budget}-${tag}`, { fullPage: true });
      await shot(page, `solo-${budget}-${tag}-top`);
      await overflow(page, `${tag} solo at ${budget}`);
      await page.context().close();
    }
  }

  // The two alternate palettes.
  if (tag === '390') {
    for (const theme of ['mist', 'dusk']) {
      page = await open(options);
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      await page.waitForTimeout(200);
      await shot(page, `theme-${theme}-390-popup`);
      await closePopup(page);
      await shot(page, `theme-${theme}-390-top`);
      await page.locator('#how-we-earn').scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await shot(page, `theme-${theme}-390-earn`);
      await page.context().close();
    }
  }
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failed.` : '\nAll passed.');
process.exit(failures.length ? 1 : 0);
