// Design review screenshots and measurements. Read-only against the running site.
// Run from site/: node .qa/redesign/tests/design/shots.mjs <phase...>   (phases: widths states handoff themes float stress)
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const BASE = 'http://localhost:3240';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const phases = new Set(process.argv.slice(2));
const want = (p) => phases.size === 0 || phases.has(p);
const phone = (w, h, dsf = 2) => ({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
const desk = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const VIEWS = {
  320: phone(320, 640), 360: phone(360, 740), 390: phone(390, 844), 412: phone(412, 915),
  768: phone(768, 1024, 1), 1024: desk(1024, 768), 1280: desk(1280, 800), 1440: desk(1440, 900), 1920: desk(1920, 1080),
  land: phone(844, 390),
};
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const data = {};
const save = (name) => fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data[name], null, 1));
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });

const open = async (view, url = '/?loader=off', { closePopup = true } = {}) => {
  const context = await browser.newContext(VIEWS[view]);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`PAGE ERROR ${view} ${url}: ${e.message}`));
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  if (closePopup) {
    await page.waitForSelector('dialog[open]', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => document.fonts.ready);
  return page;
};

// ---- measurements run in the page ----
const measure = () => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.left * 10) / 10, y: Math.round(b.top + scrollY), w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }; };
  const vis = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const out = {};
  out.docW = document.documentElement.scrollWidth; out.viewW = document.documentElement.clientWidth; out.docH = document.documentElement.scrollHeight;
  out.sections = [...document.querySelectorAll('header, main > section, main section, footer')].filter(vis).map((s) => ({ tag: s.tagName, id: s.id || s.getAttribute('aria-labelledby') || '', ...r(s) }));
  // lines of a text element, by client rects of a range
  const lines = (el) => {
    const range = document.createRange(); range.selectNodeContents(el);
    const tops = new Map();
    for (const b of range.getClientRects()) { if (b.width < 1) continue; const k = Math.round(b.top); const cur = tops.get(k) || { l: 1e9, r: -1e9 }; cur.l = Math.min(cur.l, b.left); cur.r = Math.max(cur.r, b.right); tops.set(k, cur); }
    // merge rows within 6px (inline tag boxes sit a little off the text line)
    const rows = [...tops.entries()].sort((a, b) => a[0] - b[0]); const merged = [];
    for (const [t, v] of rows) { const last = merged[merged.length - 1]; if (last && t - last.t < el.getBoundingClientRect().height / 20 + 8) { last.l = Math.min(last.l, v.l); last.r = Math.max(last.r, v.r); } else merged.push({ t, ...v }); }
    return merged.map((m) => Math.round(m.r - m.l));
  };
  out.headings = [...document.querySelectorAll('h1, h2, h3')].filter(vis).map((h) => { const ls = lines(h); return { tag: h.tagName, text: h.textContent.trim().slice(0, 60), size: parseFloat(getComputedStyle(h).fontSize), lines: ls, x: r(h).x, y: r(h).y, w: r(h).w }; });
  // controls: wrapped labels and size
  out.controls = [...document.querySelectorAll('a, button, select, input, label')].filter(vis).map((el) => {
    const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    const range = document.createRange(); range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].filter((c) => c.width > 1 && c.height > 4).map((c) => Math.round(c.top / (lh * 0.7))));
    return { tag: el.tagName, text: (el.textContent || el.getAttribute('aria-label') || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 40), w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.left), y: Math.round(b.top + scrollY), rows: tops.size };
  });
  out.small = out.controls.filter((c) => (c.tag === 'A' || c.tag === 'BUTTON' || c.tag === 'SELECT') && (c.w < 44 || c.h < 44));
  out.wrapped = out.controls.filter((c) => (c.tag === 'A' || c.tag === 'BUTTON') && c.rows > 1);
  // trip cards
  out.cards = [...document.querySelectorAll('#trips article')].map((a) => {
    const price = a.querySelector('.text-price'); const pb = price.getBoundingClientRect();
    const per = price.nextElementSibling; const perB = per.getBoundingClientRect();
    const dds = [...a.querySelectorAll('dd')].map((d) => Math.round(d.getBoundingClientRect().right * 10) / 10);
    const tag = a.querySelector('.tag-zero'); const earn = a.querySelector('p .price.order-last');
    const btns = [...a.querySelectorAll('a, button')].map((b) => { const q = b.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height), y: Math.round(q.top + scrollY) }; });
    return { title: a.querySelector('h3').textContent, ...r(a), titleLines: lines(a.querySelector('h3')).length, priceBottom: Math.round(pb.bottom + scrollY), priceRight: Math.round(pb.right), perTop: Math.round(perB.top + scrollY), perLeft: Math.round(perB.left), perWrapped: perB.top > pb.bottom - 4, ddRights: dds, tagRight: Math.round(tag.getBoundingClientRect().right * 10) / 10, earnRight: Math.round(earn.getBoundingClientRect().right * 10) / 10, btns };
  });
  // left edges of the first visible content in each section
  out.leftEdges = [...document.querySelectorAll('main h1, main h2, main .panel, main article, main ul, footer p')].filter(vis).map((e) => ({ what: e.tagName + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0], x: r(e).x, right: Math.round((e.getBoundingClientRect().right) * 10) / 10 }));
  const fab = document.querySelector('a.fixed'); if (fab) out.fab = { ...r(fab), vy: Math.round(fab.getBoundingClientRect().top) };
  return out;
};

