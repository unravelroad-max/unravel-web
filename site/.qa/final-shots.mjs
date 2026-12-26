// Screenshots and measurements for the review fixes. Needs `npm run start -- -p 3214` running.
// Run from site/: node .qa/final-shots.mjs   (writes .qa/final/*.png and prints the checks)
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3214';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'final');
const PHONE = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const VIEWS = [
  { tag: '390', viewport: { width: 390, height: 844 }, ...PHONE },
  { tag: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const notes = [];
const say = (line) => notes.push(line);

async function fresh(options, tag) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('503') && say(`${tag} console error: ${m.text()}`));
  page.on('pageerror', (e) => say(`${tag} pageerror: ${e.message}`));
  return page;
}
const settle = (page, ms = 450) => page.waitForTimeout(ms);
const top = (page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
const toSection = async (page, id) => {
  await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id);
  await settle(page);
};
const setBudget = async (page, value) => {
  await page.evaluate((v) => {
    const el = document.getElementById('hero-budget');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await settle(page, 300);
};
const heroCount = (page) => page.locator('a[href="#trips"]').first().innerText();
// Home with the pop-up closed.
async function home(options, tag, query = '') {
  const page = await fresh(options, tag);
  await page.goto(`${BASE}/?loader=off${query}`);
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await settle(page);
  return page;
}

for (const { tag, ...options } of VIEWS) {
  const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), ...opts });

  // Loader, frozen in the tunnel and in the valley.
  for (const t of [1.1, 1.6, 3.75]) {
    const page = await fresh(options, tag);
    await page.goto(`${BASE}/?loaderT=${t}`);
    await settle(page, 700);
    await shot(page, `loader-${t}`);
    await page.context().close();
  }

  // Loader running: the covered page must not take focus.
  let page = await fresh(options, tag);
  await page.goto(`${BASE}/`);
  await settle(page, 600);
  const order = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => { const el = document.activeElement; return el === document.body ? '(nothing: body)' : el?.getAttribute('aria-label') || el?.textContent?.trim().slice(0, 30); }));
  }
  say(`${tag} tab order while the loader plays: ${order.join(' | ')}`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog[open]');
  say(`${tag} inert elements left after the loader: ${await page.evaluate(() => document.querySelectorAll('[inert]').length)}`);
  await settle(page);
  await shot(page, 'first-screen-after-loader');
  await page.context().close();

  // Onboarding: the promise line, and step 2 without the empty gap.
  page = await fresh(options, tag);
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForSelector('dialog[open]');
  await settle(page);
  await shot(page, 'onboarding-who');
  await page.getByRole('button', { name: /Solo/ }).click();
  await settle(page);
  await shot(page, 'onboarding-city');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle(page);
  await page.locator('#onboarding-budget').focus();
  await page.keyboard.press('ArrowLeft');
  await settle(page);
  await shot(page, 'onboarding-budget-slider-focus');
  await page.getByRole('button', { name: 'Show my trips' }).click();
  await settle(page, 900);
  say(`${tag} after "Show my trips": focus is on #${await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)}, scrollY ${await page.evaluate(() => Math.round(scrollY))}`);
  await page.context().close();

  // Home: hero with the live count, the spine, the floating button.
  page = await home(options, tag);
  await shot(page, 'home-top');
  say(`${tag} hero count at ₹1,00,000 All: "${(await heroCount(page)).replace(/\s+/g, ' ')}"`);
  const cta = await page.getByRole('link', { name: 'Plan on WhatsApp' }).first().boundingBox();
  say(`${tag} hero "Plan on WhatsApp" spans y ${Math.round(cta.y)} to ${Math.round(cta.y + cta.height)}`);
  await page.getByRole('radio', { name: 'Solo' }).check({ force: true });
  await setBudget(page, 20000);
  say(`${tag} hero count at ₹20,000 Solo: "${(await heroCount(page)).replace(/\s+/g, ' ')}", scrollY ${await page.evaluate(() => scrollY)}`);
  await shot(page, 'home-solo-20000');
  await setBudget(page, 5000);
  say(`${tag} hero count at ₹5,000 Solo: "${(await heroCount(page)).replace(/\s+/g, ' ')}"`);
  await shot(page, 'home-solo-5000-none-fit');
  // Keyboard focus on the slider: the ring is on the thumb.
  await setBudget(page, 60000);
  await page.locator('#hero-budget').focus();
  await page.keyboard.press('ArrowRight');
  await settle(page);
  await shot(page, 'hero-slider-focus');
  await page.context().close();

  // Trips, All view.
  page = await home(options, tag);
  const yOf = (id) => page.evaluate((i) => Math.round(document.getElementById(i).getBoundingClientRect().top + scrollY), id);
  say(`${tag} All view: trips at y=${await yOf('trips')}, meet-ups at y=${await yOf('meet-ups')}, trust at y=${await yOf('trust')}, page height ${await page.evaluate(() => document.documentElement.scrollHeight)}`);
  await shot(page, 'full-page', { fullPage: true });
  await toSection(page, 'trips');
  await shot(page, 'trips-all');
  const card = page.locator('#trips article').first();
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: path.join(OUT, `${tag}-tripcard.png`) });
  say(`${tag} right edges on the first card: ${JSON.stringify(await card.evaluate((el) => [...el.querySelectorAll('.price')].map((p) => `${p.textContent} ${Math.round(p.getBoundingClientRect().right)}`)))}`);
  say(`${tag} trip card height ${Math.round((await card.boundingBox()).height)}`);
  const more = page.getByRole('button', { name: /Show all/ });
  if (await more.isVisible()) {
    await more.scrollIntoViewIfNeeded();
    await settle(page);
    await shot(page, 'trips-show-all-button');
    const before = await page.evaluate(() => scrollY);
    await more.click();
    await settle(page, 600);
    say(`${tag} "Show all": scrollY ${before} -> ${await page.evaluate(() => scrollY)}, cards showing ${await page.locator('#trips li:visible').count()}, focus on ${await page.evaluate(() => document.activeElement?.tagName)}`);
    await shot(page, 'trips-after-show-all');
  } else say(`${tag} no "Show all" button (expected from sm up)`);
  for (const id of ['how-we-earn', 'meet-ups', 'trust']) {
    await toSection(page, id);
    await shot(page, id);
  }
  say(`${tag} sideways overflow: ${await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)}px`);
  // Each dash on a section boundary (below lg): what else is drawn at its centre and ends?
  say(`${tag} section dashes over text: ${JSON.stringify(await page.evaluate(() => {
    const out = [];
    for (const s of document.querySelectorAll('.section + .section')) {
      if (getComputedStyle(s, '::before').display === 'none') continue;
      const y = s.getBoundingClientRect().top + scrollY;
      const hit = [...document.querySelectorAll('main *')].filter((el) => {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
        const r = el.getBoundingClientRect();
        return r.left < innerWidth / 2 + 2 && r.right > innerWidth / 2 - 2 && r.top + scrollY < y + 22 && r.bottom + scrollY > y - 22;
      });
      out.push(`${s.id}: ${hit.length}`);
    }
    return out;
  }))}`);
  await page.context().close();

  // Call-back: one yellow control; then the not-sent state.
  page = await home(options, tag);
  await page.getByRole('banner').getByRole('button', { name: 'Call me back' }).click();
  await page.waitForSelector('dialog[open]');
  await settle(page);
  await shot(page, 'callback');
  await page.locator('dialog[open] input[name="name"]').fill('Test Person');
  await page.locator('dialog[open] input[name="phone"]').fill('98765 43210');
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.waitForSelector('dialog[open] [role="alert"]');
  await settle(page);
  say(`${tag} after a failed send (button clicked): focus on ${await page.evaluate(() => document.activeElement?.getAttribute('role') || document.activeElement?.tagName)}`);
  await shot(page, 'callback-not-sent');
  await page.context().close();
}

