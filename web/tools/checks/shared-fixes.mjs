// Checks for the shared fixes of the December review (design/REVIEW-FIXES.md, section S). One or more per item.
// The enquiry endpoint is mocked here, so no lead is written.
// Run: BASE=http://127.0.0.1:8000 node tools/checks/shared-fixes.mjs   (local server must be up)
import { launch, open, BASE, fillQuote } from './lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const browser = await launch();
// "Stays" is in the menu only when config.php has stays_nav on: read the home page to see which this server is.
const STAYS = /id="ur-nav"[\s\S]*?href="\/stays\/"[\s\S]*?<\/nav>/.test(await (await fetch(BASE + '/?loader=off')).text());
const mock = (page, status, body, delay = 0) => page.route('**/api/lead.php', async (r) => { if (delay) await new Promise((f) => setTimeout(f, delay)); r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }); });
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const OFF = '?loader=off'; // the home page without its intro: these checks are about the page
const sheetOpen = (page) => page.evaluate(() => document.querySelector('.ur-sheet').open);
const sendLabel = (page, form = '#quote-form') => page.evaluate((f) => document.querySelector(f + ' [data-form-send]').textContent.trim(), form);
const QUOTE = 'Send — get my quote in 24 hours', CUSTOM = 'Send — plan my custom trip';
const FAMILY_PAGES = ['/' + OFF, '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/how-it-works/', '/about/', '/payment-terms/', '/cancellation-policy/', '/privacy/'];

/* S1. site.js never arrives: the form is in the page and the menu is a row of links. */
{
  const { ctx, page } = await open(browser);
  page._allow404 = true;
  await page.route('**/assets/js/site.js*', (r) => r.abort());
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'load' });
  await settle(page, 300);
  const s = await page.evaluate(() => ({
    cls: document.documentElement.className,
    form: (() => { const f = document.querySelector('#quote-form'), r = f.getBoundingClientRect(); return r.height > 200 && getComputedStyle(document.querySelector('.ur-sheet')).position === 'static'; })(),
    links: [...document.querySelectorAll('#ur-nav a')].filter((a) => a.getBoundingClientRect().height > 0).length,
    menu: getComputedStyle(document.querySelector('[data-menu-toggle]')).display,
    method: document.querySelector('#quote-form').method,
  }));
  ok('S1 site.js blocked: the "js" class comes off, the form is in the page, the menu links show', s.cls === '' && s.form && s.links === (STAYS ? 5 : 4) && s.menu === 'none' && s.method === 'post', JSON.stringify(s));
  await ctx.close();
}
{
  const { ctx, page, errors } = await open(browser);
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'load' });
  await settle(page, 300);
  ok('S1 site.js loaded: the "js" class stays', await page.evaluate(() => document.documentElement.classList.contains('js') && window.UR_JS === 1 && getComputedStyle(document.querySelector('.ur-sheet')).display === 'none'), errors.join(' | '));
  await ctx.close();
}

/* S2. A throw while the headline words are hidden shows them again. */
{
  const { ctx, page } = await open(browser);
  await page.addInitScript(() => {
    performance.getEntriesByType = ((real) => (t) => (t === 'paint' ? [] : real(t)))(performance.getEntriesByType.bind(performance)); // "not yet painted": the headline rises
    let lib;
    Object.defineProperty(window, 'anime', { configurable: true, get: () => lib, set: (v) => { lib = Object.assign({}, v, { animate: (t, o) => { if (t && t[0] && t[0].classList && t[0].classList.contains('ur-word')) { window.__threw = true; throw new Error('test: animate failed'); } return v.animate(t, o); } }); } });
  });
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' });
  await settle(page, 500);
  const s = await page.evaluate(() => ({ threw: !!window.__threw, motion: document.documentElement.classList.contains('motion'), words: document.querySelectorAll('.ur-word').length, hidden: [...document.querySelectorAll('.ur-word, h1')].filter((w) => getComputedStyle(w).opacity !== '1').length }));
  ok('S2 animate throws after the headline words are hidden: motion goes off and every word shows', s.threw && !s.motion && s.hidden === 0, JSON.stringify(s));
  await ctx.close();
}

