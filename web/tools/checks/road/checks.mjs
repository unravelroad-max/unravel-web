// Behaviour checks for the road pages. Usage: BASE=http://127.0.0.1:8021 node checks.mjs [send]
// "send" also sends the waitlist form (made-up people only) and leaves test rows in private_leads/.
// One browser, closed at the end. Prints PASS/FAIL lines; exit code 1 if anything failed.
import { launch } from '../lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || 'http://127.0.0.1:8021';
const SEND = process.argv.includes('send');
const RATE = path.join(HERE, '../../../private_leads/ratelimit.json');
const PAGES = { home: '/?loader=off', meghalaya: '/trips/meghalaya/', thanks: '/thank-you/?ref=UR-2701-0042', 'thanks-empty': '/thank-you/', notfound: '/no-such-road/' };
let failed = 0;
const say = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await launch();

async function open(url, opts = {}, block) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text()); if (m.type() === 'warning') errors.warn = (errors.warn || 0) + 1; });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (block) await page.route(block, (r) => r.abort());
  await page.goto(BASE + url, { waitUntil: 'load' });
  return { ctx, page, errors };
}
const scrollThrough = async (page, step = 120, wait = 16) => {
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y < total; y += step) { await page.mouse.wheel(0, step); await page.waitForTimeout(wait); }
  await page.waitForTimeout(800);
};
/* Everything that could have been left hidden by a starting state. */
const hidden = (page) => page.evaluate(() => {
  const bad = [];
  document.querySelectorAll('main *, .rd-journey *, .rd-wl *').forEach((el) => {
    if (el.closest('dialog,[hidden],.ur-hp,.ur-chip input,[data-js],[data-nojs],template,.rd-live,.ur-visually-hidden,.rd-wide,.rd-narrow,.ur-done,#who-note,.ur-step:not(.is-current)')) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    if (+cs.opacity < 0.99 && !el.hasAttribute('opacity') && !el.closest('[opacity]')) bad.push(el.tagName + '.' + (el.getAttribute('class') || '') + ' opacity ' + cs.opacity);
    else if (cs.visibility === 'hidden' && !el.closest('[data-rd],.rd-parked,.rd-bend,.rd-lane,.rd-mid')) bad.push(el.tagName + '.' + (el.getAttribute('class') || '') + ' hidden');
  });
  return bad.slice(0, 6);
});
/* The static road: every piece showing, the stitched overlay not. */
const staticRoad = (page) => page.evaluate(() => {
  const pieces = [...document.querySelectorAll('.rd-journey [data-rd], .rd-art .rd-bed, .rd-map .rd-dots')];
  const shown = pieces.filter((el) => { const cs = getComputedStyle(el), r = el.getBoundingClientRect(); return cs.visibility === 'visible' && cs.display !== 'none' && r.height > 0 && (el.tagName !== 'path' || cs.strokeDasharray === 'none' || el.classList.contains('rd-dots')); });
  const live = [...document.querySelectorAll('.rd-live')].filter((el) => getComputedStyle(el).display !== 'none').length;
  return { pieces: pieces.length, shown: shown.length, live };
});

/* 1. Sideways scroll and console errors, motion on, every page at 320, 360 and 390 (after scrolling the whole page). */
for (const [name, url] of Object.entries(PAGES)) for (const w of [320, 360, 390]) {
  const { ctx, page, errors } = await open(url, { viewport: { width: w, height: w === 390 ? 844 : w === 360 ? 640 : 568 } });
  await page.waitForTimeout(2500);
  await scrollThrough(page);
  const side = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
  say(side <= 0, `sideways scroll ${name} ${w}`, side + 'px');
  say(!errors.length, `console errors ${name} ${w}`, errors.join(' | ') + (errors.warn ? ` (${errors.warn} warnings)` : ''));
  const left = await hidden(page);
  say(!left.length, `nothing left hidden after scrolling ${name} ${w}`, left.join(' | '));
  await ctx.close();
}

/* 2. Reduced motion, JavaScript off, anime.js blocked: all content shown, road drawn whole. */
const MODES = { 'reduced motion': [{ reducedMotion: 'reduce' }], 'JS off': [{ javaScriptEnabled: false }], 'anime blocked': [{}, '**/anime.v1.min.js*'] };
for (const [mode, [opts, block]] of Object.entries(MODES)) for (const [name, url] of Object.entries(PAGES)) {
  const { ctx, page, errors } = await open(url, opts, block);
  await page.waitForTimeout(1200);
  const left = await hidden(page), road = await staticRoad(page);
  say(!left.length, `${mode}: all content shown, ${name}`, left.join(' | '));
  if (road.pieces) say(road.shown === road.pieces && !road.live, `${mode}: road drawn whole, ${name}`, `${road.shown}/${road.pieces} pieces, ${road.live} live overlays`);
  const real = errors.filter((e) => !(block && /ERR_FAILED|Failed to load resource/.test(e)));
  say(!real.length, `${mode}: console errors, ${name}`, real.join(' | '));
  if (name === 'home' || name === 'meghalaya') await page.screenshot({ path: path.join(HERE, 'shots', `mode-${mode.replace(/ /g, '-')}-${name}.png`), fullPage: true });
  await ctx.close();
}