// A phone with the keyboard open (390x420): Enter in the phone field, the result must come into view.
{
  const page = await home({ viewport: { width: 390, height: 420 }, ...PHONE }, '390x420');
  await page.getByRole('banner').getByRole('button', { name: 'Call me back' }).click();
  await page.waitForSelector('dialog[open]');
  await page.locator('dialog[open] input[name="name"]').fill('Test Person');
  await page.locator('dialog[open] input[name="phone"]').fill('98765 43210');
  await page.locator('dialog[open] input[name="phone"]').press('Enter');
  await page.waitForSelector('dialog[open] [role="alert"]');
  await settle(page);
  const r = await page.evaluate(() => {
    const a = document.querySelector('dialog[open] [role="alert"]').getBoundingClientRect();
    const d = document.querySelector('dialog[open]').getBoundingClientRect();
    return `alert y ${Math.round(a.top)} to ${Math.round(a.bottom)}, dialog y ${Math.round(d.top)} to ${Math.round(d.bottom)}, focus on ${document.activeElement?.getAttribute('role') || document.activeElement?.tagName}`;
  });
  say(`390x420 not sent: ${r}`);
  await page.screenshot({ path: path.join(OUT, '390x420-callback-not-sent.png') });
  await page.context().close();
}

// A failed send (502): the submit button keeps focus while sending, then the result takes it.
{
  const page = await home(VIEWS[0], '390');
  await page.route('**/api/callback', async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    await route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"error":"webhook_failed"}' });
  });
  await page.getByRole('banner').getByRole('button', { name: 'Call me back' }).click();
  await page.waitForSelector('dialog[open]');
  await page.locator('dialog[open] input[name="name"]').fill('Test Person');
  await page.locator('dialog[open] input[name="phone"]').fill('98765 43210');
  const submit = page.locator('dialog[open] button[type="submit"]');
  await submit.focus();
  await page.keyboard.press('Enter');
  await settle(page, 200);
  const during = await page.evaluate(() => `${document.activeElement?.tagName} "${document.activeElement?.textContent?.trim()}" aria-disabled=${document.activeElement?.getAttribute('aria-disabled')}`);
  await page.waitForSelector('dialog[open] [role="alert"]');
  await settle(page);
  say(`390 502: while sending focus is on ${during}; after, on ${await page.evaluate(() => document.activeElement?.getAttribute('role') || document.activeElement?.tagName)}`);
  await page.screenshot({ path: path.join(OUT, '390-callback-failed.png') });
  await page.context().close();
}