// What sits under the floating button at the current scroll position.
const underFab = () => {
  const fab = document.querySelector('a.fixed'); if (!fab) return null;
  const f = fab.getBoundingClientRect(); const hits = [];
  const inter = (b) => Math.max(0, Math.min(b.right, f.right) - Math.max(b.left, f.left)) * Math.max(0, Math.min(b.bottom, f.bottom) - Math.max(b.top, f.top));
  for (const el of document.querySelectorAll('main a, main button, main select, main input, footer a, header a, header button, header label')) {
    if (el === fab) continue; const b = el.getBoundingClientRect(); if (b.width === 0) continue; const a = inter(b);
    if (a > 0) hits.push({ kind: 'control', text: (el.textContent || el.id).trim().replace(/\s+/g, ' ').slice(0, 30), area: Math.round(a), pctOfControl: Math.round((a / (b.width * b.height)) * 100) });
  }
  // text runs under the button
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; const seen = new Set();
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim() || fab.contains(n.parentElement) || n.parentElement.closest('dialog, #ur-intro, .sr-only, a, button, select')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const b of range.getClientRects()) { if (inter(b) > 20) { const t = n.textContent.trim().slice(0, 30); if (!seen.has(t)) { seen.add(t); hits.push({ kind: 'text', text: t, area: Math.round(inter(b)) }); } } }
  }
  return hits;
};

// ============ widths ============
if (want('widths')) {
  data.widths = {};
  for (const v of Object.keys(VIEWS)) {
    const page = await open(v);
    await shot(page, `w${v}-fold`);
    data.widths[v] = await page.evaluate(measure);
    data.widths[v].fabUnderAtTop = await page.evaluate(underFab);
    const full = await browser.newContext({ ...VIEWS[v], deviceScaleFactor: 1 });
    const p2 = await full.newPage(); await p2.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' });
    await p2.waitForSelector('dialog[open]').catch(() => {}); await p2.waitForTimeout(300); await p2.keyboard.press('Escape'); await p2.waitForTimeout(400);
    await p2.screenshot({ path: path.join(OUT, `w${v}-full.png`), fullPage: true });
    await full.close();
    // scroll slices at 390 and 1440, to read by eye
    if (v === '390' || v === '1440' || v === '360') {
      const vh = VIEWS[v].viewport.height; const H = data.widths[v].docH; let i = 0;
      for (let y = 0; y < H; y += vh - (v === '1440' ? 80 : 70)) {
        await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y); await page.waitForTimeout(150);
        await shot(page, `slice-${v}-${String(i).padStart(2, '0')}`); i++;
        if (i > 16) break;
      }
    }
    await page.context().close();
    console.log('widths', v, 'docH', data.widths[v].docH, 'overflow', data.widths[v].docW - data.widths[v].viewW);
  }
  save('widths');
}

