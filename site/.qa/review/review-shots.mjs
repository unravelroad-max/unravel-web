// Reviewer's own screenshots. Needs the built site on port 3212.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const BASE = 'http://localhost:3212';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const out = {};
const ctx = async (w, h, mobile = true) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  return c.newPage();
};
const closeDialog = async (p) => { await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); };

// A. Loader on a phone held sideways, and the hand-off frame.
for (const t of [1.6, 3.25, 3.75]) {
  const p = await ctx(844, 390);
  await p.goto(`${BASE}/?loaderT=${t}`); await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(OUT, `land-loader-${t}.png`) });
  await p.context().close();
}
for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
  for (const t of [0.2, 2.9, 5.0]) {
    const p = await ctx(w, h, w < 500);
    await p.goto(`${BASE}/?loaderT=${t}`); await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(OUT, `${tag}-loader-${t}.png`) });
    await p.context().close();
  }
}
// Live loader hand-off: capture during the slide-away.
{
  const p = await ctx(390, 844);
  await p.goto(`${BASE}/`);
  await p.waitForTimeout(5900);
  await p.screenshot({ path: path.join(OUT, `390-loader-handoff-a.png`) });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, `390-loader-handoff-b.png`) });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: path.join(OUT, `390-after-loader.png`) });
  await p.context().close();
}

// B. Trip card, whole, at both widths; with measurements.
for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
  const p = await ctx(w, h, w < 500);
  await p.goto(`${BASE}/?loader=off`); await closeDialog(p);
  const card = p.locator('#trips article').first();
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: path.join(OUT, `${tag}-tripcard.png`) });
  out[`${tag}-card`] = await p.evaluate(() => {
    const a = document.querySelector('#trips article');
    const fs = (el) => { const s = getComputedStyle(el); return `${s.fontSize}/${s.fontWeight} ${s.color}`; };
    const band = a.querySelector('.border-kinetic');
    const ps = band.querySelectorAll('p');
    return {
      card: a.getBoundingClientRect().height,
      total: fs(a.querySelector('.price')),
      perPerson: fs(a.querySelector('.price').nextElementSibling),
      rowLabel: fs(a.querySelector('dt')), rowAmount: fs(a.querySelector('dd')),
      youPayLabel: fs(ps[0].children[0]), zero: fs(ps[0].children[1]),
      weEarn: fs(ps[1]), weEarnAmt: fs(ps[1].querySelector('span')),
      blurb: fs(a.querySelector('h3').nextElementSibling),
    };
  });
  // Page-level measurements
  out[`${tag}-page`] = await p.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top + scrollY), Math.round(b.width), Math.round(b.height)]; };
    const res = {};
    res.header = r(document.querySelector('header'));
    res.radioLabels = [...document.querySelectorAll('header label')].map((l) => r(l).slice(2).join('x') + ' text ' + Math.round(l.querySelector('span').getBoundingClientRect().width));
    res.personalise = r(document.querySelector('header button'));
    res.fab = r(document.querySelector('a[aria-label^="Plan on WhatsApp"]'));
    res.tag = r(document.querySelector('a[aria-label^="Plan on WhatsApp"] span'));
    res.h1 = r(document.querySelector('h1'));
    res.milestones = [...document.querySelectorAll('h2')].map((h) => h.textContent + ' ' + r(h).join(','));
    res.sections = [...document.querySelectorAll('section')].map((s) => (s.id || 'hero') + ' ' + r(s).join(','));
    res.docH = document.documentElement.scrollHeight;
    res.smallText = [...new Set([...document.querySelectorAll('main *')].filter((e) => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => getComputedStyle(e).fontSize + ' | ' + e.textContent.trim().slice(0, 40)))].slice(0, 30);
    return res;
  });
  await p.context().close();
}

// C. Phone: slider part-way, the pill at 320px, pill focus ring, hero without the floating tag.
{
  const p = await ctx(390, 844);
  await p.goto(`${BASE}/?loader=off&for=couple&budget=32000`); 
  await p.waitForTimeout(800);
  if (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
  await p.screenshot({ path: path.join(OUT, `390-hero-couple-32000.png`) });
  await p.evaluate(() => document.getElementById('trips').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `390-trips-couple-32000.png`) });
  // second viewport of the first card: the promise band and buttons
  await p.evaluate(() => { const b = document.querySelector('#trips article .border-kinetic'); window.scrollTo({ top: b.getBoundingClientRect().top + scrollY - 420, behavior: 'instant' }); }); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `390-card-promise-band.png`) });
  await p.context().close();
}
{
  const p = await ctx(320, 640);
  await p.goto(`${BASE}/?loader=off`); await closeDialog(p);
  await p.getByRole('radio', { name: 'Corporate' }).check({ force: true }); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `320-home-corporate.png`) });
  await p.evaluate(() => document.getElementById('trips').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `320-trips-corporate.png`) });
  await p.context().close();
}
// D. Keyboard focus at 1440: pill, primary button, select, slider.
{
  const p = await ctx(1440, 900, false);
  await p.goto(`${BASE}/?loader=off`); await closeDialog(p);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByRole('radio', { name: 'Solo' }).focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(OUT, `1440-focus-pill.png`), clip: { x: 0, y: 0, width: 1440, height: 480 } });
  await p.locator('#hero-budget').focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(OUT, `1440-focus-slider.png`), clip: { x: 0, y: 0, width: 1440, height: 480 } });
  await p.evaluate(() => document.getElementById('meet-ups')?.scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `1440-meetups.png`) });
  await p.context().close();
}
// E. Dialogs on a phone held sideways (short viewport).
{
  const p = await ctx(844, 390);
  await p.goto(`${BASE}/?loader=off`); await p.waitForSelector('dialog[open]'); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, `land-onboarding.png`) });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, `land-home.png`) });
  await p.context().close();
}
await browser.close();
console.log(JSON.stringify(out, null, 1));
