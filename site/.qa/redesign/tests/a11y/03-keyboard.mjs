// Keyboard only. Part 1: Tab through the page and through each dialog step, in all three palettes, at 390 and 1440,
// and measure every focus ring by comparing the focused and the unfocused picture of the same control.
// Part 2 (Valley): Shift+Tab back up the page, dialogs (containment, Escape, focus return), arrow keys, the intro.
// Usage: node 03-keyboard.mjs [rings|behaviour]
import { THEMES, VIEWS, launch, save, open, SHOTS, DESCRIBE, sleep } from './lib.mjs';
import { STATES } from './states.mjs';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const part = process.argv[2] ?? 'all';
const browser = await launch();
const dctx = await browser.newContext();
const decoder = await dctx.newPage();
await decoder.goto('about:blank');
mkdirSync(path.join(SHOTS, 'focus'), { recursive: true });

// Compare two pictures of the same clip: which pixels the focus changed, and how strongly.
const DIFF = async ({ a, b }) => {
  const load = async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, img.width, img.height);
  };
  const [A, B] = [await load(a), await load(b)];
  const lum = (r, g, b) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  const ratios = [];
  const to = new Map(), from = new Map();
  const n = Math.min(A.data.length, B.data.length);
  for (let i = 0; i < n; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d <= 16) continue;
    ratios.push(ratio(lum(A.data[i], A.data[i + 1], A.data[i + 2]), lum(B.data[i], B.data[i + 1], B.data[i + 2])));
    const ka = (A.data[i] << 16) | (A.data[i + 1] << 8) | A.data[i + 2], kb = (B.data[i] << 16) | (B.data[i + 1] << 8) | B.data[i + 2];
    to.set(ka, (to.get(ka) ?? 0) + 1);
    from.set(kb, (from.get(kb) ?? 0) + 1);
  }
  ratios.sort((x, y) => x - y);
  const mode = (m) => {
    const e = [...m].sort((x, y) => y[1] - x[1])[0];
    return e ? '#' + e[0].toString(16).padStart(6, '0') : null;
  };
  const hexLum = (h) => lum(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
  const ring = mode(to), behind = mode(from);
  return {
    changed: ratios.length,
    strong: ratios.filter((r) => r >= 3).length,
    median: ratios.length ? Math.round(ratios[ratios.length >> 1] * 100) / 100 : 0,
    ring,
    behind,
    ringVsBehind: ring && behind ? Math.round(ratio(hexLum(ring), hexLum(behind)) * 100) / 100 : 0,
    w: A.width,
    h: A.height,
  };
};

// What has focus, where it is, and what covers it.
const STOP = (describe) => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const d = eval(describe)(el);
  const owner = el.matches('input[type="radio"], input[type="checkbox"]') && el.getBoundingClientRect().width <= 2 ? el.closest('label') : el;
  const r = owner.getBoundingClientRect();
  const dlg = document.querySelector('dialog[open]');
  const header = document.querySelector('header')?.getBoundingClientRect();
  const float = document.querySelector('a.fixed.bottom-4')?.getBoundingClientRect();
  const cover = (c) => (c ? Math.max(0, Math.min(r.right, c.right) - Math.max(r.left, c.left)) * Math.max(0, Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top)) : 0);
  const area = Math.max(1, r.width * r.height);
  const inTopLayer = !!el.closest('dialog[open]');
  return {
    desc: d,
    inDialog: inTopLayer,
    dialogOpen: !!dlg,
    focusVisible: el.matches(':focus-visible'),
    rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    inViewport: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
    headerBottom: header ? Math.round(header.bottom) : null,
    underHeader: inTopLayer || el.closest('header') ? 0 : Math.round((cover(header) / area) * 100),
    underFloat: inTopLayer || owner === document.querySelector('a.fixed.bottom-4') ? 0 : Math.round((cover(float) / area) * 100),
    scrollY: Math.round(scrollY),
  };
};

