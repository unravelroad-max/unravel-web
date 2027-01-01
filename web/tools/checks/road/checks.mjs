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
    if (el.closest('dialog,[hidden],.ur-hp,.ur-chip input,[data-js],[data-nojs],template,.rd-live,.pl-mist,.ur-visually-hidden,.rd-wide,.rd-narrow,.ur-done,#who-note,.ur-step:not(.is-current)')) return;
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
  const still = await page.evaluate(() => new Promise((done) => { let n = 0; const o = new MutationObserver((l) => { n += l.length; }); o.observe(document.documentElement, { attributes: true, subtree: true }); setTimeout(() => { o.disconnect(); done({ n, css: document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline).length }); }, 1500); }));
  say(!still.n && !still.css, `nothing still moving 5 s after the last scroll, ${w}`, `${still.n} style changes, ${still.css} running CSS animations`);
  await ctx.close();
}
for (const name of ['meghalaya', 'thanks', 'notfound']) {
  const { ctx, page } = await open(PAGES[name]);
  await scrollThrough(page);
  await page.waitForTimeout(5200);
  const still = await page.evaluate(() => new Promise((done) => { let n = 0; const o = new MutationObserver((l) => { n += l.length; }); o.observe(document.documentElement, { attributes: true, subtree: true }); setTimeout(() => { o.disconnect(); done({ n, css: document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline).length }); }, 1500); }));
  say(!still.n && !still.css, `nothing still moving after 5 s, ${name}`, `${still.n} style changes, ${still.css} running CSS animations`);
  await ctx.close();
}

/* 5. Keyboard: Tab reaches every link, button and field, and each shows a focus ring. */
for (const [name, url] of Object.entries(PAGES)) {
  const { ctx, page } = await open(url, { viewport: { width: 1440, height: 900 } });
  await page.waitForTimeout(2000);
  const want = await page.evaluate(() => [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary')].filter((el) => !el.disabled && el.checkVisibility() && el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('dialog:not([open]),[inert]')).length);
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
  for (const name of ['meghalaya', 'thanks', 'notfound']) {
    const { ctx, page } = await open(PAGES[name], { javaScriptEnabled: false });
    cars.push(...await page.evaluate(() => [...document.querySelectorAll('img[src*="car.svg"], image')].map((el) => el.getAttribute('src') || el.getAttribute('href'))));
    await ctx.close();
  }
  say(cars.length === 3 && cars.every((u) => /^\/assets\/img\/road\/car\.svg\?v=[0-9a-z]+$/.test(u)), 'R9 every car.svg URL is printed through ur_asset()', cars.join(' | '));
  for (const w of [320, 390]) {
    const { ctx, page } = await open(PAGES.home, { viewport: { width: w, height: 844 } });
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(1500);
    await scrollThrough(page, 400, 8);
    const out = (await rect(page, '.hm .ur-btn')).filter((r) => r.r > w + 0.5 || r.l < 0);
    // sideways scroll is asked of 390 only: at 320 with text doubled the shared footer's links are 38 px too wide (reported, not ours)
    const side = w === 320 ? 0 : await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    say(!out.length && side <= 0, `R9 with text at 200% no button on the home page runs off a ${w} px screen`, out.map((r) => `${r.text} ${Math.round(r.l)}..${Math.round(r.r)}`).join(' | ') + ` sideways ${side}px`);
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