/* S2. A throw while showing the sent state is not swallowed: the visitor still learns the request was received. */
{
  const { ctx, page } = await open(browser);
  await mock(page, 200, { ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=t' });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await fillQuote(page);
  await page.evaluate(() => document.querySelector('[data-form-done="quote-form"] [data-done-ref]').remove()); // the sent state can no longer be drawn
  await page.click('#quote-form [data-form-send]'); await settle(page, 800);
  const s = await page.evaluate(() => { const a = document.querySelector('#quote-form [data-form-alert]'); return { shown: !a.hidden, text: a.textContent, wa: (a.querySelector('a') || {}).href || '', busy: document.querySelector('#quote-form [data-form-send]').disabled }; });
  ok('S2 a throw inside the sent state: the reference is still shown, nothing says it failed', s.shown && s.text.includes('Your request was received: UR-2701-0042') && !/Couldn’t send/.test(s.text) && decodeURIComponent(s.wa).includes('UR-2701-0042') && !s.busy, JSON.stringify(s));
  await ctx.close();
}

/* S2. Forward after closing the sheet does not leave history.state.urQuote set with the sheet closed. */
{
  const { ctx, page } = await open(browser);
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  const url = page.url();
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await page.click('[data-sheet-close]'); await settle(page);
  await page.goForward().catch(() => {}); await settle(page, 600);
  const a = await page.evaluate(() => ({ state: history.state, open: document.querySelector('.ur-sheet').open, href: location.href }));
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await page.goBack(); await settle(page);
  const b = await page.evaluate(() => ({ state: history.state, open: document.querySelector('.ur-sheet').open, href: location.href }));
  ok('S2 Forward after closing: no urQuote state with the sheet closed; the sheet still opens and Back still closes it', !a.open && !(a.state && a.state.urQuote) && a.href === url && !b.open && !(b.state && b.state.urQuote) && b.href === url, JSON.stringify([a, b]));
  await ctx.close();
}

/* S3. 429 and 403 carry the typed answers to WhatsApp; only 503 uses the server's link. "try again", never "tap to retry". */
for (const [code, body, want] of [
  [429, { ok: false, error: 'Too many attempts. Message us on WhatsApp instead.', wa_url: 'https://wa.me/919509155179?text=generic' }, { own: true, retry: false }],
  [403, { ok: false, error: 'This form can only be sent from unraveledroad.com.', wa_url: 'https://wa.me/919509155179?text=generic' }, { own: true, retry: false }],
  [503, { ok: false, error: 'We could not save this. Message us on WhatsApp instead.', wa_url: 'https://wa.me/919509155179?text=generic' }, { own: false, retry: true }],
  [0, null, { own: true, retry: true }],
]) {
  const { ctx, page } = await open(browser);
  page._allow404 = true;
  if (code) await mock(page, code, body); else await page.route('**/api/lead.php', (r) => r.abort());
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await fillQuote(page);
  await page.click('#quote-form [data-form-send]'); await settle(page, 900);
  const s = await page.evaluate(() => { const a = document.querySelector('#quote-form [data-form-alert]'); return { text: a.textContent, wa: decodeURIComponent(a.querySelector('.ur-actions a').href), retry: !!a.querySelector('button[type=submit]'), done: !document.querySelector('[data-form-done="quote-form"]').hidden }; });
  const own = s.wa.includes('Asha Verma') && s.wa.includes('Goa Couple Getaway') && s.wa.includes('from Delhi');
  ok(`S3 ${code || 'no answer'}: WhatsApp link ${want.own ? 'carries the typed answers' : 'is the server’s'}, "Try again" ${want.retry ? 'offered' : 'not offered'}, no "tap to retry"`,
    !s.done && own === want.own && (want.own || s.wa.endsWith('text=generic')) && s.retry === want.retry && !/tap to retry/i.test(s.text) && (code !== 0 || /try again, or message us on WhatsApp/.test(s.text)), JSON.stringify(s));
  await ctx.close();
}

/* S6. The header stays on screen from 1024 px, and scrolls away on phones. */
for (const [w, h, sticky] of [[1440, 900, true], [1024, 768, true], [390, 844, false]]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
  await page.goto(BASE + '/how-it-works/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 1400)); await settle(page, 500);
  const s = await page.evaluate(() => { const hd = document.querySelector('.ur-header').getBoundingClientRect(); const b = [...document.querySelectorAll('.ur-header [data-quote-open]')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0); return { top: Math.round(hd.top), bottom: Math.round(hd.bottom), cta: !!b && b.top >= 0 && b.bottom <= innerHeight, y: scrollY, hh: getComputedStyle(document.documentElement).getPropertyValue('--ur-header-h').trim() }; });
  ok(`S6 ${w}x${h}: header ${sticky ? 'stays on screen with "Plan my trip", and --ur-header-h is its height' : 'scrolls away'}`, s.y > 1000 && (sticky ? s.top === 0 && s.cta && s.hh === s.bottom + 'px' : s.bottom <= 0 && s.hh === '0px'), JSON.stringify(s));
  if (sticky && w === 1440) {
    // Shift+Tab up the page: a link brought into view must not be under the header
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(page, 300);
    await page.evaluate(() => { const a = [...document.querySelectorAll('.ur-footer a')]; a[0].focus(); });
    const under = [];
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Shift+Tab'); await settle(page, 60);
      const r = await page.evaluate(() => { const a = document.activeElement, hd = document.querySelector('.ur-header'); if (!a || a === document.body || hd.contains(a)) return null; const r = a.getBoundingClientRect(); return r.top < hd.getBoundingClientRect().bottom - 1 ? (a.textContent || a.name || a.tagName).trim().slice(0, 30) + ' top ' + Math.round(r.top) : ''; });
      if (r === null) break;
      if (r) under.push(r);
    }
    ok('S6 1440: Shift+Tab up the page never puts the focused element under the sticky header', under.length === 0, under.join(' | '));
  }
  await ctx.close();
}

/* S7. Shared headings, the one outline-button size and the closing band, on every family. */
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
  const bad = { head: [], eyebrow: [], ghost: [], band: [], yellow: [] };
  for (const path of FAMILY_PAGES) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(page, 500); // the bottom bar is on
    const r = await page.evaluate(() => {
      const seen = (e) => e.getClientRects().length > 0;
      const css = (e) => getComputedStyle(e);
      const head = [...document.querySelectorAll('main h2, main h3')].filter((e) => seen(e) && !e.closest('.ur-closing')).filter((e) => { const c = css(e); return !/^"?Anek Latin/.test(c.fontFamily) || c.fontStretch !== '100%' || c.fontWeight !== '700' || (e.tagName === 'H3' && c.fontSize !== '21px') || (e.tagName === 'H2' && Math.abs(parseFloat(c.fontSize) - Math.min(44, Math.max(26, 19.2 + innerWidth * 0.022))) > 0.6); })
        .map((e) => { const c = css(e); return `${e.tagName} "${e.textContent.trim().slice(0, 24)}" ${c.fontFamily.split(',')[0]} ${c.fontSize} ${c.fontWeight} ${c.fontStretch}`; });
      const eyebrow = [...document.querySelectorAll('.ur-eyebrow')].filter(seen).filter((e) => { const c = css(e); return c.fontSize !== '14px' || c.fontWeight !== '600' || c.fontStretch !== '100%' || c.letterSpacing !== '1.12px' || !/^"?Anek Latin/.test(c.fontFamily); })
        .map((e) => { const c = css(e); return `"${e.textContent.trim().slice(0, 24)}" ${c.fontSize} ${c.fontWeight} ${c.fontStretch} ${c.letterSpacing}`; });
      const ghost = [...document.querySelectorAll('.ur-btn--ghost')].filter(seen).filter((e) => { const c = css(e), r = e.getBoundingClientRect(); return r.height < 48 || (r.height > 48.5 && r.height < 60) || c.paddingLeft !== '24px' || c.paddingRight !== '24px' || c.minHeight !== '48px'; })
        .map((e) => `"${e.textContent.trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().height)} px tall, padding ${css(e).paddingLeft}`);
      const bands = [...document.querySelectorAll('.ur-closing')], b = bands[0], band = [];
      if (bands.length !== 1) band.push(bands.length + ' closing bands');
      else {
        const btn = b.querySelector('.ur-btn'), c = css(btn), h2 = b.querySelector('h2'), bar = document.querySelector('.ur-bar');
        const barOn = !!bar && css(bar).display !== 'none' && bar.classList.contains('is-on');
        if (b.nextElementSibling || b.parentElement.id !== 'main') band.push('not the last thing in main');
        if (css(b).backgroundColor !== 'rgb(26, 45, 78)') band.push('not navy: ' + css(b).backgroundColor);
        if (![...b.querySelectorAll('h2, p, .ur-actions')].every((e) => ['left', 'start'].includes(css(e).textAlign)) || css(b.querySelector('.ur-actions')).justifyContent === 'center') band.push('not left-aligned');
        if (h2.getBoundingClientRect().left - b.querySelector('.ur-wrap').getBoundingClientRect().left > parseFloat(css(b.querySelector('.ur-wrap')).paddingLeft) + 1) band.push('heading not at the left edge');
        if (!/Chat on WhatsApp/.test(b.textContent) || !/We reply 9 AM–9 PM, usually within the hour\./.test(b.textContent)) band.push('WhatsApp link or reply hours missing');
        if (!['Plan my custom trip', 'Get my quote'].includes(btn.textContent.trim())) band.push('button reads "' + btn.textContent.trim() + '"');
        if (btn.textContent.trim() === 'Plan my custom trip' && btn.getAttribute('href') !== '/custom-trip/') band.push('button does not link to /custom-trip/');
        const yellow = c.backgroundColor === 'rgb(235, 204, 40)';
        if (innerWidth < 1024 ? yellow === barOn : !yellow) band.push(`button ${yellow ? 'yellow' : 'outline'} with the bottom bar ${barOn ? 'on' : 'off'}`);
      }
      // with the band's button in the middle of the screen, is another yellow button on screen with it?
      const yellow = [];
      if (b && b.querySelector('.ur-btn')) {
        b.querySelector('.ur-btn').scrollIntoView({ block: 'center' });
        document.querySelectorAll('.ur-btn--primary').forEach((e) => { const r = e.getBoundingClientRect(); if (seen(e) && css(e).backgroundColor === 'rgb(235, 204, 40)' && css(e).visibility !== 'hidden' && r.top < innerHeight && r.bottom > 0) yellow.push(e.textContent.trim().slice(0, 30)); });
      }
      return { head, eyebrow, ghost, band, yellow: yellow.length > 1 ? [yellow.join(' + ')] : [] };
    });
    for (const k of Object.keys(bad)) r[k].forEach((x) => bad[k].push(path + ': ' + x));
  }
  ok(`S7 ${w}: h2 and h3 are Anek Latin, normal width, weight 700, one size, on every family`, bad.head.length === 0, bad.head.slice(0, 12).join(' | '));
  ok(`S7 ${w}: every eyebrow is 14 px, weight 600, letter-spacing .08em`, bad.eyebrow.length === 0, bad.eyebrow.slice(0, 12).join(' | '));
  ok(`S7 ${w}: every outline button is 48 px tall with 24 px side padding`, bad.ghost.length === 0, bad.ghost.slice(0, 12).join(' | '));
  ok(`S7 ${w}: one closing band per page, navy, left-aligned, last in main, ${w < 1024 ? 'outline button while the bar is on' : 'yellow button'}`, bad.band.length === 0, bad.band.slice(0, 12).join(' | '));
  ok(`S7 ${w}: the closing band's button is the only yellow button on screen with it (a page-layout matter: the band itself is as specified)`, bad.yellow.length === 0, bad.yellow.slice(0, 12).join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open(browser);
  page._allow404 = true;
  const none = [];
  for (const path of ['/custom-trip/', '/thank-you/', '/nope/']) { await page.goto(BASE + path, { waitUntil: 'load' }); if (await page.locator('.ur-closing').count()) none.push(path); }
  ok('S7 no closing band on /custom-trip/, /thank-you/ and the 404', none.length === 0, none.join(' '));
  await ctx.close();
}

/* S8a. The send label follows the entry point. */
{
  const { ctx, page } = await open(browser, { viewport: { width: 360, height: 640 } });
  await page.goto(BASE + '/' + OFF, { waitUntil: 'networkidle' });
  const seen = {};
  await page.click('.ur-header__plan'); await settle(page);
  seen.header = await sendLabel(page);
  seen.headerTitle = await page.evaluate(() => document.querySelector('[data-sheet-title]').textContent);
  await page.fill('#quote-form-where', 'Spiti');
  seen.typed = await sendLabel(page);
  await page.fill('#quote-form-where', '');
  seen.cleared = await sendLabel(page);
  await page.keyboard.press('Escape'); await settle(page);
  await page.evaluate(() => UR.openQuote({ type: 'custom' })); await settle(page);
  seen.custom = await sendLabel(page);
  seen.customTitle = await page.evaluate(() => document.querySelector('[data-sheet-title]').textContent);
  await page.selectOption('#quote-form-trip', 'kashmir-couple');
  seen.customThenTrip = await sendLabel(page);
  await page.keyboard.press('Escape'); await settle(page);
  await page.evaluate(() => UR.openQuote({ package: 'goa-couple-getaway' })); await settle(page);
  seen.trip = await sendLabel(page);
  await page.selectOption('#quote-form-trip', '');
  seen.tripThenNone = await sendLabel(page);
  // one line at 360 px, on step 2, for both wordings
  await page.selectOption('#quote-form-trip', 'goa-couple-getaway');
  await page.selectOption('#quote-form-month', { index: 1 });
  await page.check('#quote-form [name=hub][value=delhi]', { force: true });
  await page.click('#quote-form [data-form-next]'); await settle(page, 600);
  const lines = async () => page.evaluate(() => { const b = document.querySelector('#quote-form [data-form-send]'), r = document.createRange(); r.selectNodeContents(b); return { rects: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, height: Math.round(b.getBoundingClientRect().height), text: b.textContent }; });
  seen.oneLineQuote = await lines();
  await page.keyboard.press('Escape'); await settle(page);
  await page.evaluate(() => UR.openQuote({ type: 'custom' })); await settle(page);
  seen.oneLineCustom = await lines();
  ok('S8a opened from the header (no trip): "Send — get my quote in 24 hours" under the title "Get my quote"', seen.header === QUOTE && seen.headerTitle === 'Get my quote', JSON.stringify(seen));
  ok('S8a "Where do you want to go?" filled with no trip: the custom wording, and back when it is emptied', seen.typed === CUSTOM && seen.cleared === QUOTE, `${seen.typed} / ${seen.cleared}`);
  ok('S8a opened from a custom-trip control: "Send — plan my custom trip"; choosing a trip makes it a quote', seen.custom === CUSTOM && seen.customTitle === 'Plan my custom trip' && seen.customThenTrip === QUOTE, `${seen.custom} / ${seen.customThenTrip}`);
  ok('S8a opened for a trip: the quote wording, also after the trip is unset', seen.trip === QUOTE && seen.tripThenNone === QUOTE, `${seen.trip} / ${seen.tripThenNone}`);
  ok('S8a the send label is on one line at 360 px, both wordings', seen.oneLineQuote.rects === 1 && seen.oneLineQuote.height === 48 && seen.oneLineQuote.text === QUOTE && seen.oneLineCustom.rects === 1 && seen.oneLineCustom.height === 48 && seen.oneLineCustom.text === CUSTOM, JSON.stringify([seen.oneLineQuote, seen.oneLineCustom]));
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'networkidle' });
  ok('S8a the form on /custom-trip/: the custom wording', (await sendLabel(page, '#custom')) === CUSTOM, await sendLabel(page, '#custom'));
  ok('S15 the custom-trip field is labelled "Where do you want to go?"', await page.evaluate(() => [...document.querySelectorAll('label[for$="-where"]')].every((l) => l.firstChild.textContent.trim() === 'Where do you want to go?') && document.querySelectorAll('label[for$="-where"]').length === 2));
  await ctx.close();
}
{
  const { ctx, page } = await open(browser, { javaScriptEnabled: false });
  await page.goto(BASE + '/' + OFF, { waitUntil: 'load' });
  const home = (await page.locator('#quote-form [data-form-send]').textContent()).trim();
  await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' });
  const custom = (await page.locator('#custom [data-form-send]').textContent()).trim();
  ok('S8a without JavaScript: the form at the foot of the home page says quote, the one on /custom-trip/ says custom', home === QUOTE && custom === CUSTOM, `${home} / ${custom}`);
  await ctx.close();
}

/* S8b, S8c. The action row is pinned on phones, and no focused field is hidden under the head or the row. */
for (const [w, h] of [[360, 640], [390, 844]]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  const inView = (sel) => page.evaluate((s) => { const b = document.querySelector(s), r = b.getBoundingClientRect(), d = document.querySelector('.ur-sheet'), dr = d.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height > 0 && r.top >= dr.top && r.bottom <= innerHeight + 0.5 && (top === b || b.contains(top)) ? '' : `${s} at ${Math.round(r.top)}–${Math.round(r.bottom)} of ${innerHeight}`; }, sel);
  const scrollTo = (f) => page.evaluate((f) => { const d = document.querySelector('.ur-sheet'); d.scrollTop = (d.scrollHeight - d.clientHeight) * f; }, f);
  const miss = [];
  for (const f of [0, 0.5, 1]) { await scrollTo(f); const m = await inView('#quote-form [data-form-next]'); if (m) miss.push('step 1, scrolled ' + f + ': ' + m); }
  await scrollTo(0);
  await page.selectOption('#quote-form-month', { index: 1 });
  await page.check('#quote-form [name=hub][value=delhi]', { force: true });
  await page.click('#quote-form [data-form-next]'); await settle(page, 600);
  for (const f of [0, 0.5, 1]) { await scrollTo(f); for (const sel of ['#quote-form [data-form-send]', '#quote-form [data-form-back]']) { const m = await inView(sel); if (m) miss.push('step 2, scrolled ' + f + ': ' + m); } }
  ok(`S8b ${w}x${h}: Next, then Back and Send, are in view wherever the sheet is scrolled`, miss.length === 0, miss.join(' | '));

  // Shift+Tab from the end of step 2 to the top, then Tab down again: the focused control is always clear of the head and the row
  const hiddenNow = () => page.evaluate(() => {
    const a = document.activeElement, d = document.querySelector('.ur-sheet');
    if (!d.contains(a) || a === d) return null;
    const head = document.querySelector('.ur-sheet__head'), row = document.querySelector('#quote-form .ur-form__actions');
    if (head.contains(a) || row.contains(a)) return '';
    const box = (a.closest('.ur-chip') || a.closest('.ur-check') || a).getBoundingClientRect(), dr = d.getBoundingClientRect(), rr = row.getBoundingClientRect();
    const sticky = (e) => getComputedStyle(e).position === 'sticky';
    const top = sticky(head) ? head.getBoundingClientRect().bottom : dr.top;
    const pinned = sticky(row) && rr.bottom > dr.bottom - 2 && !!(row.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING); // the row is over the content, and this field is content above it
    const bottom = pinned ? rr.top : Math.min(innerHeight, dr.bottom);
    return box.top < top - 1 || box.bottom > bottom + 1 ? `${a.name || a.id || a.tagName} ${Math.round(box.top)}–${Math.round(box.bottom)} outside ${Math.round(top)}–${Math.round(bottom)}` : '';
  });
  const hid = [];
  for (const step of [2, 1]) {
    if (step === 1) { await page.click('#quote-form [data-form-back]'); await settle(page, 600); await page.click('#quote-form [data-when-toggle]'); }
    await scrollTo(1);
    await page.focus(step === 2 ? '#quote-form [name=consent]' : '#quote-form [name=hub][value=self]');
    for (let i = 0; i < 14; i++) { await page.keyboard.press('Shift+Tab'); await settle(page, 90); const r = await hiddenNow(); if (r === null) break; if (r) hid.push(`step ${step} Shift+Tab: ${r}`); }
    for (let i = 0; i < 16; i++) { await page.keyboard.press('Tab'); await settle(page, 90); const r = await hiddenNow(); if (r === null) break; if (r) hid.push(`step ${step} Tab: ${r}`); }
  }
  ok(`S8c ${w}x${h}: Shift+Tab and Tab through both steps never hide the focused field`, hid.length === 0, hid.slice(0, 8).join(' | '));
  await ctx.close();
}

/* S8d. Exact dates at 320 px: no sideways scroll in the sheet. */
for (const w of [320, 360]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: 640 } });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await page.click('#quote-form [data-when-toggle]'); await settle(page, 200);
  const s = await page.evaluate(() => { const d = document.querySelector('.ur-sheet'), dr = d.getBoundingClientRect(); return { sheet: d.scrollWidth - d.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth, out: [...d.querySelectorAll('.ur-dates input')].filter((i) => { const r = i.getBoundingClientRect(); return r.width < 120 || r.left < dr.left + 15 || r.right > dr.right - 15; }).length, cols: getComputedStyle(d.querySelector('.ur-dates')).gridTemplateColumns }; });
  ok(`S8d ${w} px with "Use exact dates": no sideways scroll in the sheet, both date fields inside it`, s.sheet === 0 && s.page === 0 && s.out === 0, JSON.stringify(s));
  await ctx.close();
}