async function ringAt(page, tag) {
  const box = await page.evaluate(() => {
    const el = document.activeElement;
    const owner = el.matches('input[type="radio"]') && el.getBoundingClientRect().width <= 2 ? el.closest('label') : el;
    const r = owner.getBoundingClientRect();
    const pad = 9;
    const x = Math.max(0, r.left - pad), y = Math.max(0, r.top - pad);
    return { x, y, width: Math.min(innerWidth, r.right + pad) - x, height: Math.min(innerHeight, r.bottom + pad) - y };
  });
  if (box.width <= 0 || box.height <= 0) return { changed: 0, note: 'off screen' };
  await page.waitForTimeout(170);
  const focused = await page.screenshot({ clip: box });
  await page.evaluate(() => {
    window.__f = document.activeElement;
    window.__f.blur();
  });
  await page.waitForTimeout(170);
  const blurred = await page.screenshot({ clip: box });
  const back = await page.evaluate(() => {
    window.__f.focus({ preventScroll: true });
    return document.activeElement === window.__f && window.__f.matches(':focus-visible');
  });
  await page.waitForTimeout(60);
  const d = await decoder.evaluate(DIFF, { a: focused.toString('base64'), b: blurred.toString('base64') });
  d.refocused = back;
  if (tag) writeFileSync(path.join(SHOTS, 'focus', tag + '.png'), focused);
  return d;
}

const SETTLE = () =>
  new Promise((res) => {
    let last = scrollY, same = 0;
    const t = () => {
      if (scrollY === last) {
        if (++same > 9) return res();
      } else (same = 0), (last = scrollY);
      requestAnimationFrame(t);
    };
    requestAnimationFrame(t);
  });

/** Tab forward from the current place until focus comes back to where it started (or 90 stops). */
async function walk(page, { rings = false, tag = '', max = 90, key = 'Tab' } = {}) {
  const stops = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(key);
    // The page scrolls smoothly: measure only once the scroll has stopped.
    await page.evaluate(SETTLE);
    const stop = await page.evaluate(STOP, DESCRIBE);
    if (!stop) {
      stops.push({ desc: '(nothing: focus left the document or is on body)' });
      if (stops.filter((s) => s.desc.startsWith('(nothing')).length > 1) break;
      continue;
    }
    if (stops.length && stops.find((s) => s.desc === stop.desc && s.rect?.join() === stop.rect.join() && s.scrollY === stop.scrollY)) break;
    if (stops.length > 2 && stop.desc === stops[0].desc) break;
    if (rings) stop.ring = await ringAt(page, tag ? `${tag}-${String(i + 1).padStart(2, '0')}` : '');
    stops.push(stop);
  }
  return stops;
}

const out = { rings: [], behaviour: {} };

// ------------------------------------------------------------------ Part 1: rings
if (part === 'all' || part === 'rings') {
  const RING_STATES = ['home', 'solo-5000-empty', 'popup-1-who', 'popup-2-city', 'popup-3-budget', 'callback-empty', 'callback-invalid', 'callback-not-sent'];
  for (const theme of THEMES)
    for (const [w, view] of Object.entries(VIEWS))
      for (const name of RING_STATES) {
        const state = STATES.find((s) => s.name === name);
        const page = await state.setup(browser, view, theme);
        // Start from the top of the document (or from wherever the dialog put focus).
        if (!(await page.evaluate(() => !!document.querySelector('dialog[open]')))) await page.evaluate(() => (document.activeElement?.blur(), window.scrollTo(0, 0)));
        const stops = await walk(page, { rings: true, tag: theme === 'valley' || name === 'home' ? `${theme}-${w}-${name}` : '' });
        for (const s of stops) out.rings.push({ theme, width: w, state: name, ...s });
        const weak = stops.filter((s) => s.ring && (s.ring.changed < 40 || s.ring.ringVsBehind < 3));
        const hidden = stops.filter((s) => s.underHeader > 0 || s.underFloat > 0 || s.inViewport === false);
        console.log(`${theme.padEnd(6)} ${w.padEnd(4)} ${name.padEnd(18)} stops:${stops.length} notFocusVisible:${stops.filter((s) => s.focusVisible === false).length} weakRing:${weak.length} covered/offscreen:${hidden.length} outsideDialog:${stops.filter((s) => s.dialogOpen && !s.inDialog).length}`);
        for (const s of weak) console.log(`     weak ring  ${s.desc}  changed ${s.ring.changed}px  ring ${s.ring.ring} behind ${s.ring.behind}  ${s.ring.ringVsBehind}:1  median ${s.ring.median}`);
        for (const s of hidden) console.log(`     covered    ${s.desc}  underHeader ${s.underHeader}%  underFloat ${s.underFloat}%  inViewport ${s.inViewport} rect ${s.rect}`);
        await page.context().close();
      }
  save('keyboard-rings.json', out.rings);
}

