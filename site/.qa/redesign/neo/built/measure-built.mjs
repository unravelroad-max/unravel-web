// Checks for the built neo-brutalist layer and the review fixes. Run from site/:
//   QA_BASE=http://localhost:3251 node .qa/redesign/neo/built/measure-built.mjs
// Writes state pictures (state-*.png) next to this file.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
let fails = 0;
// Tailwind's shadow-none computes to transparent zero shadows, not the keyword.
const flat = (s) => s === 'none' || !/\d+px (?!0px 0px 0px)|[1-9]\d*px/.test(s.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px,? ?/g, ''));
const note = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const info = (text) => console.log(`     ${text}`);
const RETURNING = () => { localStorage.setItem('ur:prefs', JSON.stringify({ travellerType: 'all', cityId: 'delhi', budget: 100000, hasOnboarded: true })); sessionStorage.setItem('ur:intro', '1'); };
const open = async (w, h, { first = false, phone = w < 1000, dpr = phone ? 2 : 1, media = {} } = {}) => {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, ...media });
  const page = await context.newPage();
  page.on('pageerror', (e) => note(false, `page error: ${e.message}`));
  if (!first) await page.addInitScript(RETURNING);
  await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
  if (first) await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(400);
  return page;
};
const hscroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const small = (page) => page.evaluate(() => {
  const out = [];
  const scope = document.querySelector('dialog[open]') ?? document;
  for (const el of scope.querySelectorAll('a, button, input, select, textarea')) {
    if (el.closest('#ur-intro') || el.matches('a[href="#main"]') || !el.checkVisibility({ visibilityProperty: true })) continue;
    const box = (el.type === 'radio' ? el.closest('label') : el).getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    if (box.width < 43.95 || box.height < 43.95) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.id || el.value).trim().slice(0, 24)}" ${Math.round(box.width * 10) / 10}x${Math.round(box.height * 10) / 10}`);
  }
  return out;
});
const shadows = (page) => page.evaluate(() => {
  let worst = 0; const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('#ur-intro') || !el.checkVisibility({ visibilityProperty: true })) continue;
    const m = getComputedStyle(el).boxShadow.match(/(-?[\d.]+)px (-?[\d.]+)px 0px 0px$/);
    const box = el.getBoundingClientRect();
    if (!m || box.width === 0) continue;
    const right = box.right + parseFloat(m[1]);
    worst = Math.max(worst, right);
    if (right > document.documentElement.clientWidth) bad.push(el.tagName);
  }
  return { worst: Math.round(worst), bad, soft: [...document.querySelectorAll('body *')].filter((el) => !el.closest('#ur-intro') && /px [\d.]+px [1-9][\d.]*px/.test(getComputedStyle(el).boxShadow.replace(/rgba?\([^)]*\)/g, ''))).length };
});

// ---- 1. sideways scroll, 44px controls, hard shadows: page, pop-up, call-back form ----
for (const [w, h] of [[320, 640], [360, 740], [390, 844], [412, 915], [1440, 900]]) {
  let page = await open(w, h, { first: true });
  note((await hscroll(page)) <= 0, `${w} pop-up open: no sideways scroll`);
  let s = await small(page);
  if (w < 1000) note(s.length === 0, `${w} pop-up: every control 44px or more${s.length ? ' (' + s.join('; ') + ')' : ''}`);
  const dlg = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); const b = d.getBoundingClientRect(); const m = getComputedStyle(d).boxShadow; return { right: b.right + 6, inner: d.scrollWidth - d.clientWidth, shadow: m }; });
  note(dlg.right <= w && dlg.inner <= 0, `${w} pop-up: its 6px hard shadow ends at x=${Math.round(dlg.right)} of ${w}; no sideways scroll inside it (${dlg.inner})`);
  await page.context().close();
  page = await open(w, h);
  note((await hscroll(page)) <= 0, `${w} page: no sideways scroll`);
  s = await small(page);
  if (w < 1000) note(s.length === 0, `${w} page: every control 44px or more${s.length ? ' (' + s.join('; ') + ')' : ''}`);
  const sh = await shadows(page);
  note(sh.bad.length === 0 && sh.worst > 0 && sh.soft === 0, `${w} page: every hard shadow ends on screen (furthest ${sh.worst} of ${w}); soft shadows: ${sh.soft}`);
  // the whole page scrolled: still no sideways scroll at the bottom
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  note((await hscroll(page)) <= 0, `${w} page, scrolled to the end: no sideways scroll`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('header button', { hasText: 'Call me back' }).click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.waitForTimeout(300);
  note((await hscroll(page)) <= 0, `${w} call-back form open: no sideways scroll`);
  s = await small(page);
  if (w < 1000) note(s.length === 0, `${w} call-back form: every control 44px or more${s.length ? ' (' + s.join('; ') + ')' : ''}`);
  await page.context().close();
}

