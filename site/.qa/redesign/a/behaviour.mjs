// Part A behaviour that must not change (docs/REDESIGN.md section 6), plus the new interactive states.
// Run from site/: QA_BASE=http://localhost:3231 node .qa/redesign/a/behaviour.mjs
import { chromium } from 'playwright-core';

const BASE = process.env.QA_BASE ?? 'http://localhost:3231';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
let failed = 0;
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failed++;
};
const fresh = async (viewport, extra = {}) => {
  const page = await (await browser.newContext({ viewport, ...extra })).newPage();
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(300);
  return { page, loads: () => loads };
};
const dialogOpen = (page) => page.evaluate(() => !!document.querySelector('dialog[open]'));
const css = (page, sel, prop, pseudo) => page.evaluate(([s, p, ps]) => getComputedStyle(document.querySelector(s), ps || undefined).getPropertyValue(p), [sel, prop, pseudo]);

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  const w = viewport.width;

  // The pop-up closes three ways, and each records the visit.
  for (const how of ['Escape', 'the X', 'a press outside']) {
    const { page } = await fresh(viewport);
    if (how === 'Escape') await page.keyboard.press('Escape');
    if (how === 'the X') await page.getByRole('button', { name: 'Close' }).click();
    if (how === 'a press outside') await page.mouse.click(w / 2, 20);
    await page.waitForTimeout(300);
    const seen = await page.evaluate(() => localStorage.getItem('ur:prefs'));
    note(!(await dialogOpen(page)) && !!seen, `${w}: the pop-up closes by ${how} and ur:prefs is saved`);
    await page.reload();
    await page.waitForTimeout(600);
    note(!(await dialogOpen(page)), `${w}: after ${how}, a second visit opens no pop-up`);
    await page.context().close();
  }

  const { page, loads } = await fresh(viewport);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Everything section 6 lists for these files is still there.
  const kept = await page.evaluate(() => ({
    ids: ['main', 'hero-title', 'how-we-earn', 'how-we-earn-heading', 'hero-city', 'hero-budget'].filter((id) => !document.getElementById(id)),
    radiogroup: document.querySelector('[role="radiogroup"]')?.getAttribute('aria-label'),
    radios: [...document.querySelectorAll('input[name="traveller-type"]')].map((r) => r.value).join(),
    group: document.querySelector('[role="group"][aria-label="Your city and budget"]') !== null,
    countLink: document.querySelector('[aria-label="Your city and budget"] a')?.getAttribute('href'),
    valuetext: document.getElementById('hero-budget').getAttribute('aria-valuetext'),
    popups: [...document.querySelectorAll('header [aria-haspopup="dialog"], main > section:first-child [aria-haspopup="dialog"]')].length,
    heroWa: (() => { const a = document.querySelector('main > section a[href*="wa.me"]'); return [a.target, a.rel].join(); })(),
    floating: (() => { const a = document.querySelector('body > a[href*="wa.me"]'); return [a.getAttribute('aria-label'), a.target, a.rel].join(); })(),
    h1: document.getElementById('hero-title').textContent,
    h2: document.getElementById('how-we-earn-heading').textContent,
    h2tag: document.getElementById('how-we-earn-heading').tagName,
  }));
  note(
    kept.ids.length === 0 && kept.radiogroup === 'Show trips for' && kept.radios === 'all,solo,couple,corporate' && kept.group && kept.countLink === '#trips' &&
      kept.popups === 3 && kept.heroWa === '_blank,noopener noreferrer' && /^Plan on WhatsApp.*,_blank,noopener noreferrer$/.test(kept.floating) &&
      kept.h1 === 'Door to door trips. You pay us ₹0.' && kept.h2 === 'Partners pay us. You never do.' && kept.h2tag === 'H2',
    `${w}: ids, roles, labels and links kept (${JSON.stringify(kept)})`,
  );

  // The switch and the slider change the page with no reload.
  const count = () => page.evaluate(() => document.getElementById('trips-count')?.textContent);
  const before = await count();
  await page.locator('label', { hasText: 'Solo' }).click();
  await page.waitForTimeout(400);
  const solo = await count();
  note(solo !== before && /for=solo/.test(page.url()) && loads() === 1, `${w}: Solo changes the count ("${before}" to "${solo}"), the URL has for=solo, no reload`);
  note((await css(page, '[role="radiogroup"] > span', 'transform')) !== 'none', `${w}: the pill moved (${await css(page, '[role="radiogroup"] > span', 'transform')})`);
  await page.focus('#hero-budget');
  for (let i = 0; i < 160; i++) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  const low = await page.evaluate(() => [document.getElementById('hero-budget').getAttribute('aria-valuetext'), document.querySelector('[aria-label="Your city and budget"] a').textContent, location.search]);
  note(/^₹5,000 per person$/.test(low[0]) && /^No trips fit\. Cheapest is ₹[\d,]+See them$/.test(low[1]) && /budget=5000/.test(low[2]) && loads() === 1, `${w}: the slider at its lowest (${low.join(' | ')}), no reload`);
  await page.locator('label', { hasText: 'Corporate' }).click();
  await page.waitForTimeout(300);
  note(/per head/.test(await page.evaluate(() => document.querySelector('label[for="hero-budget"]').textContent)) && /Team offsites/.test(await page.evaluate(() => document.querySelector('#hero-title + p').textContent)), `${w}: Corporate reads "per head" and shows the offsite sentence`);

  // The two top-bar buttons open their dialogs.
  await page.getByRole('button', { name: 'Personalise' }).click();
  await page.waitForTimeout(300);
  note(await page.evaluate(() => document.querySelector('dialog[open]')?.getAttribute('aria-label') === 'Personalise your trips'), `${w}: Personalise reopens the pop-up`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  note(await page.evaluate(() => document.activeElement?.textContent.trim() === 'Personalise'), `${w}: closing it returns focus to Personalise`);
  await page.locator('header').getByRole('button', { name: 'Call me back' }).click();
  await page.waitForTimeout(300);
  note(await page.evaluate(() => !!document.querySelector('dialog[open] #callback-title')), `${w}: Call me back in the top bar opens the call-back dialog`);
  await page.keyboard.press('Escape');
  await page.context().close();
}