// Shift+Tab from the bottom of the page: no focused control may sit under the sticky top bar.
for (const { tag, ...options } of VIEWS) {
  const page = await home(options, tag);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.locator('footer a').last().focus();
  let hidden = 0;
  let steps = 0;
  let worst = '';
  for (; steps < 80; steps++) {
    await page.keyboard.press('Shift+Tab');
    // Smooth scrolling has to finish before the position is read.
    let last = -1;
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(120);
      const y = await page.evaluate(() => scrollY);
      if (y === last) break;
      last = y;
    }
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (el.closest('header')) return 'header';
      if (getComputedStyle(el).position === 'fixed') return 'fixed';
      const b = el.getBoundingClientRect();
      const bar = document.querySelector('header').getBoundingClientRect().bottom;
      return { top: Math.round(b.top), bar: Math.round(bar), name: (el.getAttribute('aria-label') || el.textContent || el.id).trim().slice(0, 40) };
    });
    if (r === 'header') break;
    if (r && typeof r === 'object' && r.top < r.bar) {
      hidden++;
      worst = `${r.name} top=${r.top} bar=${r.bar}`;
      if (hidden === 1) await page.screenshot({ path: path.join(OUT, `${tag}-shift-tab-under-bar.png`) });
    }
  }
  say(`${tag} Shift+Tab: ${steps} steps, ${hidden} controls under the top bar ${worst}`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${tag}-shift-tab-focus.png`) });
  await page.context().close();
}

// Extra widths: the loader on a 360 phone, the spine at the lg breakpoint, the hero on a 360 phone.
for (const t of [1.6, 3.75]) {
  const page = await fresh({ viewport: { width: 360, height: 740 }, ...PHONE }, '360');
  await page.goto(`${BASE}/?loaderT=${t}`);
  await settle(page, 700);
  await page.screenshot({ path: path.join(OUT, `360-loader-${t}.png`) });
  await page.context().close();
}
for (const [w, h] of [[1024, 768], [1280, 800], [360, 740], [320, 640]]) {
  const page = await home({ viewport: { width: w, height: h }, ...(w < 500 ? PHONE : {}) }, String(w));
  await page.screenshot({ path: path.join(OUT, `${w}-home-top.png`) });
  say(`${w} sideways overflow: ${await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)}px`);
  if (w < 500) {
    await toSection(page, 'trips');
    await page.screenshot({ path: path.join(OUT, `${w}-trips-all.png`) });
  } else {
    await page.screenshot({ path: path.join(OUT, `${w}-full-page.png`), fullPage: true });
  }
  await page.context().close();
}

await browser.close();
console.log(notes.join('\n'));