// ---- 2. cards: one row of buttons at 360, equal heights in one list, caption under the price (I4) ----
for (const [w, h] of [[320, 640], [360, 740], [390, 844], [412, 915]]) {
  const page = await open(w, h);
  await page.locator('button', { hasText: /^Show all \d+ trips$/ }).click();
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => [...document.querySelectorAll('#trips article')].map((a) => {
    const [x, y] = a.querySelectorAll(':scope > .flex.flex-wrap > *');
    const price = a.querySelector('.text-price'), cap = price.nextElementSibling;
    return { h: Math.round(a.getBoundingClientRect().height * 10) / 10, oneRow: Math.abs(x.getBoundingClientRect().top - y.getBoundingClientRect().top) < 2, capUnder: cap.getBoundingClientRect().top >= price.getBoundingClientRect().bottom - 1, titleLines: Math.round(a.querySelector('h3').getBoundingClientRect().height / 26.4) };
  }));
  const heights = [...new Set(r.map((c) => c.h))];
  const byTitle = {}; for (const c of r) (byTitle[c.titleLines] ??= new Set()).add(c.h);
  if (w === 360 || w === 390) note(heights.length === 1, `${w}: all ${r.length} cards in the list are one height (${heights.join(', ')})`);
  note(r.every((c) => c.capUnder), `${w}: the caption is on its own line under the price on all ${r.length} cards`);
  note(Object.values(byTitle).every((s) => s.size === 1), `${w}: card heights in the list of ${r.length}: ${heights.join(', ')} (${Object.entries(byTitle).map(([k, v]) => `${k}-line title and blurb group: ${[...v].join('/')}`).join('; ')})`);
  if (w >= 360) note(r.every((c) => c.oneRow), `${w}: the two card buttons share one row on every card`);
  else info(`${w}: card buttons on one row on ${r.filter((c) => c.oneRow).length} of ${r.length} cards`);
  await page.context().close();
}