// States a pointer causes, at 1440.
{
  const { page } = await fresh({ width: 1440, height: 900 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const rest = await css(page, 'header button[aria-haspopup="dialog"]', 'background-color');
  await page.getByRole('button', { name: 'Personalise' }).hover();
  await page.waitForTimeout(250);
  const hover = await css(page, 'header button[aria-haspopup="dialog"]', 'background-color');
  note(rest === 'rgba(0, 0, 0, 0)' && hover === 'rgb(52, 86, 132)', `Personalise: resting ${rest}, under a pointer ${hover} (deep-alt)`);
  const float = page.locator('body > a[href*="wa.me"]');
  await float.hover();
  await page.waitForTimeout(250);
  const fh = await float.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.mouse.down();
  await page.waitForTimeout(250);
  const fp = await float.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.mouse.move(10, 400);
  await page.mouse.up();
  note(fh === 'rgb(234, 99, 12)' && fp === 'rgb(219, 93, 22)', `floating button: under a pointer ${fh} (accent-hover), pressed ${fp} (accent-pressed)`);
  await page.context().close();
}

// Reduced motion: the pill does not slide.
{
  const { page } = await fresh({ width: 390, height: 844 }, { reducedMotion: 'reduce' });
  await page.keyboard.press('Escape');
  const t = await css(page, '[role="radiogroup"] > span', 'transition-property');
  const d = await css(page, '[role="radiogroup"] > span', 'transition-duration');
  note(t === 'none' || parseFloat(d) < 0.001, `reduced motion: pill transition is ${t} ${d}`);
  await page.context().close();
}

await browser.close();
console.log(failed ? `\n${failed} failed.` : '\nAll passed.');
process.exit(failed ? 1 : 0);