// ============ states ============
if (want('states')) {
  data.states = {};
  for (const v of ['390', '1440']) {
    const S = (data.states[v] = {});
    // pop-up steps (first visit, loader off)
    let page = await open(v, '/?loader=off', { closePopup: false });
    await page.waitForSelector('dialog[open]'); await page.waitForTimeout(500);
    await shot(page, `popup-${v}-1`);
    S.popup1 = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); const b = d.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, text: d.innerText.slice(0, 400) }; });
    await page.getByRole('button', { name: /Solo/ }).click(); await page.waitForTimeout(350);
    await shot(page, `popup-${v}-2`);
    await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.waitForTimeout(350);
    await shot(page, `popup-${v}-3`);
    await page.getByRole('button', { name: /Show my trips/ }).click(); await page.waitForTimeout(900);
    await shot(page, `popup-${v}-after-show`);
    S.afterShow = await page.evaluate(() => ({ active: document.activeElement?.id || document.activeElement?.tagName, scrollY, url: location.search }));
    await page.context().close();

    for (const [name, url] of [['solo20000', '/?loader=off&for=solo&budget=20000'], ['solo5000', '/?loader=off&for=solo&budget=5000'], ['corporate', '/?loader=off&for=corporate']]) {
      page = await open(v, url);
      await shot(page, `state-${v}-${name}-fold`);
      S[name] = await page.evaluate(measure);
      await page.evaluate(() => document.querySelector('#trips').scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForTimeout(250);
      await shot(page, `state-${v}-${name}-trips`);
      await page.context().close();
    }

    // call-back dialog, from the hero
    page = await open(v);
    await page.locator('main').getByRole('button', { name: /^Call me back$/ }).first().click(); await page.waitForTimeout(500);
    await shot(page, `cb-${v}-1-empty`);
    S.cbEmpty = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); const b = d.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, scrollH: d.scrollHeight, clientH: d.clientHeight }; });
    await page.locator('dialog[open] button[type=submit]').click(); await page.waitForTimeout(400);
    await shot(page, `cb-${v}-2-invalid`);
    await page.locator('dialog[open] input[name=name]').fill('Asha Verma');
    await page.locator('dialog[open] input[name=phone]').fill('9876543210');
    await page.locator('dialog[open] label', { hasText: 'Evening' }).click().catch(() => {});
    await page.waitForTimeout(200);
    await shot(page, `cb-${v}-3-filled`);
    await page.locator('dialog[open] button[type=submit]').click(); await page.waitForTimeout(1500);
    await shot(page, `cb-${v}-4-notsent`);
    S.cbNotSent = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); const al = d.querySelector('[role=alert]'); const b = al?.getBoundingClientRect(); return { alert: al ? { top: b.top, bottom: b.bottom, text: al.innerText } : null, active: document.activeElement?.getAttribute('role') || document.activeElement?.tagName, dialogH: d.getBoundingClientRect().height, vh: innerHeight, buttons: [...d.querySelectorAll('a, button')].map((x) => x.textContent.trim()) }; });
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // from a trip card
    await page.locator('#trips article').first().getByRole('button', { name: /Call me back/ }).click(); await page.waitForTimeout(500);
    await shot(page, `cb-${v}-5-from-trip`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);

    if (v === '390') {
      const before = await page.evaluate(() => ({ cards: document.querySelectorAll('#trips article').length, docH: document.documentElement.scrollHeight }));
      const btn = page.getByRole('button', { name: /Show all/ });
      await btn.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
      await shot(page, `showall-390-before`);
      await btn.click(); await page.waitForTimeout(700);
      await shot(page, `showall-390-after`);
      S.showAll = { before, after: await page.evaluate(() => ({ cards: document.querySelectorAll('#trips article').length, docH: document.documentElement.scrollHeight, meetups: document.querySelector('#meet-ups')?.getBoundingClientRect().top + scrollY, trust: document.querySelector('#trust')?.getBoundingClientRect().top + scrollY, active: document.activeElement?.textContent?.slice(0, 30) || document.activeElement?.tagName })) };
      // short phone with the form failing (F1)
    }
    await page.context().close();

    // focus states: tab through and capture each stop near the top, plus named ones
    page = await open(v);
    const stops = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab'); await page.waitForTimeout(60);
      const info = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const b = a.getBoundingClientRect(); const cs = getComputedStyle(a); return { tag: a.tagName, text: (a.textContent || a.getAttribute('aria-label') || a.id || a.value || '').trim().replace(/\s+/g, ' ').slice(0, 30), top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow.slice(0, 60), vh: innerHeight, sticky: Math.round(document.querySelector('header').getBoundingClientRect().bottom) }; });
      if (!info) break; stops.push(info);
      if (i < 9) await shot(page, `focus-${v}-${String(i).padStart(2, '0')}`);
    }
    S.tabStops = stops;
    // focus on a card's buttons and footer link
    await page.locator('#trips article').first().getByRole('link', { name: /Plan on WhatsApp/ }).focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(150);
    await shot(page, `focus-${v}-card-primary`);
    await page.keyboard.press('Tab'); await page.waitForTimeout(150);
    await shot(page, `focus-${v}-card-quiet`);
    await page.locator('footer a').first().focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(300);
    await shot(page, `focus-${v}-footer-link`);
    await page.context().close();

    if (v === '1440') {
      page = await open(v);
      const hov = async (loc, name) => { await loc.hover(); await page.waitForTimeout(250); await shot(page, `hover-1440-${name}`, { clip: await clipAround(page, loc) }); };
      const clipAround = async (pg, loc) => { const b = await loc.boundingBox(); return { x: Math.max(0, b.x - 60), y: Math.max(0, b.y - 40), width: Math.min(1440 - Math.max(0, b.x - 60), b.width + 120), height: b.height + 80 }; };
      await shot(page, `hover-1440-rest-hero`, { clip: { x: 0, y: 0, width: 1440, height: 760 } });
      await hov(page.locator('main').getByRole('link', { name: /Plan on WhatsApp/ }).first(), 'primary');
      await hov(page.locator('main').getByRole('button', { name: /^Call me back$/ }).first(), 'quiet');
      await hov(page.locator('header').getByRole('button', { name: /Call me back/ }), 'topbar-callback');
      await hov(page.locator('header').getByRole('button', { name: /Personalise/ }), 'personalise');
      await hov(page.locator('header label', { hasText: 'Couple' }), 'switch');
      await hov(page.locator('#hero-city'), 'select');
      await hov(page.locator('a[href="#trips"]').first(), 'see-them');
      await hov(page.locator('a.fixed'), 'fab');
      await page.locator('#trips article').first().scrollIntoViewIfNeeded();
      await hov(page.locator('#trips article').first().getByRole('button', { name: /Call me back/ }), 'card-quiet');
      await hov(page.locator('footer a').first(), 'footer-link');
      // pressed
      const prim = page.locator('main').getByRole('link', { name: /Plan on WhatsApp/ }).first();
      await prim.scrollIntoViewIfNeeded(); const pb = await prim.boundingBox();
      await page.mouse.move(pb.x + 20, pb.y + 20); await page.mouse.down(); await page.waitForTimeout(200);
      await shot(page, `pressed-1440-primary`, { clip: await clipAround(page, prim) });
      S.pressedPrimary = await prim.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, transform: getComputedStyle(el).transform }));
      await page.mouse.move(0, 0); await page.mouse.up();
      await page.context().close();
    }
  }
  // F1 on a short phone
  {
    const ctx = await browser.newContext(phone(390, 420)); const page = await ctx.newPage();
    await page.goto(BASE + '/?loader=off', { waitUntil: 'networkidle' }); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await page.locator('header').getByRole('button', { name: /Call me back/ }).click(); await page.waitForTimeout(400);
    await page.locator('dialog[open] input[name=name]').fill('Asha Verma'); await page.locator('dialog[open] input[name=phone]').fill('9876543210');
    await page.locator('dialog[open] button[type=submit]').click(); await page.waitForTimeout(1500);
    await shot(page, 'cb-390x420-notsent');
    data.states.short = await page.evaluate(() => { const al = document.querySelector('dialog[open] [role=alert]'); const b = al?.getBoundingClientRect(); return { alertTop: b?.top, alertBottom: b?.bottom, vh: innerHeight, activeIsAlert: document.activeElement === al }; });
    await ctx.close();
  }
  save('states');
}

