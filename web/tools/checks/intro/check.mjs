// Behaviour of the intro on a page that opts in. Server must be up (BASE, default http://127.0.0.1:8024).
//   node tools/checks/intro/check.mjs
// One browser at a time; each is closed before the next opens. Takes about a minute.
import path from 'node:path';
import { chromium, HERE } from '../lib.mjs';

const BASE = process.env.BASE || 'http://127.0.0.1:8024';
const shot = (name) => path.join(HERE, 'intro', 'shots', name + '.png');
let failed = 0;
const ok = (pass, what, detail = '') => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${detail ? '  [' + detail + ']' : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Recorded in every page before its own scripts: each change of html[data-intro], the end event, layout shifts.
const recorder = () => {
  window.__log = [];
  window.__cls = 0;
  new MutationObserver((list) => list.forEach((m) => m.target === document.documentElement && window.__log.push(m.attributeName === 'data-intro-name'
    ? ['name', Math.round(performance.now()), document.fonts.check('600 14px "Anek Latin"') && [...document.fonts].some((f) => f.family.includes('Anek') && f.status === 'loaded')]
    : [m.target.getAttribute('data-intro'), Math.round(performance.now())]))).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-intro', 'data-intro-name'] });
  document.addEventListener('ur:intro-end', () => window.__log.push(['end-event', Math.round(performance.now())]));
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
};
const state = () => {
  const h = document.documentElement, o = document.getElementById('ur-intro'), cs = o && getComputedStyle(o);
  const pts = [[5, 5], [innerWidth - 5, 5], [innerWidth / 2, innerHeight / 2], [5, innerHeight - 5], [innerWidth - 5, innerHeight - 5]];
  const a = document.activeElement;
  return {
    attr: h.getAttribute('data-intro'),
    overlay: !!o,
    shown: !!o && cs.display !== 'none' && cs.visibility !== 'hidden',
    covers: !!o && pts.every(([x, y]) => o.contains(document.elementFromPoint(x, y))),
    scene: !!o && !!o.querySelector('svg #l6car[transform]'),
    overflow: getComputedStyle(h).overflowY,
    open: [...document.body.children].filter((e) => e !== o && !e.hasAttribute('inert')).map((e) => e.tagName.toLowerCase() + (e.className ? '.' + e.className : '')),
    inertLeft: document.querySelectorAll('[inert]:not(.ur-bar)').length,
    seen: (() => { try { return sessionStorage.getItem('ur:intro'); } catch (e) { return 'blocked'; } })(),
    active: a ? a.tagName.toLowerCase() + (a.className ? '.' + a.className : '') : '',
    scrollY,
    h1: !!document.querySelector('h1') && document.querySelector('h1').getBoundingClientRect().height > 0,
    log: window.__log,
    cls: +(window.__cls || 0).toFixed(4),
    paint: (performance.getEntriesByType('paint').find((p) => p.name === 'first-paint') || {}).startTime,
  };
};

let browser;
const errors = [];
async function open(opts = {}, { quiet = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  await ctx.addInitScript(recorder);
  const page = await ctx.newPage();
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  if (!quiet) {
    page.on('console', (m) => { if (m.type() === 'error' || /content security policy/i.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  }
  return { ctx, page, requests, got: () => page.evaluate(state), fetched: () => requests.some((u) => /\/intro\.js/.test(u)) };
}
const until = (page, value, timeout = 9000) => page.waitForFunction((v) => !!document.documentElement && document.documentElement.getAttribute('data-intro') === v, value, { timeout });
const at = (log, v) => (log.find((e) => e[0] === v) || [])[1];

browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  // 1. First visit: plays, covers, locks, ends by itself, hands the page back.
  {
    const { ctx, page, got } = await open();
    await page.goto(BASE + '/', { waitUntil: 'commit' });
    await until(page, 'play');
    let s = await got();
    ok(s.shown && s.covers && s.scene, 'first visit: the intro plays and covers the whole screen');
    ok(s.overflow === 'hidden', 'while playing: the page cannot scroll', 'html overflow-y ' + s.overflow);
    await page.waitForLoadState('domcontentloaded');
    s = await got();
    ok(s.open.length === 0, 'while playing: everything behind the overlay is inert', s.open.join(' ') || 'all of body except the overlay');
    ok(s.seen === '1', 'while playing: the session is marked as having seen it');
    // Chrome's own accessibility tree (Playwright's ariaSnapshot does not take inert into account)
    const ax = await (await ctx.newCDPSession(page)).send('Accessibility.getFullAXTree');
    const heard = ax.nodes.filter((n) => !n.ignored && !['RootWebArea', 'StaticText', 'InlineTextBox', 'generic', 'none'].includes(n.role.value)).map((n) => n.role.value + ' "' + (n.name ? n.name.value : '') + '"');
    ok(heard.join() === 'button "Skip intro"', 'while playing: a screen reader finds one thing, the button "Skip intro"', heard.join(', ').slice(0, 300));
    await page.keyboard.press('Tab');
    s = await got();
    ok(s.active === 'button.ur-intro__skip', 'while playing: Tab reaches Skip', s.active);
    const ring = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor; });
    ok(/solid 3px/.test(ring), 'Skip shows a focus ring', ring);
    await page.keyboard.press('Tab');
    ok((await got()).active !== 'a.ur-skip', 'while playing: a second Tab does not reach the page');
    await page.mouse.wheel(0, 400);
    await sleep(200);
    ok((await got()).scrollY === 0, 'while playing: the wheel does not scroll the page');
    await page.screenshot({ path: shot('playing-390') });
    const label = await page.evaluate(() => { const b = document.querySelector('.ur-intro__skip'), n = document.querySelector('.ur-intro__name'); return { text: b.textContent.trim(), size: getComputedStyle(b).fontSize, line: n.children[1] ? n.children[1].textContent : '', lineColour: n.children[1] ? getComputedStyle(n.children[1]).color : '', lineShown: n.children[1] ? getComputedStyle(n.children[1]).visibility : '' }; });
    ok(label.text === 'Skip intro' && label.size === '16px', 'the visible label reads "Skip intro" at 16 px', `"${label.text}" ${label.size}`);
    ok(label.line === 'Small-group & couple trips across India.' && label.lineColour === 'rgb(248, 239, 226)' && label.lineShown === 'visible', 'the line under the name plate is there, in cream', `"${label.line}" ${label.lineColour}`);
    s = await got();
    const named = s.log.find((e) => e[0] === 'name');
    ok(!!named && (named[2] === true || named[1] - at(s.log, 'wait') >= 280) && named[1] - at(s.log, 'wait') <= 400, 'the name plate was shown only once its font was ready, or at 300 ms', named ? `${named[1] - at(s.log, 'wait')} ms after the cover, font ready: ${named[2]}` : 'never shown');
    await until(page, 'out');
    const skipGone = await page.evaluate(() => getComputedStyle(document.querySelector('.ur-intro__skip')).visibility);
    ok(skipGone === 'hidden', 'Skip disappears the moment the exit starts', 'visibility ' + skipGone);
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 9000 });
    s = await got();
    const played = at(s.log, 'out') - at(s.log, 'play'), slid = at(s.log, 'end-event') - at(s.log, 'out');
    ok(played > 4700 && played < 5200, 'the scene runs about 4.8 s', played + ' ms');
    ok(slid >= 780 && slid < 1000, 'then slides away in about 0.8 s', slid + ' ms');
    ok(!s.overlay && s.inertLeft === 0 && s.overflow !== 'hidden', 'after: overlay removed, nothing left inert, scroll lock gone', `overlay ${s.overlay}, inert ${s.inertLeft}, overflow-y ${s.overflow}`);
    ok(s.scrollY === 0 && s.active === 'body', 'after: page at the top, focus on the page (Skip had it and is gone)', s.active);
    await page.keyboard.press('Tab');
    ok((await got()).active === 'a.ur-skip', 'after: the next Tab lands on "Skip to content", as on a page with no intro', (await got()).active);
    await page.mouse.wheel(0, 400);
    await sleep(300);
    ok((await got()).scrollY > 0, 'after: the page scrolls');
    ok(s.cls === 0, 'no layout shift from load to the end of the intro (phone)', 'CLS ' + s.cls);
    ok(s.paint >= at(s.log, 'wait'), 'the cover was set before the first paint', `cover at ${at(s.log, 'wait')} ms, first paint at ${Math.round(s.paint)} ms, scene at ${at(s.log, 'play')} ms`);
    await page.screenshot({ path: shot('after-390') });

    // 2. Second load in the same session: no intro, and the scene is not downloaded.
    const again = [];
    page.on('request', (r) => again.push(r.url()));
    await page.goto(BASE + '/', { waitUntil: 'load' });
    s = await got();
    ok(s.log.length === 0 && !s.shown && s.h1, 'second load in the session: no intro');
    ok(!again.some((u) => /\/intro\.js/.test(u)), 'second load: intro.js is not requested');
    await ctx.close();
  }

  // 3. Skip: click on the button, tap anywhere (touch), Escape.
  // The cover must be gone at most 300 ms after the visitor asks, measured in the page from the input event itself.
  for (const [how, opts, act, wait] of [
    ['click on Skip', {}, (p) => p.click('.ur-intro__skip'), 900],
    ['tap in the middle of the screen', { hasTouch: true, isMobile: true }, (p) => p.touchscreen.tap(195, 500), 900],
    ['Escape', {}, (p) => p.keyboard.press('Escape'), 900],
    ['Escape in the first 250 ms of the scene', {}, (p) => p.keyboard.press('Escape'), 40],
  ]) {
    const { ctx, page, got } = await open(opts);
    await ctx.addInitScript(() => ['click', 'keydown'].forEach((type) => addEventListener(type, () => { window.__asked = window.__asked || Math.round(performance.now()); }, true)));
    await page.goto(BASE + '/', { waitUntil: 'commit' });
    await until(page, 'play');
    await sleep(wait);
    await act(page);
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 3000 });
    const s = await got();
    const asked = await page.evaluate(() => window.__asked);
    const took = at(s.log, 'end-event') - asked, sinceStart = asked - at(s.log, 'play');
    ok(!s.overlay && s.inertLeft === 0 && s.overflow !== 'hidden' && s.h1 && took <= 300 && took >= 0 && (wait > 100 || sinceStart < 250), `skip by ${how}: the cover is gone within 300 ms`, `asked ${sinceStart} ms into the scene, page back ${took} ms later`);
    await ctx.close();
  }

  // 3b. The name plate waits for its font, but never more than 300 ms.
  {
    const { ctx, page, got } = await open({}, { quiet: true });
    await page.route('**/anek-latin-var.woff2*', async (r) => { await sleep(1500); r.continue().catch(() => {}); });
    await page.goto(BASE + '/', { waitUntil: 'commit' });
    await until(page, 'play');
    await sleep(600);
    const s = await got();
    const named = s.log.find((e) => e[0] === 'name'), after = named ? named[1] - at(s.log, 'wait') : -1;
    ok(after >= 250 && after <= 420 && named[2] === false, 'font slow to arrive: the name plate stays hidden, then shows at 300 ms', `${after} ms after the cover`);
    await ctx.close();
  }

  // 3c. The tunnel-exit brightening: peak .6, and at least 400 ms from nothing to the peak.
  {
    const { ctx, page } = await open();
    const flashAt = async (t) => { await page.goto(BASE + '/?loaderT=' + t, { waitUntil: 'commit' }); await until(page, 'play'); return +(await page.evaluate(() => document.querySelector('#l6flash').getAttribute('opacity'))); };
    const f = {};
    for (const t of [2.3, 2.4, 2.5, 2.7, 2.85, 2.9, 2.95, 3.3, 3.8]) f[t] = await flashAt(t);
    const peak = Math.max(...Object.values(f));
    ok(Math.abs(f[2.9] - 0.6) < 0.001 && peak <= 0.6001 && f[2.4] === 0 && f[2.5] < 0.03 && f[2.7] > f[2.5] && f[2.85] > f[2.7] && f[3.8] === 0, 'exit brightening: peak .6 at 2.9 s, still nothing 500 ms before it', JSON.stringify(f));
    await ctx.close();
  }

  // 4. The switches and preferences that turn it off. None of them downloads the scene.
  for (const [what, opts, url, init] of [
    ['?loader=off', {}, '/?loader=off'],
    ['prefers-reduced-motion', { reducedMotion: 'reduce' }, '/'],
    ['data saver (navigator.connection.saveData)', {}, '/', () => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })],
  ]) {
    const { ctx, page, got, fetched } = await open(opts);
    if (init) await ctx.addInitScript(init);
    await page.goto(BASE + url, { waitUntil: 'load' });
    await sleep(300);
    const s = await got();
    ok(s.log.length === 0 && !s.shown && s.h1 && !fetched() && s.overflow !== 'hidden', `${what}: no intro, intro.js not requested`);
    await ctx.close();
  }

  // 5. JavaScript off: the page simply shows.
  {
    const { ctx, page } = await open({ javaScriptEnabled: false }, { quiet: true });
    await page.goto(BASE + '/', { waitUntil: 'load' });
    ok(!(await page.locator('#ur-intro').isVisible()) && (await page.locator('h1').isVisible()), 'JavaScript off: overlay hidden, page visible');
    await page.screenshot({ path: shot('nojs-390') });
    await ctx.close();
  }

  // 6. ?loaderT=2.1 holds a frame, even after the session has seen the intro; a tap ends it.
  {
    const { ctx, page, got } = await open();
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ur:intro', '1'); } catch (e) {} });
    await page.goto(BASE + '/?loaderT=2.1', { waitUntil: 'load' });
    await until(page, 'play');
    await sleep(1500);
    let s = await got();
    const car = () => page.evaluate(() => document.querySelector('#l6car').getAttribute('transform'));
    const a = await car();
    await sleep(400);
    ok(s.attr === 'play' && s.covers && a === (await car()), '?loaderT=2.1: plays although seen, and holds still');
    await page.click('#ur-intro', { position: { x: 100, y: 600 } });
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 3000 });
    ok(!(await got()).overlay, '?loaderT=2.1: a tap ends it');
    await ctx.close();
  }

  // 7. intro.js never does its job. The cover must go by itself.
  {
    // 7a. the request fails
    let { ctx, page, got } = await open({}, { quiet: true });
    await page.route('**/intro.js*', (r) => r.abort());
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await sleep(300);
    let s = await got();
    ok(s.attr === null && !s.shown && s.h1 && s.overflow !== 'hidden', 'intro.js fails to load: the cover goes at once', `covered for ${at(s.log, null) - at(s.log, 'wait')} ms`);
    ok(s.seen === null, 'intro.js fails to load: the session is not marked, so a later visit can play it');
    await ctx.close();

    // 7b. the request hangs: the time limit
    ({ ctx, page, got } = await open({}, { quiet: true }));
    await page.route('**/intro.js*', () => {});
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    s = await got();
    ok(s.attr === 'wait' && s.shown && s.covers && !s.scene, 'intro.js hangs: dark cover with Skip while waiting');
    await page.screenshot({ path: shot('waiting-390') });
    const kept = await page.evaluate(() => { document.querySelector('a.ur-skip').focus(); return document.activeElement.className; });
    ok(kept === 'ur-intro__skip', 'while waiting: focus sent to the page comes back to Skip', kept);
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 8000 });
    s = await got();
    const waited = at(s.log, null) - at(s.log, 'wait');
    ok(waited > 3500 && waited < 5000 && s.h1 && s.overflow !== 'hidden', 'intro.js hangs: the cover clears by itself', `after ${waited} ms (limit 4 s from the cover's first frame)`);
    ok(s.log.some((e) => e[0] === 'end-event'), 'ur:intro-end fires when the gate gives the page back');
    await ctx.close();

    // 7c. the same with the gate's own listener silenced: intro.css alone must uncover the page
    ({ ctx, page, got } = await open({}, { quiet: true }));
    await ctx.addInitScript(() => addEventListener('animationend', (e) => e.stopImmediatePropagation(), true));
    await page.route('**/intro.js*', () => {});
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await sleep(4600);
    s = await got();
    ok(s.attr === 'wait' && !s.shown && !s.covers, 'CSS alone: 4 s on, the overlay is hidden and no longer in the way of taps', 'scroll stays locked in this case, which needs the gate to have died mid-run');
    await ctx.close();

    // 7d. Skip while waiting
    ({ ctx, page, got } = await open({}, { quiet: true }));
    await page.route('**/intro.js*', () => {});
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.click('.ur-intro__skip');
    s = await got();
    ok(s.attr === null && !s.shown && s.seen === '1', 'Skip while waiting: page back at once, session marked');
    await ctx.close();

    // 7e. Escape while waiting
    ({ ctx, page, got } = await open({}, { quiet: true }));
    await page.route('**/intro.js*', () => {});
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.keyboard.press('Escape');
    s = await got();
    ok(s.attr === null && !s.shown, 'Escape while waiting: page back at once');
    await ctx.close();

    // 7f. intro.js arrives after the time limit: it must not start
    ({ ctx, page, got } = await open());
    await page.route('**/intro.js*', async (r) => { await sleep(5200); r.continue().catch(() => {}); });
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await sleep(6200);
    s = await got();
    ok(s.attr === null && !s.shown && !s.scene && !s.log.some((e) => e[0] === 'play'), 'intro.js arrives late: it does not start over the page the visitor is already reading');
    await ctx.close();
  }

  // 8. The framing rules of the old scene.test.ts, read back from the drawn scene (viewBox = w h, #l6wallg = cx h0).
  {
    const { ctx, page } = await open();
    const bad = [];
    for (const [name, vw, vh] of [['phone, portrait', 390, 844], ['small phone, portrait', 320, 568], ['phone, landscape', 844, 390], ['tablet, portrait', 768, 1024], ['laptop', 1440, 810], ['ultra-wide', 2560, 1080], ['square', 800, 800], ['mockup', 1500, 840], ['phone 360', 360, 740]]) {
      await page.setViewportSize({ width: vw, height: vh });
      await page.goto(BASE + '/?loaderT=1.6', { waitUntil: 'commit' });
      await until(page, 'play');
      const [w, h, cx, h0] = await page.evaluate(() => { const s = document.querySelector('.ur-intro__stage svg'), g = s.querySelector('#l6wallg'); return [...s.getAttribute('viewBox').split(' ').slice(2), g.getAttribute('cx'), g.getAttribute('cy')].map(Number); });
      const rules = [
        Math.abs(w / h - vw / vh) < 1e-3, // same shape as the screen, so nothing is cropped
        cx - 372 >= 0, // left mirror
        w - cx >= (vw > vh ? 230 : 54), // tunnel mouth, and on a wide screen the right-hand lane
        h0 - 100 >= 100, // roof load, clear of the brand line and Skip
        h0 + 280 <= h - 60, // wheels and tail-light glow
        vw > vh || vw > 400 || (307 / w >= 0.69 && (h - h0 - 280) / h <= 0.25), // fills a phone held upright
        name !== 'mockup' || [w, h, cx, h0].map(Math.round).join() === '1000,560,500,210',
      ];
      if (rules.includes(false)) bad.push(`${name}: rule ${rules.indexOf(false) + 1} (w ${w}, h ${h}, cx ${cx}, h0 ${h0})`);
    }
    ok(bad.length === 0, 'framing: car, tunnel mouth and lanes in view on 9 screen shapes', bad.join('; '));
    await ctx.close();
  }

  // 9. No flash: every frame the screen showed from navigation to the scene, on a slow connection.
  {
    const { ctx, page, got } = await open();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 200, downloadThroughput: 60 * 1024, uploadThroughput: 30 * 1024 });
    const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push(f.data); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
    await page.goto(BASE + '/', { waitUntil: 'commit' });
    await until(page, 'play', 20000);
    await sleep(300);
    await cdp.send('Page.stopScreencast');
    const s = await got();
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await page.goto('about:blank');
    // white = nothing drawn yet; dark = the cover or the tunnel (dark at the top left, where the page has its light header); anything else would be the page
    const kinds = await page.evaluate(async (list) => {
      const out = [];
      for (const b64 of list) {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0);
        const px = [[4, 4], [4, im.height - 5], [im.width - 5, im.height - 5], [im.width / 2 | 0, im.height * 0.3 | 0], [im.width / 2 | 0, im.height * 0.75 | 0]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data.slice(0, 3)]);
        out.push(px.every((p) => p.every((v) => v > 250)) ? 'white' : px[0][0] + px[0][1] + px[0][2] < 150 ? 'dark' : 'OTHER ' + JSON.stringify(px));
      }
      return out;
    }, frames);
    const firstDark = kinds.indexOf('dark');
    ok(firstDark >= 0 && kinds.slice(0, firstDark).every((k) => k === 'white') && !kinds.some((k) => k.startsWith('OTHER')), 'no flash of the page before the cover, on a slow connection', `${frames.length} frames: ${kinds.join(', ')}; cover waited ${at(s.log, 'play') - at(s.log, 'wait')} ms for the scene`);
    await ctx.close();
  }
} finally {
  await browser.close();
}