// ---- 3. top bar: M1 (320 padding), M2 (landscape), M6 (tab order), row one on one line ----
for (const w of [320, 360, 390]) {
  const page = await open(w, 740);
  await page.locator('input[name="traveller-type"][value="corporate"]').check({ force: true });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const input = document.querySelector('input[name="traveller-type"][value="corporate"]');
    const label = input.closest('label').getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(input.nextElementSibling);
    const t = range.getBoundingClientRect();
    const head = document.querySelector('header'), word = head.querySelector('span'), act = head.querySelector('button').parentElement;
    const group = head.querySelector('[role=radiogroup]').getBoundingClientRect();
    return { left: t.left - label.left, right: label.right - t.right, font: getComputedStyle(input.nextElementSibling).fontSize, headerH: head.getBoundingClientRect().height, rowOne: Math.abs(word.getBoundingClientRect().top + word.getBoundingClientRect().height / 2 - (act.getBoundingClientRect().top + act.getBoundingClientRect().height / 2)) < 3, groupTop: group.top, groupW: group.width, wordLines: word.getBoundingClientRect().height };
  });
  note(r.left >= 3.5 && r.right >= 3.5, `${w}: selected "Corporate" has ${r.left.toFixed(1)}px and ${r.right.toFixed(1)}px of side padding in its block (label ${r.font})`);
  note(r.rowOne && r.headerH === 120, `${w}: wordmark and actions share row one, the switch is below at y=${r.groupTop}, bar ${r.headerH}px tall`);
  await page.context().close();
}
{
  const page = await open(844, 390, { phone: true });
  const before = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().height);
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(200);
  const stuck = await page.evaluate(() => Math.max(0, document.querySelector('header').getBoundingClientRect().bottom));
  note(before <= 96, `844x390 landscape: top bar ${before}px tall (120 before the fix), ${stuck}px stays stuck (${Math.round((stuck / 390) * 100)}% of the screen)`);
  await page.screenshot({ path: path.join(OUT, 'state-landscape-844x390.png') });
  await page.context().close();
}
{
  const page = await open(1440, 900);
  const order = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => { const e = document.activeElement; return e.type === 'radio' ? `switch (${e.value})` : (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20); }));
  }
  const iSwitch = order.findIndex((o) => o.startsWith('switch')), iPers = order.indexOf('Personalise'), iCall = order.indexOf('Call me back');
  note(iSwitch > -1 && iSwitch < iPers && iPers < iCall, `1440: Tab order in the top bar follows the eye: ${order.join(' > ')}`);
  await page.context().close();
}