/* S8e. Under 480 px tall: the sheet head does not stick and the bottom bar is not shown. */
for (const [w, h] of [[844, 390], [568, 320]]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 2000)); await settle(page, 500);
  const bar = await page.evaluate(() => getComputedStyle(document.querySelector('.ur-bar')).display);
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  const s = await page.evaluate(() => { const d = document.querySelector('.ur-sheet'); d.scrollTop = 300; const head = document.querySelector('.ur-sheet__head'); return { pos: getComputedStyle(head).position, headBottom: Math.round(head.getBoundingClientRect().bottom - d.getBoundingClientRect().top), pad: getComputedStyle(document.documentElement).scrollPaddingBottom }; });
  ok(`S8e ${w}x${h}: sheet head not sticky (it scrolls away), bottom bar not shown`, bar === 'none' && s.pos === 'static' && s.headBottom <= 0 && ['0px', 'auto'].includes(s.pad), JSON.stringify({ bar, ...s }));
  await ctx.close();
}

/* S9. Phones: a focused link is never under the bottom bar. The bar is a nav called "Quick actions". */
{
  const { ctx, page } = await open(browser);
  const under = [];
  let barSeen = 0;
  for (const path of ['/' + OFF, '/trips/', '/about/']) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press('Tab'); await settle(page, 420); // the bar slides in over 350 ms
      const r = await page.evaluate(() => { const a = document.activeElement, bar = document.querySelector('.ur-bar'); if (!a || a === document.body) return null; if (!bar.classList.contains('is-on') || bar.contains(a)) return ''; const r = (a.closest('.ur-chip') || a).getBoundingClientRect(), top = bar.getBoundingClientRect().top; return r.bottom > top + 1 ? (a.textContent || a.name || a.tagName).trim().slice(0, 30) + ` ${Math.round(r.top)}–${Math.round(r.bottom)}, bar from ${Math.round(top)}` : 'clear'; });
      if (r === null) break;
      if (r === 'clear') barSeen++; else if (r) under.push(path + ': ' + r);
    }
  }
  ok('S9 390x844: Tab through three pages, no focused element is under the bottom bar', under.length === 0 && barSeen > 20, `${barSeen} focus stops with the bar on` + (under.length ? ' | ' + under.slice(0, 8).join(' | ') : ''));
  ok('S9 the bottom bar is a <nav aria-label="Quick actions">', await page.evaluate(() => { const b = document.querySelector('.ur-bar'); return b.tagName === 'NAV' && b.getAttribute('aria-label') === 'Quick actions'; }));
  await ctx.close();
}

