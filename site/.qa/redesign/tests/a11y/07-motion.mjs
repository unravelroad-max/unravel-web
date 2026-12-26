// Motion: reduced motion, the intro (length, ways to stop it, flashes), movement nobody asked for,
// and what a slow phone gets before the page's JavaScript has run.
import { launch, save, open, VIEWS, phone, SHOTS, sleep } from './lib.mjs';
import path from 'node:path';

const browser = await launch();
const dctx = await browser.newContext();
const decoder = await dctx.newPage();
await decoder.goto('about:blank');
const out = {};

// Two screenshots some time apart: how many pixels differ?
const DIFFCOUNT = async ({ a, b }) => {
  const load = async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, img.width, img.height).data;
  };
  const [A, B] = [await load(a), await load(b)];
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
  return n;
};
const still = async (page, gap = 1200) => {
  const a = await page.screenshot();
  await page.waitForTimeout(gap);
  const b = await page.screenshot();
  return decoder.evaluate(DIFFCOUNT, { a: a.toString('base64'), b: b.toString('base64') });
};
const ANIMS = () => document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.constructor.name} on ${a.effect?.target?.tagName?.toLowerCase()}.${String(a.effect?.target?.className ?? '').split(' ')[0]} ${a.effect?.getComputedTiming?.().duration}ms`);

// ---------------------------------------------------------------- reduced motion
const ONLY = process.argv[2];
for (const w of ONLY ? [] : ['390', '1440']) {
  const R = (out[`reduced-${w}`] = {});
  const ctx = { reducedMotion: 'reduce' };
  // first visit: is the intro skipped?
  let page = await open(browser, { view: VIEWS[w], onboarded: false, url: '/', context: ctx, wait: 700 });
  R.firstVisit = await page.evaluate(() => ({ introElement: !!document.getElementById('ur-intro'), introPlaying: !!document.getElementById('ur-intro')?.hasAttribute('data-play'), popupOpen: !!document.querySelector('dialog[open]'), matches: matchMedia('(prefers-reduced-motion: reduce)').matches, scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior }));
  await page.screenshot({ path: path.join(SHOTS, `motion-reduced-first-visit-${w}.png`) });
  R.popupStillPixelsChanged = await still(page);
  await page.context().close();
  // the page: does anything move by itself?
  page = await open(browser, { view: VIEWS[w], context: ctx, wait: 800 });
  R.runningAnimationsAtRest = await page.evaluate(ANIMS);
  R.pixelsChangedIn1200msAtRest = await still(page);
  // movement the person causes: the switch, the cards, anchor jump, a dialog
  const trace = async (action, ms = 450) => {
    await page.evaluate(() => {
      window.__tr = [];
      const pill = document.querySelector('[role=radiogroup] span[aria-hidden]');
      const t0 = performance.now();
      const tick = () => {
        const cards = [...document.querySelectorAll('#trips li')].slice(0, 12).map((li) => { const cs = getComputedStyle(li); return [cs.transform, cs.opacity, Math.round(li.getBoundingClientRect().top + scrollY)].join('|'); });
        window.__tr.push({ t: Math.round(performance.now() - t0), pill: pill ? Math.round(pill.getBoundingClientRect().left * 10) / 10 : null, cards: cards.join(';'), scrollY: Math.round(scrollY), dialogOpacity: document.querySelector('dialog[open]') ? getComputedStyle(document.querySelector('dialog[open]')).opacity + ' ' + getComputedStyle(document.querySelector('dialog[open]')).transform : null });
        if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await action();
    await page.waitForTimeout(ms + 300);
    const tr = await page.evaluate(() => window.__tr);
    const distinct = (k) => [...new Set(tr.map((x) => JSON.stringify(x[k])))].length;
    // frames in which a value was between its start and its end = an animation was seen
    return { frames: tr.length, pillPositions: distinct('pill'), cardStates: distinct('cards'), scrollPositions: distinct('scrollY'), dialogStates: distinct('dialogOpacity'), transforms: [...new Set(tr.flatMap((x) => x.cards.split(';').map((c) => c.split('|')[0])))].filter((t) => t !== 'none').slice(0, 4), opacities: [...new Set(tr.flatMap((x) => x.cards.split(';').map((c) => c.split('|')[1])))].slice(0, 8) };
  };
  R.switchToSolo = await trace(() => page.locator('input[name="traveller-type"][value="solo"]').check({ force: true }));
  R.switchToAll = await trace(() => page.locator('input[name="traveller-type"][value="all"]').check({ force: true }));
  R.anchorJump = await trace(() => page.locator('main a[href="#trips"]').first().click());
  await page.evaluate(() => window.scrollTo(0, 0));
  R.openCallback = await trace(() => page.locator('header button', { hasText: 'Call me back' }).click());
  R.pillTransition = await page.evaluate(() => getComputedStyle(document.querySelector('[role=radiogroup] span[aria-hidden]')).transitionDuration);
  await page.context().close();
}

// ---------------------------------------------------------------- normal motion: movement nobody asked for
for (const w of ONLY ? [] : ['390', '1440']) {
  const N = (out[`normal-${w}`] = {});
  let page = await open(browser, { view: VIEWS[w], wait: 1500 });
  N.runningAnimationsAtRest = await page.evaluate(ANIMS);
  N.pixelsChangedIn1200msAtRest = await still(page);
  // further down the page too
  await page.evaluate(() => window.scrollTo({ top: 1800, behavior: 'instant' }));
  await page.waitForTimeout(600);
  N.pixelsChangedMidPage = await still(page);
  N.cssAnimationsDeclared = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).animationName !== 'none').map((e) => e.tagName + '.' + String(e.className).split(' ')[0]).slice(0, 10));
  N.autoplayMedia = await page.evaluate(() => document.querySelectorAll('video, audio, marquee, blink').length);
  await page.context().close();
  // popup resting
  page = await open(browser, { view: VIEWS[w], onboarded: false, wait: 1500 });
  N.popupPixelsChanged = await still(page);
  await page.context().close();
}

// ---------------------------------------------------------------- the intro: length and flashes
const FLASH = async (frames) => {
  // frames: [{t, b64}] -> luminance on a 16-column grid
  const COLS = 16;
  const lum = (r, g, b) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const series = [];
  let rows = 0;
  for (const fr of frames) {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + fr.b64;
    await img.decode();
    rows = Math.max(1, Math.round((COLS * img.height) / img.width));
    const c = document.createElement('canvas');
    c.width = COLS;
    c.height = rows;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, COLS, rows);
    const d = g.getImageData(0, 0, COLS, rows).data;
    const cells = [];
    for (let i = 0; i < d.length; i += 4) cells.push(lum(d[i], d[i + 1], d[i + 2]));
    series.push({ t: fr.t, cells, mean: cells.reduce((a, b) => a + b, 0) / cells.length });
  }
  const n = series[0].cells.length;
  // per cell: opposing luminance swings of 0.1 or more where the darker state is below 0.8 (WCAG general flash)
  const events = []; // {t, cell}
  for (let c = 0; c < n; c++) {
    let lo = series[0].cells[c], hi = lo, dir = 0;
    for (const s of series) {
      const v = s.cells[c];
      if (dir <= 0) {
        lo = Math.min(lo, v);
        if (v - lo >= 0.1 && lo < 0.8) { events.push({ t: s.t, cell: c, d: 1 }); dir = 1; hi = v; continue; }
      }
      if (dir >= 0) {
        hi = Math.max(hi, v);
        if (hi - v >= 0.1 && v < 0.8) { events.push({ t: s.t, cell: c, d: -1 }); dir = -1; lo = v; }
      }
    }
  }
  // WCAG 2.3.1: a flash is a pair of opposing swings; more than three flashes in any one second (seven or more
  // swings) over a large enough area fails. Per one-second window: how many swings does each cell make?
  const T0 = series[0].t, T1 = series.at(-1).t;
  const byCell = Array.from({ length: n }, () => []);
  for (const e of events) byCell[e.cell].push(e.t);
  let worstCell = 0, worstShare7 = 0, worstShare4 = 0, worstAt = 0;
  for (let t = T0; t <= T1; t += 0.05) {
    let c7 = 0, c4 = 0;
    for (const ts of byCell) {
      const k = ts.filter((x) => x >= t && x < t + 1).length;
      worstCell = Math.max(worstCell, k);
      if (k >= 7) c7++;
      if (k >= 4) c4++;
    }
    if (c4 / n > worstShare4) (worstShare4 = c4 / n), (worstAt = t - T0);
    worstShare7 = Math.max(worstShare7, c7 / n);
  }
  // whole-screen brightness: the biggest rise and fall of the mean
  const means = series.map((s) => s.mean);
  const peak = Math.max(...means), peakAt = series[means.indexOf(peak)].t - T0;
  return { frames: series.length, seconds: Math.round((T1 - T0) * 100) / 100, fps: Math.round(series.length / (T1 - T0)), grid: `${COLS}x${rows}`, meanLuminanceOverTime: series.filter((_, i) => i % Math.ceil(series.length / 24) === 0).map((s) => Math.round(s.mean * 100) / 100), peakMeanLuminance: Math.round(peak * 100) / 100, peakAtSecond: Math.round(peakAt * 100) / 100, mostSwingsOneCellInOneSecond: worstCell, shareOfScreenWith7OrMoreSwingsInOneSecond: Math.round(worstShare7 * 1000) / 10 + '%', shareOfScreenWith4OrMoreSwingsInOneSecond: Math.round(worstShare4 * 1000) / 10 + '%', thatWindowStartsAtSecond: Math.round(worstAt * 100) / 100 };
};

for (const w of ['390', '1440']) {
  const I = (out[`intro-${w}`] = {});
  const context = await browser.newContext({ ...VIEWS[w] });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ t: f.metadata.timestamp, b64: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await page.addInitScript(() => {
    window.__m = {};
    const mark = (k) => (window.__m[k] ??= Math.round(performance.now()));
    new MutationObserver(() => {
      const el = document.getElementById('ur-intro');
      if (el?.hasAttribute('data-play')) mark('overlayShown');
      if (el && el.style.transform) mark('slideStarts');
      if (window.__m.overlayShown && !el) mark('overlayGone');
      if (document.querySelector('[inert]')) mark('pageInert');
      if (document.querySelector('dialog[open]')) mark('popupOpen');
    }).observe(document, { childList: true, subtree: true, attributes: true });
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 480, maxHeight: 480, everyNthFrame: 1 });
  await page.goto('http://localhost:3240/', { waitUntil: 'commit' });
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  await page.waitForTimeout(300);
  await cdp.send('Page.stopScreencast');
  I.timeline = await page.evaluate(() => window.__m);
  I.motionMs = I.timeline.overlayGone - I.timeline.overlayShown;
  I.flash = await decoder.evaluate(FLASH, frames);
  await context.close();
}

// ---------------------------------------------------------------- a slow phone: before the JavaScript runs
if (!ONLY) {
  const S = (out.slowPhone = {});
  for (const [label, cpu, net] of [['4x CPU, slow 4G (1.6 Mbps, 150 ms)', 4, { downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, latency: 150 }], ['6x CPU, 3G (400 kbps, 400 ms)', 6, { downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8, latency: 400 }]]) {
    const context = await browser.newContext({ ...phone(360, 740) });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.addInitScript(() => {
      window.__m = {};
      const mark = (k) => (window.__m[k] ??= Math.round(performance.now()));
      new MutationObserver(() => {
        const el = document.getElementById('ur-intro');
        if (el?.hasAttribute('data-play')) mark('overlayShown');
        if (el?.querySelector('svg, canvas')) mark('sceneDrawn');
        if (document.querySelector('[inert]')) mark('pageInert_skipWorks');
        if (window.__m.overlayShown && !el) mark('overlayGone');
        if (document.querySelector('dialog[open]')) mark('popupOpen');
      }).observe(document, { childList: true, subtree: true, attributes: true });
    });
    const t0 = Date.now();
    await page.goto('http://localhost:3240/', { waitUntil: 'commit' });
    // as soon as the overlay is up: is Skip alive, and where does Tab go?
    await page.waitForFunction(() => window.__m?.overlayShown, null, { timeout: 60000 });
    const early = {};
    early.msSinceNavigation = Date.now() - t0;
    early.hydratedYet = await page.evaluate(() => !!window.__m.pageInert_skipWorks);
    if (!early.hydratedYet) {
      await page.locator('#ur-intro button').click({ timeout: 3000, noWaitAfter: true }).catch((e) => (early.clickError = e.message.slice(0, 80)));
      await page.waitForTimeout(300);
      early.skipDidSomething = await page.evaluate(() => !!document.getElementById('ur-intro')?.style.transform);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      early.focusAfter3Tabs = await page.evaluate(() => { const e = document.activeElement; return e.tagName.toLowerCase() + ' "' + (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30) + '" insideIntro=' + !!e.closest('#ur-intro'); });
      await page.screenshot({ path: path.join(SHOTS, `slow-phone-before-js-${cpu}x.png`) });
    }
    await page.waitForSelector('dialog[open]', { timeout: 120000 }).catch(() => {});
    S[label] = { early, timeline: await page.evaluate(() => window.__m) };
    S[label].deadSkipWindowMs = (S[label].timeline.pageInert_skipWorks ?? NaN) - S[label].timeline.overlayShown;
    await context.close();
  }
  // the script bundle never arrives (flaky network): what is left on screen?
  const context = await browser.newContext({ ...phone(360, 740) });
  const page = await context.newPage();
  await page.route('**/_next/static/chunks/**', (r) => r.abort());
  await page.goto('http://localhost:3240/', { waitUntil: 'commit' });
  await page.waitForTimeout(9000);
  S.scriptsNeverLoad = await page.evaluate(() => {
    const el = document.getElementById('ur-intro');
    const r = el?.getBoundingClientRect();
    return { overlayStillCovering: !!el && getComputedStyle(el).display !== 'none' && r.width >= innerWidth && r.height >= innerHeight, overlayHasScene: !!el?.querySelector('svg, canvas'), skipButtonVisible: !!el?.querySelector('button')?.checkVisibility(), pageBehindInert: !!document.querySelector('[inert]') };
  });
  await page.locator('#ur-intro button').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(1200);
  S.scriptsNeverLoad.overlayAfterTappingSkip = await page.evaluate(() => !!document.getElementById('ur-intro') && getComputedStyle(document.getElementById('ur-intro')).display !== 'none' && !document.getElementById('ur-intro').style.transform);
  await page.screenshot({ path: path.join(SHOTS, 'intro-scripts-never-load-360.png') });
  await context.close();
  // JavaScript switched off entirely
  const nojs = await browser.newContext({ ...phone(360, 740), javaScriptEnabled: false });
  const p2 = await nojs.newPage();
  await p2.goto('http://localhost:3240/');
  await p2.screenshot({ path: path.join(SHOTS, 'no-javascript-360.png') });
  S.noJavaScript = 'see shots/no-javascript-360.png';
  await nojs.close();
}

save(ONLY ? 'motion-intro-flash.json' : 'motion.json', out);
console.log(JSON.stringify(out, null, 1));
await browser.close();