// ============ hand-off ============
if (want('handoff')) {
  data.handoff = {};
  for (const v of ['390', '1440']) {
    for (const t of ['1.0', '3.0', '4.2', '4.6', '4.8']) {
      const ctx = await browser.newContext(VIEWS[v]); const page = await ctx.newPage();
      await page.goto(`${BASE}/?loaderT=${t}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
      await shot(page, `handoff-${v}-frozen-${t}`); await ctx.close();
    }
    const ctx = await browser.newContext(VIEWS[v]); const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(`${BASE}/`, { waitUntil: 'commit' });
    const times = [];
    // wait for the overlay to start playing, then sample to the end
    await page.waitForSelector('#ur-intro[data-play]', { timeout: 5000 }).catch(() => {});
    const tPlay = Date.now();
    await page.waitForTimeout(4300);
    for (let i = 0; i < 26; i++) {
      const info = await page.evaluate(() => { const o = document.querySelector('#ur-intro'); return { overlay: !!o, transform: o ? getComputedStyle(o).transform : null, dialog: !!document.querySelector('dialog[open]') }; });
      const tt = Date.now() - tPlay;
      await shot(page, `handoff-${v}-real-${String(i).padStart(2, '0')}`);
      times.push({ i, ms: tt, ...info });
      if (!info.overlay && info.dialog && i > 4) { await page.waitForTimeout(400); await shot(page, `handoff-${v}-real-final`); break; }
    }
    data.handoff[v] = { sinceGoto: tPlay - t0, times };
    await ctx.close();
  }
  save('handoff');
}

// ============ alternate palettes ============
if (want('themes')) {
  for (const theme of ['mist', 'dusk']) {
    let page = await open('390', '/?loader=off', { closePopup: false });
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await page.waitForSelector('dialog[open]'); await page.waitForTimeout(400);
    await shot(page, `theme-${theme}-390-popup`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await shot(page, `theme-${theme}-390-top`);
    await page.locator('#trips article').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => { const a = document.querySelector('#trips article'); scrollTo({ top: a.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' }); }); await page.waitForTimeout(250);
    await shot(page, `theme-${theme}-390-card`);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(250);
    await shot(page, `theme-${theme}-390-footer`);
    await page.context().close();
  }
}

// ============ floating button ============
if (want('float')) {
  data.float = {};
  for (const v of ['360', '390', '412']) {
    const page = await open(v);
    const H = await page.evaluate(() => document.documentElement.scrollHeight); const vh = VIEWS[v].viewport.height;
    const rows = [];
    for (let y = 0; y <= H - vh; y += 24) {
      await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y);
      const hits = await page.evaluate(underFab);
      if (hits && hits.length) rows.push({ y, hits });
    }
    data.float[v] = { docH: H, steps: Math.floor((H - vh) / 24) + 1, covered: rows.length, rows };
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(150);
    await shot(page, `float-${v}-top`, { clip: { x: 0, y: vh - 260, width: VIEWS[v].viewport.width, height: 260 } });
    await page.context().close();
    console.log('float', v, 'covered steps', rows.length, 'of', data.float[v].steps);
  }
  save('float');
}

// ============ stress: long title, 6-digit price ============
if (want('stress')) {
  data.stress = {};
  for (const v of ['320', '360', '390', '1024', '1440']) {
    const page = await open(v);
    await page.evaluate(() => {
      const cards = document.querySelectorAll('#trips article');
      cards[0].querySelector('h3').textContent = 'Leh, Nubra valley, Pangong lake and Tso Moriri high-altitude circuit by road';
      cards[0].querySelector('.text-price').textContent = '₹1,24,500';
      const dds = cards[0].querySelectorAll('dd'); dds[0].textContent = '₹1,02,400';
      cards[0].querySelector('p .price.order-last').textContent = '₹12,450';
      if (cards[1]) { cards[1].querySelector('.text-price').textContent = '₹10,24,500'; }
    });
    await page.evaluate(() => { const a = document.querySelector('#trips article'); scrollTo({ top: a.getBoundingClientRect().top + scrollY - 80, behavior: 'instant' }); }); await page.waitForTimeout(250);
    await shot(page, `stress-${v}-card`);
    data.stress[v] = await page.evaluate(measure).then((m) => ({ overflow: m.docW - m.viewW, cards: m.cards.slice(0, 3) }));
    await page.context().close();
  }
  save('stress');
}

await browser.close();
console.log('done');