/* S10. Forced colours: a chosen chip looks different from the others. */
{
  const { ctx, page } = await open(browser, { forcedColors: 'active' });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  await page.check('#quote-form [name=hub][value=delhi]', { force: true }); await settle(page, 400);
  const s = await page.evaluate(() => { const c = (v) => { const x = getComputedStyle(document.querySelector(`#quote-form [name=hub][value=${v}] + span`)); return [x.backgroundColor, x.color, x.borderTopColor].join(' '); }; return { forced: matchMedia('(forced-colors: active)').matches, on: c('delhi'), off: c('jaipur') }; });
  ok('S10 forced colours: the chosen chip differs from the others in background, text and border', s.forced && s.on.split(' rgb').every((v, i) => v !== s.off.split(' rgb')[i]), JSON.stringify(s));
  await ctx.close();
}

/* S11, S12. The travellers note; the sent state. */
{
  const { ctx, page } = await open(browser);
  await mock(page, 200, { ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=t' }, 700);
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.evaluate(() => UR.openQuote({})); await settle(page);
  const note = () => page.evaluate(() => { const n = document.querySelector('#quote-form [data-pax-note]'), i = document.querySelector('#quote-form-pax'); return { text: n.textContent, live: n.getAttribute('aria-live'), described: i.getAttribute('aria-describedby').split(' ').includes(n.id), rendered: getComputedStyle(n).display !== 'none', height: Math.round(n.getBoundingClientRect().height) }; });
  const at2 = await note();
  await page.fill('#quote-form-pax', '11');
  const at11 = await note();
  await page.fill('#quote-form-pax', '10');
  const at10 = await note();
  ok('S11 travellers note: empty (so not read out) at 2 and at 10, the full sentence at 11, element always rendered', at2.text === '' && at10.text === '' && at2.rendered && at2.described && at2.live === 'polite' && at11.text === 'We run groups of 8–10. Tell us more and we’ll suggest a split or a private trip.' && at11.height > 0, JSON.stringify([at2, at11, at10]));
  await page.fill('#quote-form-pax', '2');
  await fillQuote(page);
  await page.click('#quote-form [data-form-send]'); await settle(page, 250);
  const sending = await page.evaluate(() => { const s = document.querySelector('#quote-form [data-form-status]'); return { role: s.getAttribute('role'), text: s.textContent }; });
  await settle(page, 1300);
  const done = await page.evaluate(() => { const d = document.querySelector('[data-form-done="quote-form"]'), ref = document.getElementById(d.getAttribute('aria-describedby')); return { shown: !d.hidden, first: d.textContent.trim().slice(0, 12), described: ref ? ref.textContent.replace(/\s+/g, ' ').trim() : null, before: !!(d.querySelector('.ur-done__title').compareDocumentPosition(d.querySelector('[data-done-wa]')) & Node.DOCUMENT_POSITION_FOLLOWING), status: document.querySelector('#quote-form [data-form-status]').textContent, focus: document.activeElement === d }; });
  ok('S12 "Sending…" is announced through a role="status" element, and cleared afterwards', sending.role === 'status' && sending.text === 'Sending…' && done.status === '', JSON.stringify(sending));
  ok('S12 sent state: starts with "You’re done.", above the WhatsApp button; the box is described by its reference line', done.shown && done.focus && done.first === 'You’re done.' && done.before && done.described === 'Got it, Asha Verma. Your request: UR-2701-0042', JSON.stringify(done));
  await ctx.close();
}

/* S13. Header: the source order is the order on screen. "Trips" is aria-current="true" on a trip page. */
for (const [w, h, want] of [[390, 844, 'Unraveled Road, home|Plan my trip|Menu'], [360, 640, 'Unraveled Road, home|Plan my trip|Menu'], [1440, 900, 'Unraveled Road, home|Trips|' + (STAYS ? 'Stays|' : '') + 'How it works|About|Chat on WhatsApp|Plan my trip']]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h } });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  const s = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.ur-header a, .ur-header button')].filter((e) => e.getClientRects().length);
    const name = (e) => (e.querySelector('img') ? e.querySelector('img').alt : e.textContent.trim());
    const byScreen = els.slice().sort((a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return Math.abs(x.top - y.top) > 30 ? x.top - y.top : x.left - y.left; });
    return { source: els.map(name).join('|'), screen: byScreen.map(name).join('|') };
  });
  const tabbed = [];
  await page.keyboard.press('Tab'); // "Skip to content"
  for (let i = 0; i < want.split('|').length; i++) { await page.keyboard.press('Tab'); tabbed.push(await page.evaluate(() => { const a = document.activeElement; return a.querySelector('img') ? a.querySelector('img').alt : a.textContent.trim(); })); }
  ok(`S13 ${w}: header source order, screen order and Tab order are the same`, s.source === want && s.screen === want && tabbed.join('|') === want, JSON.stringify({ ...s, tabbed: tabbed.join('|') }));
  if (w === 1440) {
    const cur = async (path) => { await page.goto(BASE + path, { waitUntil: 'load' }); return page.evaluate(() => [...document.querySelectorAll('#ur-nav a')].map((a) => a.getAttribute('aria-current') || '-').join(' ')); };
    const trip = await cur('/trips/kashmir-couple/'), list = await cur('/trips/'), about = await cur('/about/');
    ok('S13 "Trips" is aria-current="true" on a trip page and "page" on /trips/', trip === (STAYS ? 'true - - - -' : 'true - - -') && list === (STAYS ? 'page - - - -' : 'page - - -') && about === (STAYS ? '- - - page -' : '- - page -'), `${trip} | ${list} | ${about}`);
    const year = await page.evaluate(() => document.querySelector('.ur-footer__end').textContent);
    const now = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date());
    ok('S14 the footer year is this year', year.includes('© ' + now + ' Unraveled Road'), year.replace(/\s+/g, ' '));
  }
  await ctx.close();
}

await browser.close();
console.log(out.join('\n'));
const failed = out.filter((l) => l.startsWith('FAIL')).length;
console.log(`\n${out.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