// ---- 4. M3, M8, M9, I3, slider track ----
{
  const page = await open(390, 844);
  const r = await page.evaluate(() => {
    const lastLane = (sel) => { const all = [...document.querySelectorAll(sel + ' .lane')]; const list = document.querySelector(sel + ' ul'); return all.filter((l) => !list.contains(l)).length; };
    const sel = document.getElementById('hero-city'), cs = getComputedStyle(sel);
    const slider = document.getElementById('hero-budget');
    const track = getComputedStyle(slider, '::-webkit-slider-runnable-track'), thumb = getComputedStyle(slider, '::-webkit-slider-thumb');
    return { meet: lastLane('#meet-ups'), trust: lastLane('#trust'), caret: cs.caretColor, appearance: cs.appearance, bg: cs.backgroundImage.slice(0, 40), ink: cs.color, scrim: getComputedStyle(document.documentElement).getPropertyValue('--scrim').trim(), track: [track.borderTopColor, track.borderTopWidth, track.height], thumb: [thumb.borderTopColor, thumb.borderRadius, thumb.boxShadow], panel: getComputedStyle(slider.closest('.panel')).backgroundColor, css: document.querySelectorAll('link[rel=stylesheet]').length };
  });
  note(r.meet === 0 && r.trust === 0, `M3: dashed lines after the last row: Meet-ups ${r.meet}, Trust ${r.trust}`);
  note(r.appearance === 'none' && r.bg.startsWith('linear-gradient') && r.caret === r.ink, `M8 and M9: select appearance ${r.appearance}, chevron drawn with ${r.bg}..., caret-color ${r.caret} (ink ${r.ink})`);
  note(r.scrim === '#21437566', `I3: --scrim is ${r.scrim}`);
  note(r.css === 1, `perf 7: render-blocking stylesheets on the page: ${r.css}`);
  await page.context().close();
}
{
  // I3 timing: with the loader off, the intro "ends" at once; the pop-up must not be open before 400ms after that.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__t = {};
    const look = () => {
      const intro = document.getElementById('ur-intro');
      if (window.__t.hydrated === undefined && document.querySelector('header')) window.__t.seen = performance.now();
      if (window.__t.open === undefined && document.querySelector('dialog[open]')) window.__t.open = performance.now();
      if (window.__t.introGone === undefined && intro && (intro.hidden || getComputedStyle(intro).display === 'none' || !intro.hasAttribute('data-play'))) window.__t.introGone = performance.now();
      if (window.__t.open === undefined) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(BASE + '/?loader=off', { waitUntil: 'commit' });
  await page.waitForSelector('dialog[open]');
  const t = await page.evaluate(() => window.__t);
  info(`I3 timing, loader off: intro out of the way at ${Math.round(t.introGone ?? 0)}ms, pop-up open at ${Math.round(t.open)}ms (gap ${Math.round(t.open - (t.introGone ?? 0))}ms)`);
  await context.close();
}

// ---- 5. states: resting, hover, pressed, keyboard focus (desktop, so hover exists) ----
{
  const page = await open(1440, 900, { dpr: 2 });
  const state = (el) => el.evaluate((e) => { const c = getComputedStyle(e); return { transform: c.transform, shadow: c.boxShadow, outline: `${c.outlineWidth} ${c.outlineStyle} offset ${c.outlineOffset}`, bg: c.backgroundColor }; });
  const clip = async (el, pad = 14) => { const b = await el.boundingBox(); return { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 }; };
  const run = async (name, el, { thumbX } = {}) => {
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    const x = thumbX ? b.x + b.width - 16 : b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(5, 300); await page.waitForTimeout(250);
    const rest = await state(el);
    await page.screenshot({ path: path.join(OUT, `state-${name}-rest.png`), clip: await clip(el) });
    await page.mouse.move(x, y); await page.waitForTimeout(250);
    const hover = await state(el);
    await page.screenshot({ path: path.join(OUT, `state-${name}-hover.png`), clip: await clip(el) });
    await page.mouse.down(); await page.waitForTimeout(250);
    const pressed = await state(el);
    await page.screenshot({ path: path.join(OUT, `state-${name}-pressed.png`), clip: { x: Math.max(0, b.x - 14), y: Math.max(0, b.y - 14), width: b.width + 28, height: b.height + 28 } });
    await page.mouse.move(5, 300); await page.mouse.up(); await page.waitForTimeout(250);
    await el.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(250);
    const focused = await page.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return { transform: c.transform, shadow: c.boxShadow, outline: `${c.outlineWidth} ${c.outlineStyle} offset ${c.outlineOffset}`, bg: c.backgroundColor, tag: e.tagName }; });
    await page.screenshot({ path: path.join(OUT, `state-${name}-focus.png`), clip: await clip(el, 18) });
    console.log(`     ${name}\n       rest    ${JSON.stringify(rest)}\n       hover   ${JSON.stringify(hover)}\n       pressed ${JSON.stringify(pressed)}\n       focus   ${JSON.stringify(focused)}`);
    return { rest, hover, pressed, focused };
  };
  const primary = await run('primary', page.locator('main a', { hasText: 'Plan on WhatsApp' }).first());
  note(/matrix\(1, 0, 0, 1, 3, 3\)/.test(primary.pressed.transform) && flat(primary.pressed.shadow), 'primary button pressed: moved 3px right and down, shadow gone');
  note(flat(primary.focused.shadow) && primary.focused.outline.startsWith('3px solid offset 3px'), `primary button focused: flat, ring ${primary.focused.outline}`);
  note(primary.hover.transform === primary.rest.transform && primary.hover.shadow === primary.rest.shadow && primary.hover.bg !== primary.rest.bg, 'primary button hover: colour only, no lift, no shadow change');
  const float = await run('floating', page.locator('a[aria-label^="Plan on WhatsApp"]'));
  note(/matrix\(1, 0, 0, 1, 3, 3\)/.test(float.pressed.transform) && flat(float.pressed.shadow), 'floating button pressed: moved 3px right and down, shadow gone');
  note(float.focused.outline.startsWith('3px solid offset 3px') && / 0px 0px 0px 9px/.test(float.focused.shadow), `floating button focused: ring ${float.focused.outline}, 9px pale halo`);
  await run('slider', page.locator('#hero-budget'), { thumbX: true });
  const quiet = await run('quiet', page.locator('main button', { hasText: 'Call me back' }).first());
  note(quiet.rest.shadow === 'none' && /matrix\(1, 0, 0, 1, 0, 1\)/.test(quiet.pressed.transform), 'quiet button: flat, pressed nudges 1px down');
  await page.keyboard.press('Escape');
  await page.context().close();

  const pop = await open(1440, 900, { first: true, dpr: 2 });
  const row = pop.locator('dialog[open] button[aria-pressed]').first();
  const b = await row.boundingBox();
  const st = () => row.evaluate((e) => { const c = getComputedStyle(e); return { transform: c.transform, shadow: c.boxShadow, bg: c.backgroundColor, outline: `${c.outlineWidth} ${c.outlineStyle} offset ${c.outlineOffset}` }; });
  const c = { x: b.x - 14, y: b.y - 14, width: b.width + 28, height: b.height + 28 };
  await pop.mouse.move(5, 5); await pop.waitForTimeout(250);
  const rest = await st(); await pop.screenshot({ path: path.join(OUT, 'state-option-rest.png'), clip: c });
  await pop.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pop.waitForTimeout(250);
  const hover = await st(); await pop.screenshot({ path: path.join(OUT, 'state-option-hover.png'), clip: c });
  await pop.mouse.down(); await pop.waitForTimeout(250);
  const pressed = await st(); await pop.screenshot({ path: path.join(OUT, 'state-option-pressed.png'), clip: c });
  await pop.mouse.move(5, 5); await pop.mouse.up(); await pop.waitForTimeout(250);
  await row.focus(); await pop.keyboard.press('Tab'); await pop.keyboard.press('Shift+Tab'); await pop.waitForTimeout(250);
  const focusedIs = await pop.evaluate(() => document.activeElement.textContent.trim().slice(0, 12));
  const focus = await st(); await pop.screenshot({ path: path.join(OUT, 'state-option-focus.png'), clip: { ...c, x: c.x - 4, y: c.y - 4, width: c.width + 8, height: c.height + 8 } });
  console.log(`     option row (focused: ${focusedIs})\n       rest    ${JSON.stringify(rest)}\n       hover   ${JSON.stringify(hover)}\n       pressed ${JSON.stringify(pressed)}\n       focus   ${JSON.stringify(focus)}`);
  note(/3px 3px 0px 0px/.test(rest.shadow) && /matrix\(1, 0, 0, 1, 3, 3\)/.test(pressed.transform) && flat(pressed.shadow), 'option row: 3px hard shadow at rest; pressed, it moves 3px into it');
  note(flat(focus.shadow) && focus.outline.startsWith('3px solid offset 3px'), `option row focused: flat, ring ${focus.outline}`);
  // the chosen row stays pressed: choose Solo, go back
  await row.click(); await pop.waitForTimeout(300);
  await pop.locator('dialog[open] button', { hasText: 'Back' }).click(); await pop.waitForTimeout(400);
  const chosen = await st();
  await pop.screenshot({ path: path.join(OUT, 'state-option-chosen.png'), clip: await (async () => { const d = await pop.locator('dialog[open]').boundingBox(); return { x: d.x - 10, y: d.y - 10, width: d.width + 26, height: d.height + 26 }; })() });
  note(/matrix\(1, 0, 0, 1, 3, 3\)/.test(chosen.transform) && chosen.shadow === 'none', `chosen option row stays pressed: ${JSON.stringify(chosen)}`);
  await pop.context().close();
}
{
  // reduced motion: the press still happens, without a transition
  const page = await open(1440, 900, { media: { reducedMotion: 'reduce' } });
  const el = page.locator('main a', { hasText: 'Plan on WhatsApp' }).first();
  const b = await el.boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down();
  await page.waitForTimeout(30);
  const r = await el.evaluate((e) => { const c = getComputedStyle(e); return { transform: c.transform, dur: c.transitionDuration }; });
  await page.mouse.move(5, 300); await page.mouse.up();
  note(/, 3, 3\)/.test(r.transform) && /^1e-05s|^0\.00001s/.test(r.dur), `reduced motion: pressed at once (${r.transform}), transition ${r.dur}`);
  await page.context().close();
}
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
await browser.close();