/* 3. Home: the road never climbs (the scroll-to-road sum needs that), and the vehicle keeps to the reading line. */
for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1440, 900], [1920, 1080]]) {
  const { ctx, page } = await open(PAGES.home, { viewport: { width: w, height: h } });
  await page.waitForTimeout(2500);
  const up = await page.evaluate(() => { const p = document.querySelector('.rd-ghost'), n = p.getTotalLength(); let worst = 0, last = -1e9; for (let i = 0; i <= n; i += 2) { const y = p.getPointAtLength(i).y; worst = Math.max(worst, last - y); last = Math.max(last, y); } return worst; });
  say(up < 0.6, `road never climbs ${w}`, up.toFixed(2) + 'px');
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await page.evaluate((y) => scrollTo(0, y), Math.round(total * 0.45));
  await page.waitForTimeout(1800);
  // R6: beside a stop's mark the vehicle waits a little off the line, so the line is read from its group, not its picture
  const at = await page.evaluate(() => document.querySelector('.rd-live--car > g').getScreenCTM().f / innerHeight);
  say(Math.abs(at - 0.55) < 0.03, `vehicle rides the 55% line ${w}`, (at * 100).toFixed(1) + '%');
  await ctx.close();
}

/* 3b. The window changes size mid-page: the road is measured again and the vehicle is back on its line. */
{
  const { ctx, page, errors } = await open(PAGES.home, { viewport: { width: 1440, height: 900 } });
  await page.waitForTimeout(2500);
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(1200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, 2000));
  await page.waitForTimeout(1800);
  const r = await page.evaluate(() => { const g = document.querySelector('.rd-live--car > g'), c = g.getBoundingClientRect(), lane = [...document.querySelectorAll('.rd-lane')].map((l) => l.getBoundingClientRect()).find((b) => b.top < innerHeight * 0.55 && b.bottom > innerHeight * 0.55); return { at: g.getScreenCTM().f / innerHeight, off: lane ? Math.abs(c.left + c.width / 2 - lane.left - lane.width / 2) : -1, spans: document.querySelectorAll('.rd-span').length }; });
  say(Math.abs(r.at - 0.55) < 0.03 && r.off >= 0 && r.off < 1.5 && !errors.length, 'after resizing 1440 to 390 the vehicle is on the road and on its line', `${(r.at * 100).toFixed(1)}% down, ${r.off.toFixed(1)}px off the lane centre ${errors.join(' | ')}`);
  await ctx.close();
}
/* 3c. A slow first visit (site.js arrives 1.5 s late, after the first paint): what was already seen is not hidden and replayed. */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route('**/site.js*', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); r.continue(); });
  await page.addInitScript(() => { window.__low = 1; const look = () => { document.querySelectorAll('.rd-ridge,.rd-sun,.rd-hero h1,.rd-parked,.rd-live--car image').forEach((el) => { if (el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') window.__low = Math.min(window.__low, +getComputedStyle(el).opacity); }); requestAnimationFrame(look); }; requestAnimationFrame(look); });
  await page.goto(BASE + PAGES.home, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => ({ painted: window.UR && UR.painted, low: window.__low, on: document.documentElement.classList.contains('rd-on') }));
  say(r.painted && r.on && r.low > 0.99, 'slow first visit: the hero that was already painted is never hidden again', `painted ${r.painted}, lowest opacity seen ${r.low}`);
  await ctx.close();
}

/* 4. Frame rate while scrolling with the CPU slowed 4x; which properties move; nothing still moving after 5 s. */
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const { ctx, page } = await open(PAGES.home, { viewport: { width: w, height: h } });
  await page.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    window.__t = []; window.__props = new Set(); window.__run = true;
    const tick = (t) => { window.__t.push(t); if (window.__run) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    new MutationObserver((list) => list.forEach((m) => {
      if (m.attributeName === 'style') (m.target.getAttribute('style') || '').split(';').forEach((d) => { const k = d.split(':')[0].trim(); if (k) window.__props.add(/^(transform|opacity)$/.test(k) ? k : k + ' on ' + m.target.tagName.toLowerCase() + '.' + (m.target.getAttribute('class') || m.target.id || '')); });
      else window.__props.add('@' + m.attributeName);
    })).observe(document.documentElement, { attributes: true, subtree: true });
    document.addEventListener('transitionrun', (e) => window.__props.add('transition:' + e.propertyName), true);
  });
  await scrollThrough(page, 60, 16);
  const r = await page.evaluate(() => { window.__run = false; const t = window.__t, d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); return { frames: d.length, fps: 1000 * d.length / (t[t.length - 1] - t[0]), p95: d[Math.floor(d.length * 0.95)], worst: d[d.length - 1], over33: d.filter((x) => x > 34).length, props: [...window.__props] }; });
  say(r.fps >= 50, `frame rate while scrolling, CPU 4x slower, ${w}`, `${r.fps.toFixed(1)} fps over ${r.frames} frames, 95th percentile frame ${r.p95.toFixed(1)} ms, worst ${r.worst.toFixed(1)} ms, ${r.over33} frames over 34 ms`);
  // 'height on div.' is anime.js's own one-off probe for the large viewport height (a 100lvh div it adds and removes), not an animated property
  const layout = r.props.filter((p) => p !== 'height on div.' && !/^(transform|opacity|stroke-dasharray|stroke-dashoffset|stroke-linecap|@stroke-dashoffset|@class|@draw|@data-|@aria-|@stroke-dasharray|@pathLength|@hidden|@inert|transition:(transform|opacity|background-color|color|border-color|box-shadow|visibility|stroke-dashoffset))/.test(p));
  say(!layout.length, `only transform, opacity and stroke dashes move, ${w}`, layout.length ? layout.join(', ') : r.props.join(', '));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(5200);
  const still = await page.evaluate(() => new Promise((done) => { let n = 0; const o = new MutationObserver((l) => { n += l.length; }); o.observe(document.documentElement, { attributes: true, subtree: true }); setTimeout(() => { o.disconnect(); done({ n, css: document.getAnimations().filter((a) => a.playState === 'running').length }); }, 1500); }));
  say(!still.n && !still.css, `nothing still moving 5 s after the last scroll, ${w}`, `${still.n} style changes, ${still.css} running CSS animations`);
  await ctx.close();
}
for (const name of ['meghalaya', 'thanks', 'notfound']) {
  const { ctx, page } = await open(PAGES[name]);
  await scrollThrough(page);
  await page.waitForTimeout(5200);
  const still = await page.evaluate(() => new Promise((done) => { let n = 0; const o = new MutationObserver((l) => { n += l.length; }); o.observe(document.documentElement, { attributes: true, subtree: true }); setTimeout(() => { o.disconnect(); done({ n, css: document.getAnimations().filter((a) => a.playState === 'running').length }); }, 1500); }));
  say(!still.n && !still.css, `nothing still moving after 5 s, ${name}`, `${still.n} style changes, ${still.css} running CSS animations`);
  await ctx.close();
}

/* 5. Keyboard: Tab reaches every link, button and field, and each shows a focus ring. */
for (const [name, url] of Object.entries(PAGES)) {
  const { ctx, page } = await open(url, { viewport: { width: 1440, height: 900 } });
  await page.waitForTimeout(2000);
  const want = await page.evaluate(() => [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea')].filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('dialog:not([open]),[inert]')).length);
  const seen = new Set(), noRing = [], off = [];
  for (let i = 0; i < want + 30; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (!el.dataset.k) el.dataset.k = Math.random().toString(36).slice(2);
      const ring = (n) => { const cs = getComputedStyle(n); return (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== 'none'; };
      const r = el.getBoundingClientRect();
      const group = el.type === 'radio' && el.name ? [...document.querySelectorAll(`input[name="${el.name}"]`)].filter((x) => x.form === el.form).length : 1;
      return { k: el.dataset.k, group, label: (el.tagName + ' ' + (el.textContent || el.name || el.id || '').trim().slice(0, 30)), ring: ring(el) || (el.closest('label') && ring(el.closest('label'))) || (el.parentElement && ring(el.parentElement)), on: r.bottom > 0 && r.top < innerHeight };
    });
    if (!f) continue;
    if (seen.has(f.k)) break;
    seen.add(f.k); seen.extra = (seen.extra || 0) + f.group - 1;
    if (!f.ring) noRing.push(f.label);
    if (!f.on) off.push(f.label);
  }
  const reached = seen.size + (seen.extra || 0);
  say(reached >= want, `keyboard reaches every control, ${name}`, `${reached} of ${want} (radio groups count once per group by Tab)`);
  say(!noRing.length, `visible focus on every control, ${name}`, noRing.slice(0, 5).join(' | '));
  say(!off.length, `focused control is on screen, ${name}`, off.slice(0, 5).join(' | '));
  await ctx.close();
}

/* 6. Home: the "Who's travelling?" chips, the quote sheet, and the first phone screen. */
{
  const { ctx, page, errors } = await open(PAGES.home, { viewport: { width: 360, height: 640 } });
  await page.waitForTimeout(2500);
  const first = await page.evaluate(() => ['.rd-hero h1', '.rd-hero .ur-lede', '.rd-hero .ur-btn--primary', '.rd-hero .ur-wa-link'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  say(first.every(Boolean), 'first phone screen 360x640 shows headline, line, Get my quote and Chat on WhatsApp', first.join(','));
  const visible = () => page.evaluate(() => [...document.querySelectorAll('.rd-stops .rd-trip h3')].filter((el) => el.getClientRects().length).map((el) => el.textContent.trim()));
  await page.locator('#who-couple').check({ force: true });
  const couples = await visible();
  await page.locator('#who-couple').uncheck({ force: true });
  await page.locator('#who-group').check({ force: true });
  const groups = await visible();
  await page.locator('#who-group').uncheck({ force: true });
  await page.locator('[data-rd-wf]').click(); // R2: a button that opens the note, not a chip that looks like a filter
  const note = await page.evaluate(() => document.querySelector('#who-note').getClientRects().length > 0);
  say(couples.length === 3 && groups.length === 2 && note, 'chips filter the trips', `couples: ${couples.join(', ')}; groups: ${groups.join(', ')}; women-first note shown: ${note}`);
  await page.locator('[data-rd-wf]').click();
  await page.locator('.rd-trip [data-quote-open]').first().click();
  await page.waitForTimeout(900);
  say(await page.evaluate(() => !!document.querySelector('dialog[open]')), 'Get my quote opens the quote sheet');
  say(!errors.length, 'console errors, home interactions', errors.join(' | '));
  await ctx.close();
}

/* 7. Home with the tunnel intro (fresh session, no ?loader=off): left to end, and skipped with Escape.
   R1: from the moment the cover starts to leave, the hero scene is already in its final state: nothing hidden,
   nothing fading, nothing moving. Watched on every frame from then until 1.5 s after the page is given back. */
for (const how of ['plays to the end', 'skipped with Escape']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => {
    const w = window; w.__r1 = { frames: 0, low: 1, moved: 0, waiting: 0, first: null, ended: 0 };
    const look = () => {
      const html = document.documentElement, state = html.getAttribute('data-intro');
      if ((state === 'out' || state === null) && document.querySelector('.rd-scene')) {
        const parts = [...document.querySelectorAll('.rd-ridge,.rd-sun,.rd-stars circle,.rd-scene .rd-bed,.rd-scene .rd-mid')];
        const car = [...document.querySelectorAll('.rd-parked,.rd-live--car image')].filter((el) => getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length);
        const low = Math.min(...parts.concat(car).map((el) => +getComputedStyle(el).opacity), car.length ? 1 : 0);
        const moved = parts.filter((el) => getComputedStyle(el).transform !== 'none').length;
        const undrawn = [...document.querySelectorAll('.rd-scene .rd-bed:not([data-rd])')].filter((el) => getComputedStyle(el).strokeDasharray !== 'none').length;
        if (!w.__r1.first) w.__r1.first = { state, low, moved, undrawn, waiting: html.classList.contains('rd-intro') };
        w.__r1.frames++; w.__r1.low = Math.min(w.__r1.low, low); w.__r1.moved += moved + undrawn; w.__r1.waiting += html.classList.contains('rd-intro') ? 1 : 0;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    document.addEventListener('ur:intro-end', () => { w.__r1.ended = performance.now(); });
  });
  await page.goto(BASE + '/', { waitUntil: 'load' });
  const covered = await page.evaluate(() => document.documentElement.hasAttribute('data-intro'));
  if (how !== 'plays to the end') { await page.waitForTimeout(900); await page.keyboard.press('Escape'); }
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 15000 }).catch(() => {});
  const gone = await page.evaluate(() => !document.documentElement.hasAttribute('data-intro'));
  for (let i = 0; i < 4; i++) { await page.screenshot({ path: path.join(HERE, 'shots', `intro-${how.split(' ')[0]}-after-${i}.png`) }); await page.waitForTimeout(100); }
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ ...window.__r1, on: document.documentElement.classList.contains('rd-on'), h1: document.querySelector('.rd-hero h1').getBoundingClientRect().top }));
  say(covered && gone, `intro ${how}: it covered the page, then gave it back`, `covered ${covered}, gone ${gone}`);
  say(r.on && r.frames > 20 && r.first && r.first.low > 0.99 && !r.first.moved && !r.first.undrawn && !r.first.waiting, `R1 intro ${how}: hero scene in its final state at the first frame the cover starts to leave`, JSON.stringify(r.first));
  say(r.low > 0.99 && !r.moved && !r.waiting && r.h1 > 0, `R1 intro ${how}: no fade and no settle afterwards`, `${r.frames} frames watched, lowest opacity ${r.low}, frames with a part moving or undrawn ${r.moved}, frames waiting ${r.waiting}`);
  say(!errors.length, `intro ${how}: console errors`, errors.join(' | '));
  await ctx.close();
}
/* 7b. No intro (a second visit in the session): the settle still plays, and ends whole. */
{
  const { ctx, page } = await open(PAGES.home);
  const early = await page.evaluate(() => document.documentElement.classList.contains('rd-intro'));
  await page.waitForTimeout(3500);
  const end = await page.evaluate(() => ({ intro: document.documentElement.classList.contains('rd-intro'), parts: [...document.querySelectorAll('.rd-ridge,.rd-sun,.rd-stars circle,.rd-live--car image')].filter((el) => +getComputedStyle(el).opacity < 0.99).length }));
  say(early && !end.intro && !end.parts, 'R1 no intro: the hero scene settles once and ends whole', `settling at load ${early}, still settling ${end.intro}, parts not shown ${end.parts}`);
  await ctx.close();
}

/* 8. The waitlist form really sends (made-up people; 3 s wait; rate limit file reset before each). */
if (SEND) {
  const people = { 'motion on': ['Test Roadcheck One', '9000000101'], 'reduced motion': ['Test Roadcheck Two', '9000000102'], 'JS off': ['Test Roadcheck Three', '9000000103'], 'anime blocked': ['Test Roadcheck Four', '9000000104'] };
  for (const [mode, [who, number]] of Object.entries(people)) {
    fs.writeFileSync(RATE, '{}');
    const [opts, block] = MODES[mode] || [{}];
    const { ctx, page, errors } = await open(PAGES.meghalaya, opts, block);
    await page.waitForTimeout(3200);
    const form = page.locator('#waitlist-form');
    await form.locator('[name=preferred_month][value=mar]').check({ force: true });
    await form.locator('[name=party][value=couple]').check({ force: true });
    await form.locator('[name=name]').fill(who);
    await form.locator('[name=wa_number], [name=whatsapp], input[type=tel]').first().fill(number);
    await form.locator('[name=consent]').check({ force: true });
    await form.locator('button[type=submit]').click();
    await page.waitForTimeout(2500);
    const out = await page.evaluate(() => ({ url: location.pathname + location.search, text: (document.querySelector('.ur-done:not([hidden])') || document.querySelector('main') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 160) }));
    const ok = /UR-\d{4}-[0-9A-Z]{4,12}/.test(out.url + ' ' + out.text);
    say(ok, `waitlist form sends, ${mode}`, `${out.url} :: ${out.text}`);
    const real = errors.filter((e) => !(block && /ERR_FAILED|Failed to load resource/.test(e)));
    say(!real.length, `waitlist form console errors, ${mode}`, real.join(' | '));
    await page.screenshot({ path: path.join(HERE, 'shots', `send-${mode.replace(/ /g, '-')}.png`) });
    await ctx.close();
  }
  fs.writeFileSync(RATE, '{}');
}

/* 9. The review fixes (design/REVIEW-FIXES.md, section R), one check or more per item. */
const rect = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((el) => el.getClientRects().length).map((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, text: el.textContent.replace(/\s+/g, ' ').trim() }; }), sel);
{ // R2, R3, R4, R5, R10 on the home page
  const { ctx, page, errors } = await open(PAGES.home);
  await page.waitForTimeout(1500);
  const status = () => page.evaluate(() => { const el = document.querySelector('.rd-status'); return el.getAttribute('role') + ': ' + el.textContent; });
  await page.locator('#who-couple').check({ force: true });
  const s1 = await status();
  await page.locator('#who-group').check({ force: true });
  const s2 = await status();
  await page.locator('#who-couple').uncheck({ force: true });
  const s3 = await status();
  await page.locator('#who-group').uncheck({ force: true });
  say(s1 === 'status: Showing 2 of 3 trips.' && s2 === 'status: Showing 3 of 3 trips.' && s3 === 'status: Showing 1 of 3 trips.', 'R2 the filter says its result through role=status', [s1, s2, s3].join(' / '));
  const wf = () => page.evaluate(() => { const b = document.querySelector('[data-rd-wf]'), n = document.getElementById(b.getAttribute('aria-controls')), cs = getComputedStyle(b.querySelector('span')); return { tag: b.tagName, type: b.type, open: b.getAttribute('aria-expanded'), note: n.getClientRects().length > 0, mark: !!b.querySelector('i[aria-hidden=true]'), bg: cs.backgroundColor, stripe: getComputedStyle(n).borderLeftWidth !== getComputedStyle(n).borderRightWidth }; });
  const w0 = await wf();
  await page.locator('[data-rd-wf]').focus();
  await page.keyboard.press('Enter');
  const w1 = await wf();
  await page.keyboard.press('Space');
  const w2 = await wf();
  say(w0.tag === 'BUTTON' && w0.type === 'button' && w0.mark && w0.open === 'false' && !w0.note && w1.open === 'true' && w1.note && w2.open === 'false' && !w2.note, 'R2 Women-first is a button with aria-expanded that opens and closes its note (keyboard)', JSON.stringify([w0.open, w0.note, w1.open, w1.note, w2.open, w2.note]));
  say(w1.bg === w0.bg && !w1.stripe, 'R2 Women-first is never filled like an active filter; its note has no stripe', `closed ${w0.bg}, open ${w1.bg}`);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.rd-stops [data-who]')].map((li) => ({ who: li.dataset.who, btn: li.querySelector('.ur-btn').textContent.replace(/\s+/g, ' ').trim(), meta: li.querySelector('.rd-meta').innerText.replace(/\s+/g, ' ') })));
  say(rows.length === 3 && rows.every((r) => /^Get my quote for /.test(r.btn)) && rows.filter((r) => /Groups of 8–10 · ages 18–35/.test(r.meta)).map((r) => r.who).join() === 'group', 'R3 trip rows say "Get my quote for {trip}"; the small-group trip says its group size and ages', rows.map((r) => r.btn + ' [' + r.meta + ']').join(' | '));
  const head = await page.evaluate(() => document.querySelector('.rd-trips .rd-head').innerText);
  say(/Price on request\. It depends on your dates and stay; the quote is free\./.test(head) && !/we quote for your exact dates/.test(head), 'R3 one price line under the trips heading');
  const steps = await page.evaluate(() => ({ titles: [...document.querySelectorAll('.rd-step h3')].map((h) => h.textContent.trim()), whys: [...document.querySelectorAll('.rd-whys li')].map((l) => l.textContent.trim()), after: !!document.querySelector('.rd-how ol.rd-stops + .rd-whys'), paired: document.querySelectorAll('.rd-step .rd-why, .rd-key').length }));
  const how = await ctx.newPage();
  await how.goto(BASE + '/how-it-works/', { waitUntil: 'domcontentloaded' });
  const real = await how.evaluate(() => [...document.querySelectorAll('.ps-step__title')].map((h) => h.textContent.trim()));
  await how.close();
  say(real.length === 4 && JSON.stringify(real) === JSON.stringify(steps.titles), 'R4 the step titles are those of /how-it-works/, exactly', steps.titles.join(' | '));
  say(steps.whys.length === 4 && steps.after && !steps.paired, 'R4 the four reasons are their own list after the steps; no step is paired with a reason', steps.whys.join(' | '));
  const adi = await page.evaluate(() => { const s = document.querySelector('.rd-photo'); return { label: s.getAttribute('aria-label'), text: s.textContent.trim(), block: document.querySelector('#founder').innerText.replace(/\s+/g, ' ') }; });
  say(adi.label === 'Photo of adi, not added yet' && adi.text === 'Photo of adi: not added yet', 'R5 the stand-in wording', `${adi.label} / ${adi.text}`);
  say(adi.block.includes('We’re new. First departures are from February 2027, so there are no reviews yet. What protects you: you pay only to the business account, you get a numbered invoice, and your voucher comes within 2 hours of confirmation or you get a full refund.'), 'R5 the "We’re new" lines follow the founder block');
  const end = await page.evaluate(() => { const c = document.querySelectorAll('.ur-closing'), e = document.querySelector('.rd-end').getBoundingClientRect(), p = document.querySelector('.rd-ghost'), last = p.getPointAtLength(p.getTotalLength()), j = document.querySelector('.rd-journey').getBoundingClientRect(); return { bands: c.length, h: c[0] && c[0].querySelector('h2').textContent, old: document.querySelectorAll('.rd-end h2, .rd-end a').length, seam: c[0] ? Math.abs(c[0].getBoundingClientRect().top - e.bottom) : -1, navy: getComputedStyle(document.querySelector('.rd-end')).backgroundColor === getComputedStyle(c[0]).backgroundColor, roadEndsIn: last.y + j.top > e.top && last.y + j.top < e.bottom }; });
  say(end.bands === 1 && end.h === 'Not seeing your trip?' && !end.old, 'R10 home uses the shared closing band, once; the hand-built one is gone', JSON.stringify(end));
  say(end.seam < 1 && end.navy && end.roadEndsIn, 'R10 the road still ends at the band (in the same navy, touching it)', `seam ${end.seam}px, road ends inside the navy ${end.roadEndsIn}`);
  say(!errors.length, 'console errors, review-fix checks on home', errors.join(' | '));
  await ctx.close();
}
/* R6: the vehicle never rests on a stop's mark (390 px), and the marks keep 8 px from the screen edge. */
{
  const { ctx, page } = await open(PAGES.home);
  await page.waitForTimeout(2500);
  const marks = await page.evaluate(() => [...document.querySelectorAll('.rd-journey .rd-dot:not(.rd-dot--soon)')].filter((el) => el.getClientRects().length).map((el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2 + scrollY); }));
  let worst = 1e9, where = '', n = 0;
  for (const y of marks) for (const off of [-34, -14, -3, 0, 3, 14, 34]) {
    const to = Math.round(y + off - 844 * 0.55);
    if (to < 0) continue;
    await page.evaluate((v) => scrollTo(0, v), to);
    await page.waitForTimeout(1100); // the scroll smoothing and the hop are both over
    const gap = await page.evaluate(() => { const c = document.querySelector('.rd-live--car image').getBoundingClientRect(); return Math.min(...[...document.querySelectorAll('.rd-journey .rd-dot.is-on:not(.rd-dot--soon)')].map((el) => { const d = el.getBoundingClientRect(); return (c.right < d.left || d.right < c.left) ? 999 : Math.max(d.top - c.bottom, c.top - d.bottom); })); });
    n++;
    if (gap < worst) { worst = gap; where = `mark at ${y}, line ${off} px from it`; }
  }
  say(n > 30 && worst >= 2, 'R6 no stop mark under the vehicle at rest, 390 px', `${n} resting places beside ${marks.length} marks; nearest the vehicle comes to a mark: ${worst.toFixed(1)} px (${where})`);
  await ctx.close();
  for (const w of [320, 360, 390]) {
    const { ctx, page } = await open(PAGES.home, { viewport: { width: w, height: 700 } });
    await page.waitForTimeout(1500);
    await scrollThrough(page, 240, 8);
    const d = await rect(page, '.rd-journey .rd-dot');
    const min = Math.min(...d.map((r) => Math.min(r.l, w - r.r)));
    say(d.length >= 9 && min > 7.95, `R6 stop marks at least 8 px from the screen edge, ${w}`, `${d.length} marks, nearest ${min.toFixed(1)} px`);
    await ctx.close();
  }
}
/* R7: at 1440 the headline breaks after "road", and the two stretches of empty road are about half what they were (358 px). */
{
  const { ctx, page } = await open(PAGES.home, { viewport: { width: 1440, height: 900 } });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => {
    const Y = (s, e) => document.querySelector(s).getBoundingClientRect()[e] + scrollY;
    const spans = [...document.querySelectorAll('.rd-hero h1 .rd-line')].map((el) => ({ text: el.textContent.trim(), rows: new Set([...el.getClientRects()].map((r) => Math.round(r.top))).size, top: el.getBoundingClientRect().top }));
    return { lines: spans.length === 2 && spans.every((s) => s.rows === 1) && spans[1].top > spans[0].top + 20 ? spans.map((s) => s.text) : ['not two lines: ' + JSON.stringify(spans)], gap1: document.querySelector('#bunny') ? Math.max(Y('.bn-line', 'top') - Y('.rd-soon', 'bottom'), Y('#how-h', 'top') - Y('.bn-home img', 'bottom')) : Y('#how-h', 'top') - Y('.rd-soon', 'bottom') /* Bunny, when switched on, stands in this stretch */, gap2: Y('#adi-h', 'top') - Y('.rd-whys', 'bottom') };
  });
  say(r.lines.join(' / ') === 'Where every road / tells a story.', 'R7 headline at 1440 breaks as "Where every road / tells a story."', r.lines.join(' / '));
  say(r.gap1 <= 215 && r.gap2 <= 215, 'R7 the two empty stretches of road at 1440 are 60% or less of the old 358 px', `after the Meghalaya card ${Math.round(r.gap1)} px, after How it works ${Math.round(r.gap2)} px (half would be 179)`);
  await ctx.close();
}
/* R8: the Meghalaya page. */
{
  for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1440, 900]]) {
    const { ctx, page } = await open(PAGES.meghalaya, { viewport: { width: w, height: h } });
    await page.waitForTimeout(1200);
    const car = (await rect(page, '.rd-map__car'))[0];
    say(car && car.t >= h, `R8 the route's vehicle starts below the first screen, ${w}x${h}`, car ? `its top is at ${Math.round(car.t)} px` : 'no vehicle');
    await ctx.close();
  }
  const { ctx, page } = await open(PAGES.meghalaya, { viewport: { width: 320, height: 568 } });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector('.rd-map').scrollIntoView());
  await page.waitForTimeout(2500);
  const names = await rect(page, '.rd-map li');
  say(names.length === 4 && names.every((r) => r.l >= 0 && r.r <= 320), 'R8 at 320 px no place name on the route is cut', names.map((r) => `${r.text} ${Math.round(r.l)}..${Math.round(r.r)}`).join(' | '));
  say(names.some((r) => r.text === 'Shnongpat / Dawki'), 'R8 the spelling "Shnongpat" is unchanged');
  const art = await page.evaluate(() => { const b = document.querySelector('.rd-wl__hero .rd-coming'), cs = b && getComputedStyle(b), navy = getComputedStyle(document.querySelector('.rd-wl')).backgroundColor; return { badge: b && b.textContent, fill: cs && cs.backgroundColor, border: cs && cs.borderTopStyle + ' ' + cs.borderTopWidth, navy, soft: document.querySelectorAll('.rd-mist [filter].rd-f-mist').length, old: document.querySelectorAll('.rd-wl__hero .ur-badge--soon').length }; });
  say(art.badge === 'Coming Feb–Mar 2027' && /rgba\(0, 0, 0, 0\)|transparent/.test(art.fill) && /^solid 1/.test(art.border) && !art.old, 'R8 "Coming Feb–Mar 2027" is an outline badge on navy', JSON.stringify(art));
  say(art.soft >= 3, 'R8 the mist is drawn as soft-edged bands (blurred shapes), not bars', `${art.soft} blurred mist layers`);
  const band = await page.evaluate(() => { const c = document.querySelectorAll('.ur-closing'); return { n: c.length, h: c[0] && c[0].querySelector('h2').textContent }; });
  say(band.n === 1 && band.h === 'Somewhere else in mind?', 'R10 the Meghalaya page uses the shared closing band with its own heading', JSON.stringify(band));
  await ctx.close();
}
/* R9: thank-you titles, versioned car URLs, and buttons that wrap when text is twice the size. */
{
  const titles = {};
  for (const name of ['thanks', 'thanks-empty']) { const { ctx, page } = await open(PAGES[name]); titles[name] = await page.title(); await ctx.close(); }
  say(titles['thanks-empty'] === 'Nothing was sent | Unraveled Road' && titles.thanks === 'Request received | Unraveled Road', 'R9 /thank-you/ with no reference is titled "Nothing was sent"', JSON.stringify(titles));
  const cars = [];
  for (const name of ['home', 'meghalaya', 'thanks', 'notfound']) {
    const { ctx, page } = await open(PAGES[name], { javaScriptEnabled: false });
    cars.push(...await page.evaluate(() => [...document.querySelectorAll('img[src*="car.svg"], image')].map((el) => el.getAttribute('src') || el.getAttribute('href'))));
    await ctx.close();
  }
  say(cars.length === 4 && cars.every((u) => /^\/assets\/img\/road\/car\.svg\?v=[0-9a-z]+$/.test(u)), 'R9 every car.svg URL is printed through ur_asset()', cars.join(' | '));
  for (const w of [320, 390]) {
    const { ctx, page } = await open(PAGES.home, { viewport: { width: w, height: 844 } });
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(1500);
    await scrollThrough(page, 400, 8);
    const out = (await rect(page, '.rd-journey .ur-btn')).filter((r) => r.r > w + 0.5 || r.l < 0);
    // sideways scroll is asked of 390 only: at 320 with text doubled the shared footer's links are 38 px too wide (reported, not ours)
    const side = w === 320 ? 0 : await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    say(!out.length && side <= 0, `R9 with text at 200% no button on the home road runs off a ${w} px screen`, out.map((r) => `${r.text} ${Math.round(r.l)}..${Math.round(r.r)}`).join(' | ') + ` sideways ${side}px`);
    await ctx.close();
  }
}

/* One yellow action per screen on the Meghalaya page at desktop sizes up to 900 px tall: the form's button and the closing band's are further apart than the screen below the sticky header. */
for (const [w, h] of [[1440, 900], [1280, 800], [1366, 768], [1024, 768]]) {
  const { ctx, page } = await open(PAGES.meghalaya, { viewport: { width: w, height: h } });
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const yellow = getComputedStyle(document.querySelector('.rd-wl__hero .ur-btn--primary')).backgroundColor;
    const tops = [...document.querySelectorAll('main a,main button')].filter((el) => el.getClientRects().length && getComputedStyle(el).backgroundColor === yellow).map((el) => el.getBoundingClientRect());
    return { n: tops.length, gap: Math.min(...tops.slice(1).map((t, i) => t.top - tops[i].bottom)), see: innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ur-header-h')) || 0) };
  });
  say(r.n === 3 && r.gap >= r.see, `Meghalaya: no two yellow buttons on one screen, ${w}x${h}`, JSON.stringify(r));
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