// 10. Layout shift with a desktop scrollbar that takes room (Playwright hides scrollbars by default).
browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--host-resolver-rules=MAP ur-other-host.test 127.0.0.1'] });
try {
  // 9b. ?loaderT= is honoured on localhost and 127.0.0.1 only. The same server under another name:
  {
    const other = 'http://ur-other-host.test:' + new URL(BASE).port;
    let { ctx, page, got, fetched } = await open({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ur:intro', '1'); } catch (e) {} });
    await page.goto(other + '/?loaderT=2.1', { waitUntil: 'load' });
    await sleep(300);
    let s = await got();
    ok(s.log.filter((e) => e[0] !== 'name').length === 0 && !s.shown && s.h1 && !fetched(), 'another host, session already seen, ?loaderT=2.1: no intro, intro.js not requested');
    await ctx.close();
    ({ ctx, page, got } = await open({ viewport: { width: 390, height: 844 } }));
    await page.goto(other + '/?loaderT=2.1', { waitUntil: 'commit' });
    await until(page, 'play');
    const car = () => page.evaluate(() => document.querySelector('#l6car').getAttribute('transform'));
    const a = await car();
    await sleep(400);
    ok(a !== (await car()), 'another host, first visit, ?loaderT=2.1: the intro plays normally and is not frozen');
    await ctx.close();
  }

  const run = async (url) => {
    const { ctx, page, got } = await open({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE + url, { waitUntil: 'load' });
    if (!url.includes('off')) { await until(page, 'play'); }
    const during = await page.evaluate(() => [document.getElementById('ur-intro') ? document.getElementById('ur-intro').getBoundingClientRect().width : 0, document.body.getBoundingClientRect().width]);
    await sleep(url.includes('off') ? 1500 : 6500);
    const s = await got();
    const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
    const body = await page.evaluate(() => document.body.getBoundingClientRect().width);
    await ctx.close();
    return { cls: s.cls, bar, gone: !s.overlay, during, body };
  };
  const off = await run('/?loader=off'), on = await run('/');
  ok(on.gone && on.cls <= off.cls && on.during[0] === 1440 && on.during[1] === on.body, 'desktop with a scrollbar that takes room: the intro adds no layout shift and still fills the window', `CLS with intro ${on.cls}, without ${off.cls}; scrollbar ${on.bar} px; while covered the overlay is ${on.during[0]} px wide and the page ${on.during[1]} px, afterwards the page is ${on.body} px`);
} finally {
  await browser.close();
}

ok(errors.length === 0, 'no console errors, CSP violations, page errors or failed responses in any run above (the blocked-script runs excepted)', errors.join(' | '));
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