// ------------------------------------------------------------------ Part 2: behaviour (Valley)
if (part === 'all' || part === 'behaviour') {
  const B = out.behaviour;
  const active = (page) => page.evaluate((d) => eval(d)(document.activeElement), DESCRIBE);
  for (const [w, view] of Object.entries(VIEWS)) {
    const R = (B[w] = {});
    // --- forward order
    let page = await open(browser, { view });
    R.forward = (await walk(page)).map((s) => s.desc);
    // --- backwards from the end: is anything under the stuck bar?
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator('footer a').last().focus();
    await page.evaluate(SETTLE);
    const back = await walk(page, { key: 'Shift+Tab' });
    R.backwardStops = back.length;
    R.backwardUnderHeader = back.filter((s) => s.underHeader > 0).map((s) => `${s.desc} ${s.underHeader}% rect ${s.rect} headerBottom ${s.headerBottom}`);
    R.backwardOffscreen = back.filter((s) => s.inViewport === false).map((s) => `${s.desc} rect ${s.rect}`);
    R.backwardUnderFloat = back.filter((s) => s.underFloat > 0).map((s) => `${s.desc} ${s.underFloat}%`);
    await page.context().close();

    // --- the switch: one Tab stop, arrows move and select
    page = await open(browser, { view });
    await page.locator('input[name="traveller-type"]:checked').focus();
    const sw = [];
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.press(k);
      await page.waitForTimeout(350);
      sw.push(`${k} -> ${await page.evaluate(() => `${document.activeElement.value} checked=${document.activeElement.checked} count="${document.getElementById('trips-count').innerText.replace(/\s+/g, ' ')}" url=${location.search}`)}`);
    }
    R.switchArrows = sw;
    // --- the slider
    await page.locator('#hero-budget').focus();
    const sl = [];
    for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']) {
      await page.keyboard.press(k);
      await page.waitForTimeout(120);
      sl.push(`${k} -> ${await page.evaluate(() => `${document.activeElement.value} "${document.activeElement.getAttribute('aria-valuetext')}"`)}`);
    }
    R.sliderArrows = sl;
    await page.context().close();

    // --- onboarding pop-up on a first visit
    page = await open(browser, { view, onboarded: false });
    await page.waitForSelector('dialog[open]');
    await page.waitForTimeout(400);
    const P = (R.popup = {});
    P.focusOnOpen = await active(page);
    P.step1 = (await walk(page)).map((s) => `${s.desc}${s.inDialog ? '' : '  <-- OUTSIDE THE DIALOG'}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    P.afterEscapeFirstVisit = { open: await page.evaluate(() => !!document.querySelector('dialog[open]')), focus: await active(page), scrollY: await page.evaluate(() => scrollY) };
    // reopen with the keyboard
    await page.locator('header button[aria-haspopup="dialog"]').first().focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    P.reopenedFocus = await active(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    P.afterEscapeReopened = await active(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    // choose Solo with the keyboard
    await page.keyboard.press('Tab'); // close
    await page.keyboard.press('Tab'); // Solo
    P.secondTab = await active(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    P.step2Focus = await active(page);
    P.step2 = (await walk(page)).map((s) => `${s.desc}${s.inDialog ? '' : '  <-- OUTSIDE THE DIALOG'}`);
    await page.locator('#onboarding-city').focus();
    await page.keyboard.press('ArrowDown');
    P.cityAfterArrowDown = await page.evaluate(() => document.getElementById('onboarding-city').value);
    await page.getByRole('button', { name: 'Next' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    P.step3Focus = await active(page);
    P.step3 = (await walk(page)).map((s) => `${s.desc}${s.inDialog ? '' : '  <-- OUTSIDE THE DIALOG'}`);
    await page.locator('#onboarding-budget').focus();
    for (const k of ['Home', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(k);
    P.sliderAfterHomeRightRight = await page.evaluate(() => document.activeElement.getAttribute('aria-valuetext'));
    await page.getByRole('button', { name: 'Show my trips' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    P.afterShowMyTrips = await page.evaluate(() => {
      const h = document.getElementById('trips-heading').getBoundingClientRect(), bar = document.querySelector('header').getBoundingClientRect();
      return { open: !!document.querySelector('dialog[open]'), activeId: document.activeElement.id, headingTop: Math.round(h.top), barBottom: Math.round(bar.bottom), headingInView: h.top >= bar.bottom && h.bottom <= innerHeight, url: location.search };
    });
    await page.screenshot({ path: path.join(SHOTS, `kbd-after-show-my-trips-${w}.png`) });
    await page.context().close();

    // --- call-back dialog
    page = await open(browser, { view });
    const C = (R.callback = {});
    const opener = page.locator('header button', { hasText: 'Call me back' });
    await opener.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    C.focusOnOpen = await active(page);
    C.order = (await walk(page)).map((s) => `${s.desc}${s.inDialog ? '' : '  <-- OUTSIDE THE DIALOG'}`);
    // time radios with arrows
    await page.locator('dialog[open] input[name="time"]:checked').focus();
    await page.keyboard.press('ArrowLeft');
    C.timeAfterArrowLeft = await page.evaluate(() => document.activeElement.value + ' checked=' + document.activeElement.checked);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    C.afterEscape = { open: await page.evaluate(() => !!document.querySelector('dialog[open]')), focus: await active(page) };
    // from a trip card
    const cardBtn = page.locator('#trips article button').nth(1);
    await cardBtn.focus();
    const before = await active(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    C.fromCard = { opener: before, about: await page.evaluate(() => document.querySelector('dialog[open] h2 + p')?.innerText) };
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    C.fromCard.focusAfterEscape = await active(page);
    C.fromCard.returned = C.fromCard.focusAfterEscape === before;
    // invalid: Enter in the empty name field
    await opener.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    C.invalid = await page.evaluate((d) => {
      const dlg = document.querySelector('dialog[open]');
      const info = (el) => ({ invalid: el.getAttribute('aria-invalid'), describedby: el.getAttribute('aria-describedby'), describedText: (el.getAttribute('aria-describedby') || '').split(' ').map((id) => document.getElementById(id)?.innerText).join(' | '), required: el.required });
      return { focus: eval(d)(document.activeElement), name: info(dlg.querySelector('[name=name]')), phone: info(dlg.querySelector('[name=phone]')), liveRegions: [...dlg.querySelectorAll('[role=alert],[role=status],[aria-live]')].map((e) => e.outerHTML.slice(0, 80)) };
    }, DESCRIBE);
    // sending, then not sent
    await page.route('**/api/callback', async (route) => {
      await sleep(2500);
      await route.continue().catch(() => {});
    });
    await page.fill('dialog[open] input[name="name"]', 'Asha Rao');
    await page.fill('dialog[open] input[name="phone"]', '98765 43210');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    C.sending = await page.evaluate((d) => {
      const b = document.querySelector('dialog[open] button[type=submit]');
      return { focus: eval(d)(document.activeElement), button: b.innerText, ariaDisabled: b.getAttribute('aria-disabled'), ariaBusy: document.querySelector('dialog[open] form').getAttribute('aria-busy'), live: [...document.querySelectorAll('dialog[open] [role=status],dialog[open] [aria-live]')].length };
    }, DESCRIBE);
    await page.waitForSelector('dialog[open] [role="alert"]', { timeout: 8000 });
    await page.waitForTimeout(400);
    C.notSent = await page.evaluate((d) => {
      const box = document.querySelector('dialog[open] [role=alert]'), r = box.getBoundingClientRect();
      return { focus: eval(d)(document.activeElement), focusIsBox: document.activeElement === box, boxInViewport: r.top >= 0 && r.bottom <= innerHeight, text: box.innerText.replace(/\s+/g, ' '), submitStillThere: !!document.querySelector('dialog[open] button[type=submit]') };
    }, DESCRIBE);
    C.notSentOrder = (await walk(page)).map((s) => `${s.desc}${s.inDialog ? '' : '  <-- OUTSIDE THE DIALOG'}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    C.afterEscapeNotSent = await active(page);
    await page.context().close();

    // --- 390 x 420 (keyboard up on a short phone): is the not-sent box on screen?
    if (w === '390') {
      page = await open(browser, { view: { ...view, viewport: { width: 390, height: 420 } } });
      await page.locator('header button', { hasText: 'Call me back' }).click();
      await page.fill('dialog[open] input[name="name"]', 'Asha Rao');
      await page.fill('dialog[open] input[name="phone"]', '9876543210');
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForSelector('dialog[open] [role="alert"]');
      await page.waitForTimeout(500);
      R.shortPhoneNotSent = await page.evaluate(() => {
        const box = document.querySelector('dialog[open] [role=alert]'), r = box.getBoundingClientRect();
        return { focusIsBox: document.activeElement === box, top: Math.round(r.top), bottom: Math.round(r.bottom), viewport: innerHeight, whollyVisible: r.top >= 0 && r.bottom <= innerHeight };
      });
      await page.screenshot({ path: path.join(SHOTS, 'kbd-not-sent-390x420.png') });
      await page.context().close();
    }

    // --- show all (phone): where does focus go?
    if (w === '390') {
      page = await open(browser, { view });
      await page.getByRole('button', { name: /Show all/ }).focus();
      await page.evaluate(SETTLE);
      const yBefore = await page.evaluate(() => scrollY);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
      await page.evaluate(SETTLE);
      R.showAll = await page.evaluate((d) => {
        const el = document.activeElement, r = el.getBoundingClientRect();
        return { focus: el.tagName + ' ' + (el.querySelector('h3')?.innerText ?? ''), role: el.getAttribute('role'), name: el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'), top: Math.round(r.top), bottom: Math.round(r.bottom), scrollY: Math.round(scrollY), inViewport: r.top < innerHeight && r.bottom > 0, focusVisible: el.matches(':focus-visible'), cards: document.querySelectorAll('#trips li:not(.max-sm\\:hidden)').length, visibleCards: [...document.querySelectorAll('#trips li')].filter((li) => li.offsetParent).length };
      }, DESCRIBE);
      R.showAll.scrollYBefore = yBefore;
      await page.screenshot({ path: path.join(SHOTS, 'kbd-show-all-focus-390.png') });
      await page.keyboard.press('Tab');
      R.showAll.nextTab = await active(page);
      await page.context().close();
    }

    // --- empty state: raise budget
    page = await open(browser, { view, url: '/?loader=off&for=solo&budget=5000' });
    const raise = page.getByRole('button', { name: /Raise budget/ });
    await raise.focus();
    R.empty = { button: await active(page) };
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    R.empty.after = await page.evaluate(() => ({ activeId: document.activeElement.id, text: document.activeElement.innerText.replace(/\s+/g, ' '), focusVisible: document.activeElement.matches(':focus-visible'), url: location.search }));
    await page.context().close();

    // --- the intro
    page = await open(browser, { view, onboarded: false, url: '/', wait: 900 });
    const I = (R.intro = {});
    I.playing = await page.evaluate(() => document.getElementById('ur-intro')?.hasAttribute('data-play'));
    I.inertSiblings = await page.evaluate(() => [...document.getElementById('ur-intro').parentElement.children].filter((e) => e.id !== 'ur-intro' && e.tagName !== 'SCRIPT').map((e) => `${e.tagName.toLowerCase()}${e.className ? '.' + String(e.className).split(' ')[0] : ''} inert=${e.hasAttribute('inert')}`));
    I.tabStops = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(80);
      I.tabStops.push((await page.evaluate(STOP, DESCRIBE))?.desc ?? '(nothing: browser UI)');
    }
    await page.context().close();
    // Skip with Enter: how long until the page (the pop-up) is there?
    page = await open(browser, { view, onboarded: false, url: '/', wait: 900 });
    await page.keyboard.press('Tab');
    I.focusBeforeEnter = await active(page);
    const t0 = Date.now();
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open]', { timeout: 8000 });
    I.msFromEnterToPopup = Date.now() - t0;
    await page.waitForTimeout(300);
    I.focusAfterSkip = await active(page);
    await page.context().close();
    // The Skip button's ring, on a frozen frame (?loaderT=1.6) so only the ring changes between the two pictures.
    page = await open(browser, { view, onboarded: false, url: '/?loaderT=1.6', wait: 900 });
    await page.keyboard.press('Tab');
    I.skipRingFocus = await active(page);
    I.skipRing = await ringAt(page, `intro-skip-${w}`);
    I.skipSize = await page.evaluate(() => {
      const r = document.querySelector('#ur-intro button').getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    });
    await page.context().close();
    // Escape also skips
    page = await open(browser, { view, onboarded: false, url: '/', wait: 900 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { timeout: 5000 }).catch(() => {});
    I.escapeSkips = await page.evaluate(() => !!document.querySelector('dialog[open]') && !document.getElementById('ur-intro'));
    await page.context().close();
    // left alone: how long until the page is usable?
    page = await open(browser, { view, onboarded: false, url: '/', wait: 0 });
    const s0 = Date.now();
    await page.waitForSelector('dialog[open]', { timeout: 15000 });
    I.msUntilPopupIfLeftAlone = Date.now() - s0;
    await page.context().close();
  }
  save('keyboard-behaviour.json', B);
  console.log(JSON.stringify(B, null, 1));
}
await browser.close();
