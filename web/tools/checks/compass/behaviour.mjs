// Behaviour checks for the compass pages (/trips/ and one open trip).
// Run: BASE=http://127.0.0.1:8022 node tools/checks/compass/behaviour.mjs   (local server must be up)
// The endpoint is mocked everywhere except the one no-JavaScript send, which WRITES ONE TEST LEAD
// (a made-up person) to private_leads/. Pass --no-send to skip it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, open, BASE, fillQuote } from '../lib.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const TRIPS = ['goa-couple-getaway', 'kashmir-couple', 'jaisalmer-desert-camp'];
const EXPECT = { // whole degrees, km to the nearest 10: see bearings.mjs for the hand checks
  jaipur: { 'goa-couple-getaway': [189, '1,290'], 'kashmir-couple': [353, '800'], 'jaisalmer-desert-camp': [271, '480'], meghalaya: [92, '1,610'] },
  delhi: { 'goa-couple-getaway': [194, '1,500'], 'kashmir-couple': [340, '650'], 'jaisalmer-desert-camp': [255, '650'], meghalaya: [100, '1,490'] },
};
const mock = (page) => page.route('**/api/lead.php', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=Hi' }) }));
const side = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/* What the page shows for every place, read from the document. */
const figures = (page) => page.evaluate(() => {
  const o = {};
  document.querySelectorAll('[data-cp-row]').forEach((r) => {
    const s = r.getAttribute('data-cp-row');
    o[s] = [+r.querySelector('[data-cp-deg]').textContent, r.querySelector('[data-cp-km]').textContent];
  });
  return o;
});
const rot = (page, sel) => page.evaluate((s) => { const m = /rotate\((-?[\d.]+)deg\)/.exec(document.querySelector(s).style.transform); return m ? ((Math.round(+m[1]) % 360) + 360) % 360 : null; }, sel);
/* Anything a visitor cannot see although it is laid out: opacity 0 or visibility hidden, inside <main>. */
const unseen = (page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => {
  if (el.closest('.cp-mark__hit,[hidden],.ur-vh,.ur-hp') || !el.getClientRects().length) return false;
  let n = el, op = 1;
  while (n && n !== document.body) { op *= +getComputedStyle(n).opacity; n = n.parentElement; }
  return op < 0.2 || getComputedStyle(el).visibility === 'hidden';
}).filter((el) => !el.matches('.cp-mark__halo') && el.textContent.trim().length + (el.tagName === 'path' ? 1 : 0) > 0).map((el) => (el.className.baseVal ?? el.className) || el.tagName).slice(0, 6));
/* Scroll the whole page in steps, so everything that waits to be seen has been seen. */
const walk = async (page) => { const h = await page.evaluate(() => document.body.scrollHeight); for (let y = 0; y < h; y += 350) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(140); } await page.waitForTimeout(1900); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500); };
const browser = await launch();
try {

/* ---------- routes ---------- */
{
  const { ctx, page } = await open(browser);
  page._allow404 = true;
  for (const u of ['/trips/', ...TRIPS.map((s) => `/trips/${s}/`), '/trips/?hub=delhi', `/trips/${TRIPS[0]}/?hub=delhi`]) {
    const r = await page.goto(BASE + u);
    ok(`200 ${u}`, r.status() === 200);
  }
  const r = await page.goto(BASE + '/trips/no-such-trip/');
  ok('unknown trip slug answers 404 with the 404 page', r.status() === 404 && !(await page.$('[data-cp]')) && (await page.title()) !== '' && !!(await page.$('.ur-header')), `${r.status()} "${await page.title()}"`);
  await ctx.close();
}

/* ---------- no sideways scroll at 320, 360 and 390 ---------- */
for (const width of [320, 360, 390]) {
  const { ctx, page } = await open(browser, { viewport: { width, height: 740 } });
  const res = [];
  for (const u of ['/trips/', '/trips/?hub=delhi', ...TRIPS.map((s) => `/trips/${s}/`), ...TRIPS.map((s) => `/trips/${s}/?hub=delhi`)]) {
    await page.goto(BASE + u, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    res.push(await side(page));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    res.push(await side(page));
  }
  ok(`${width} px: sideways scroll 0 on /trips/, the three trip pages and their ?hub=delhi states`, res.every((n) => n === 0), res.join(','));
  await ctx.close();
}

/* ---------- with JavaScript and motion: starting city, filter, needle, keyboard ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
  await mock(page);
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3200);
  const below = await unseen(page);
  await walk(page);
  ok('motion is on; what is below the screen waits, and after scrolling the whole page nothing is left hidden or split into letters', (await page.evaluate(() => document.documentElement.classList.contains('motion'))) && below.length > 0 && (await unseen(page)).length === 0 && await page.evaluate(() => !document.querySelector('.cp-char,.cp-wait') && ![...document.querySelectorAll('.cp-tick,.cp-d-nums text,.cp-mark__in,.cp-d-rose,.cp-ground,.cp-row')].some((el) => el.style.opacity || el.style.transform)), `waiting first: ${below.join(',')} | after: ${(await unseen(page)).join(',')}`);
  await page.hover('[data-cp-row="goa-couple-getaway"] h2');
  await page.waitForTimeout(1500);
  ok('Jaipur by default: figures in every row', JSON.stringify(await figures(page)) === JSON.stringify(EXPECT.jaipur), JSON.stringify(await figures(page)));
  ok('needle points at the first trip (Goa, 189°)', await rot(page, '.cp-dial [data-cp-needle]') === 189);

  // pointer: the needle follows the row under it
  await page.hover('[data-cp-row="kashmir-couple"] h2');
  await page.waitForTimeout(1800);
  ok('pointer on the Kashmir row: needle settles on 353°, readout says Kashmir', await rot(page, '.cp-dial [data-cp-needle]') === 353 && (await page.textContent('.cp-read [data-cp-name]')) === 'Kashmir' && (await page.textContent('.cp-read [data-cp-deg]')) === '353' && await page.evaluate(() => document.querySelector('.cp-mark.is-on').getAttribute('data-cp-mark') === 'kashmir-couple'));
  await page.hover('.cp-dial [data-cp-aim="jaisalmer-desert-camp"]');
  await page.waitForTimeout(1800);
  ok('pointer on a name on the dial: needle settles on it (Jaisalmer, 271°)', await rot(page, '.cp-dial [data-cp-needle]') === 271);

  // starting city
  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(2200);
  const u1 = new URL(page.url());
  ok('Delhi chip: ?hub=delhi is in the address', u1.searchParams.get('hub') === 'delhi', page.url());
  ok('Delhi chip: every bearing and distance is recomputed', JSON.stringify(await figures(page)) === JSON.stringify(EXPECT.delhi), JSON.stringify(await figures(page)));
  ok('Delhi chip: needle re-aims at the place it was on (the chips are now under the dial, so the page does not move: Jaisalmer, 255° from Delhi) and the marks move round the bezel', await rot(page, '.cp-dial [data-cp-needle]') === 255 && await page.evaluate(() => document.querySelector('.cp-mark.is-on').getAttribute('data-cp-mark') === 'jaisalmer-desert-camp') && await rot(page, '[data-cp-mark="kashmir-couple"]') === 340 && await rot(page, '[data-cp-mark="meghalaya"]') === 100, `needle ${await rot(page, '.cp-dial [data-cp-needle]')} kashmir ${await rot(page, '[data-cp-mark="kashmir-couple"]')} meghalaya ${await rot(page, '[data-cp-mark="meghalaya"]')}`);
  ok('Delhi chip: every "from" label says Delhi', await page.evaluate(() => [...document.querySelectorAll('[data-cp-hub]')].every((el) => el.textContent === 'Delhi')));
  const was = await page.evaluate(() => [...document.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => new URL(a.href).searchParams.get('text')));
  ok('Delhi chip: the prefilled WhatsApp message names the city (header, footer, bar, page, form)', was.filter((t) => t === 'Hi Unraveled Road, I’d like to plan a trip, starting from Delhi.').length >= 5 && !was.includes('Hi Unraveled Road, I’d like to plan a trip.'), [...new Set(was)].join(' | '));
  ok('Delhi chip: links to trip pages carry ?hub=delhi; the quote form starts from Delhi', await page.evaluate(() => [...document.querySelectorAll('a[data-cp-keep]')].every((a) => a.search === '?hub=delhi') && document.querySelector('#quote-form input[name=hub][value=delhi]').checked));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  ok('reload keeps Delhi', JSON.stringify(await figures(page)) === JSON.stringify(EXPECT.delhi) && await page.isChecked('input[name=hub][value=delhi]'));

  // who's travelling
  await page.click('label.ur-chip:has([data-cp-who=couple])');
  await page.waitForTimeout(900);
  const f1 = await page.evaluate(() => ({ hidden: [...document.querySelectorAll('[data-cp-row]')].filter((r) => r.hidden).map((r) => r.getAttribute('data-cp-row')), status: document.querySelector('[data-cp-status]').textContent, off: [...document.querySelectorAll('.cp-mark.is-off')].map((m) => m.getAttribute('data-cp-mark')), url: location.search }));
  ok('Couples: the small-group trip leaves the ledger, the status says so, its mark dims, the address keeps it', f1.hidden.join() === 'jaisalmer-desert-camp' && f1.status === 'Showing 2 of 3 open trips.' && f1.off.join() === 'jaisalmer-desert-camp' && /couple=1/.test(f1.url), JSON.stringify(f1));
  await page.click('[data-cp-wf]');
  await page.waitForTimeout(600);
  const wf = await page.evaluate(() => ({ note: !document.getElementById('cp-wf-note').hidden, text: document.getElementById('cp-wf-note').textContent, exp: document.querySelector('[data-cp-wf]').getAttribute('aria-expanded'), hidden: [...document.querySelectorAll('[data-cp-row]')].filter((r) => r.hidden).length, href: document.querySelector('#cp-wf-note a').href }));
  ok('Women-first opens the honest note and filters nothing', wf.note && wf.exp === 'true' && wf.hidden === 1 && wf.text.startsWith('Women-first trips — coming with a named female trip captain. Join the list') && wf.href.startsWith('https://wa.me/919509155179'), JSON.stringify(wf));
  await page.click('label.ur-chip:has([data-cp-who=couple])');
  await page.evaluate(() => document.querySelectorAll('[data-cp-row]:not(.cp-row--soon)').forEach((r) => r.setAttribute('data-type', 'family'))); // pretend no trip is for small groups
  await page.click('label.ur-chip:has([data-cp-who=group])');
  await page.waitForTimeout(700);
  const em = await page.evaluate(() => { const e = document.querySelector('[data-cp-empty]'); return { shown: !e.hidden, text: e.textContent, href: e.querySelector('a').getAttribute('href') }; });
  ok('empty filter result: "Nothing for this yet. Tell us what you want →" linking to /custom-trip/', em.shown && em.text === 'Nothing for this yet. Tell us what you want →' && em.href === '/custom-trip/', JSON.stringify(em));
  ok('no console errors on /trips/ (with JavaScript)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- keyboard ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
  await mock(page);
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.focus('.ur-header__cta');
  const seenEls = [], bad = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(420); // the focus mark on the dial fades in over 250 ms
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest('main')) return null;
      const ring = (n) => { const c = getComputedStyle(n); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2; };
      const mark = el.closest('.cp-mark');
      const visible = mark ? getComputedStyle(mark.querySelector('.cp-mark__halo')).opacity === '1' && parseFloat(getComputedStyle(mark.querySelector('.cp-mark__halo')).strokeWidth) >= 3
        : el.matches('.ur-chip input') ? ring(el.nextElementSibling) : ring(el);
      return { what: el.getAttribute('data-cp-aim') ? 'dial:' + el.getAttribute('data-cp-aim') : el.name ? el.name + '=' + el.value : (el.getAttribute('aria-label') || el.textContent).trim().replace(/\s+/g, ' ').slice(0, 28), visible, on: (document.querySelector('.cp-mark.is-on') || document.body).getAttribute('data-cp-mark') };
    });
    if (!f) { if (seenEls.length) break; continue; }
    seenEls.push(f.what + (f.what.startsWith('dial:') ? '→' + f.on : ''));
    if (!f.visible) bad.push(f.what);
  }
  const want = ['hub=jaipur', 'dial:goa-couple-getaway→goa-couple-getaway', 'dial:kashmir-couple→kashmir-couple', 'dial:jaisalmer-desert-camp→jaisalmer-desert-camp', 'dial:meghalaya→meghalaya', 'Get my quote', 'Chat on WhatsApp', 'couple=1', 'group=1', 'Women-first', 'Get my quote for Goa', 'See this trip: Goa', 'Get my quote for Kashmir', 'See this trip: Kashmir', 'Get my quote for Jaisalmer', 'See this trip: Jaisalmer', 'Join the waitlist for Meghal', 'Plan my custom trip'];
  ok('keyboard: Tab reaches the city chips, the four names on the dial, the filter chips, Women-first, every row and every button', want.every((w) => seenEls.some((s) => s.startsWith(w))), seenEls.join(' · '));
  ok('keyboard: focus on a name on the dial aims the needle at it', ['goa-couple-getaway', 'kashmir-couple', 'jaisalmer-desert-camp', 'meghalaya'].every((s) => seenEls.includes(`dial:${s}→${s}`)));
  ok('keyboard: every stop shows a visible focus mark', bad.length === 0, bad.join(' · '));

  await page.focus('input[name=hub][value=jaipur]');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1800);
  ok('keyboard: arrow key on the city chips switches to Delhi', new URL(page.url()).searchParams.get('hub') === 'delhi' && (await figures(page))['kashmir-couple'][0] === 340);
  await page.focus('[data-cp-wf]');
  await page.keyboard.press('Space');
  ok('keyboard: Space on Women-first opens the note', await page.evaluate(() => !document.getElementById('cp-wf-note').hidden));
  await page.focus('[data-cp-row="kashmir-couple"] [data-quote-open]');
  await page.waitForTimeout(1500);
  ok('keyboard: focus inside a ledger row aims the needle (Kashmir from Delhi, 340°)', await rot(page, '.cp-dial [data-cp-needle]') === 340);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1100);
  ok('keyboard: Enter on a row\'s "Get my quote" opens the sheet for that trip, starting from Delhi', await page.evaluate(() => document.querySelector('.ur-sheet').open) && (await page.textContent('[data-sheet-sub]')) === 'Kashmir Couple' && await page.isChecked('#quote-form input[name=hub][value=delhi]'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  ok('keyboard: Esc closes the sheet and focus returns to the row\'s button', await page.evaluate(() => !document.querySelector('.ur-sheet').open && document.activeElement.matches('[data-cp-row="kashmir-couple"] [data-quote-open]')));
  ok('no console errors (keyboard run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- touch screen: the row whose top has passed under the strip is the one aimed at (review fix C4) ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const got = [];
  for (const s of ['kashmir-couple', 'jaisalmer-desert-camp', 'meghalaya', 'goa-couple-getaway']) {
    await page.evaluate((slug) => window.scrollTo(0, window.scrollY + document.querySelector(`[data-cp-row="${slug}"]`).getBoundingClientRect().top - 30), s);
    await page.waitForTimeout(1700);
    got.push(`${await page.textContent('.cp-strip [data-cp-name]')} ${await rot(page, '.cp-strip [data-cp-needle]')}° strip:${await page.evaluate(() => { const r = document.querySelector('.cp-strip__in').getBoundingClientRect(); return r.height && Math.round(r.top) === 0 ? 'stuck' : 'off'; })}`);
  }
  ok('touch: scrolling the ledger swings the needle to the row under the strip; the strip stays at the top and names it', got.join(' | ') === 'Kashmir 353° strip:stuck | Jaisalmer 271° strip:stuck | Meghalaya 92° strip:stuck | Goa 189° strip:stuck', got.join(' | '));
  ok('touch: one yellow thing on the page (the bar): the page\'s own yellow button is not shown and the closing band\'s is the outline style', await page.evaluate(() => { const y = getComputedStyle(document.querySelector('.ur-bar .ur-btn--primary')).backgroundColor; return [...document.querySelectorAll('.ur-btn--primary')].filter((b) => b.getClientRects().length && !b.closest('.ur-sheet') && getComputedStyle(b).backgroundColor === y).length === 1; }));
  ok('no console errors (touch run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- one trip page ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
  await mock(page);
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3200);
  const t = await page.evaluate(() => ({
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim().replace(/\s+/g, ' ')), badges: [...document.querySelectorAll('.cp-hero .ur-badge')].map((b) => b.textContent),
    h2: [...document.querySelectorAll('main h2')].map((h) => h.textContent), ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(''),
    main: document.querySelector('main').innerText, links: ['/cancellation-policy/', '/payment-terms/'].map((h) => !!document.querySelector(`main a[href="${h}"]`)),
  }));
  ok('trip page: one h1 with the full title, the two badges', t.h1.join() === 'Goa Couple Getaway' && t.badges.join('|') === 'Price on request|Departures from February 2027', JSON.stringify([t.h1, t.badges]));
  ok('trip page: small dial settles on this place (189°), mark lit', await rot(page, '.cp-dial [data-cp-needle]') === 189 && await page.evaluate(() => document.querySelector('.cp-mark.is-on').getAttribute('data-cp-mark') === 'goa-couple-getaway'));
  ok('trip page: sections with no data are not shown; the page says so in one place', !t.h2.some((h) => /Day by day|Why this trip|included|Questions/.test(h)) && t.h2.includes('What we can’t show you yet') && t.main.includes('We’re checking the day-by-day plan with our local partners. Ask for it with your quote.'), t.h2.join(' | '));
  ok('trip page: "no photos yet" is said once', (t.main.match(/No photographs here yet/g) || []).length === 1);
  ok('trip page: cancellation and payment link to their pages', t.links.every(Boolean));
  ok('trip page: TouristTrip JSON-LD with no price', /"@type":"TouristTrip"/.test(t.ld) && !/"(offers|price|priceCurrency|aggregateRating|review)"/i.test(t.ld), t.ld.slice(0, 140));
  ok('trip page: no rupee amount, no "GST", no year before 2027 in the page body', !/₹|\bRs\b|GST|20(1\d|2[0-6])\b/.test(t.main));
  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(2200);
  const d = await page.evaluate(() => ({ deg: [...document.querySelectorAll('[data-cp-deg="goa-couple-getaway"]')].map((e) => e.textContent), km: [...document.querySelectorAll('[data-cp-km="goa-couple-getaway"]')].map((e) => e.textContent), wa: [...new Set([...document.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => new URL(a.href).searchParams.get('text')))], back: document.querySelector('.cp-crumb a').getAttribute('href'), url: location.search }));
  ok('trip page, Delhi: bearing and distance recomputed everywhere, needle re-aimed, address and WhatsApp text updated', d.deg.every((x) => x === '194') && d.km.every((x) => x === '1,500') && await rot(page, '.cp-dial [data-cp-needle]') === 194 && d.url === '?hub=delhi' && d.wa.includes('Hi Unraveled Road, I’m looking at Goa Couple Getaway, starting from Delhi.') && !d.wa.includes('Hi Unraveled Road, I’m looking at Goa Couple Getaway.') && d.back === '/trips/?hub=delhi', JSON.stringify(d));
  await page.click('.cp-hero .cp-cta [data-quote-open]');
  await page.waitForTimeout(1100);
  ok('trip page: "Get my quote" opens the sheet for this trip, starting from Delhi', (await page.textContent('[data-sheet-sub]')) === 'Goa Couple Getaway' && await page.isChecked('#quote-form input[name=hub][value=delhi]'));
  ok('no console errors on a trip page', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- reduced motion, and anime.js blocked: everything shows, everything works ---------- */
for (const mode of ['reduced motion', 'anime.js blocked']) {
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, ...(mode === 'reduced motion' ? { reducedMotion: 'reduce' } : {}) });
  await mock(page);
  if (mode !== 'reduced motion') await page.route('**/anime.v1.min.js*', (r) => r.abort());
  for (const u of ['/trips/?hub=delhi', '/trips/kashmir-couple/?hub=delhi']) {
    await page.goto(BASE + u, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const st = await page.evaluate(() => ({ motion: document.documentElement.classList.contains('motion'), split: document.querySelectorAll('.cp-char').length }));
    const hid = await unseen(page);
    const needle = await rot(page, '.cp-dial [data-cp-needle]');
    ok(`${mode}: ${u} shows all content, needle already on its bearing`, !st.motion && !st.split && hid.length === 0 && needle === (u.includes('kashmir') ? 340 : 194), `${JSON.stringify(st)} hidden:${hid.join(',')} needle:${needle}`);
  }
  await page.click('label.ur-chip:has(input[name=hub][value=jaipur])');
  await page.waitForTimeout(150);
  ok(`${mode}: the city chips work at once (Kashmir from Jaipur 353°, 800 km)`, await rot(page, '.cp-dial [data-cp-needle]') === 353 && (await page.textContent('.cp-read [data-cp-km]')) === '800' && new URL(page.url()).searchParams.get('hub') === 'jaipur');
  await page.click('.ur-bar [data-quote-open]');
  await page.waitForTimeout(500);
  await fillQuote(page);
  await page.click('#quote-form [data-form-send]');
  await page.waitForTimeout(800);
  ok(`${mode}: the quote form sends and shows the reference`, await page.evaluate(() => !document.querySelector('[data-form-done="quote-form"]').hidden && document.querySelector('[data-done-ref]').textContent === 'UR-2701-0042'));
  const real = errors.filter((e) => !/anime\.v1\.min\.js|net::ERR_FAILED/.test(e)) // the blocked file reports itself;
  ok(`${mode}: no console errors`, real.length === 0, real.join(' | '));
  await ctx.close();
}

/* ---------- no JavaScript ---------- */
{
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  ok('no JavaScript: /trips/ shows all content, needle drawn on its bearing, the Women-first note is open', (await unseen(page)).length === 0 && await rot(page, '.cp-dial [data-cp-needle]') === 189 && await page.isVisible('#cp-wf-note') && await page.isVisible('.cp-side .cp-cta .ur-btn--primary'), (await unseen(page)).join(','));
  await page.check('input[name=hub][value=delhi]', { force: true });
  await page.check('[data-cp-who=couple]', { force: true });
  await Promise.all([page.waitForNavigation(), page.click('.cp-from button[type=submit]')]);
  const u = new URL(page.url());
  const st = await page.evaluate(() => ({ hidden: [...document.querySelectorAll('[data-cp-row]')].filter((r) => r.hidden).map((r) => r.getAttribute('data-cp-row')), status: document.querySelector('[data-cp-status]').textContent, hub: [...document.querySelectorAll('[data-cp-hub]')].every((e) => e.textContent === 'Delhi'), wa: new URL(document.querySelector('.ur-header a[href^="https://wa.me/"]').href).searchParams.get('text') }));
  ok('no JavaScript: the chips and "Update" re-aim for Delhi and filter the ledger on the server', u.searchParams.get('hub') === 'delhi' && u.searchParams.get('couple') === '1' && JSON.stringify(await figures(page)) === JSON.stringify(EXPECT.delhi) && await rot(page, '.cp-dial [data-cp-needle]') === 194 && st.hidden.join() === 'jaisalmer-desert-camp' && st.status === 'Showing 2 of 3 open trips.' && st.hub && st.wa === 'Hi Unraveled Road, I’d like to plan a trip, starting from Delhi.', page.url() + ' ' + JSON.stringify(st));
  await page.click('[data-cp-row="kashmir-couple"] .cp-more');
  await page.waitForLoadState('networkidle');
  ok('no JavaScript: the link to a trip keeps the city', page.url().endsWith('/trips/kashmir-couple/?hub=delhi') && await rot(page, '.cp-dial [data-cp-needle]') === 340 && (await page.textContent('.cp-read [data-cp-km]')) === '650', page.url());
  await page.check('input[name=hub][value=jaipur]', { force: true });
  await Promise.all([page.waitForNavigation(), page.click('.cp-hero button[type=submit]')]);
  ok('no JavaScript: the city form on a trip page works', page.url().endsWith('/trips/kashmir-couple/?hub=jaipur') && await rot(page, '.cp-dial [data-cp-needle]') === 353 && (await unseen(page)).length === 0, page.url());
  ok('no JavaScript: the quote form is in the page for this trip and posts to the endpoint', await page.evaluate(() => { const f = document.querySelector('#quote-form'); return f.method === 'post' && new URL(f.action).pathname === '/api/lead.php' && f.querySelector('select[name=package_slug]').value === 'kashmir-couple' && f.getClientRects().length > 0; }));
  if (!process.argv.includes('--no-send')) {
    fs.writeFileSync(HERE + '/../../../private_leads/ratelimit.json', '{}');
    const f = page.locator('#quote-form');
    await page.waitForTimeout(700); // the foundation's page-to-page cross-fade: nothing can be clicked until it ends
    await f.locator('[name=travel_month]').selectOption({ index: 1 });
    await f.locator('[name=pax]').fill('2');
    await f.locator('[name=hub][value=delhi]').evaluate((el) => el.scrollIntoView({ block: 'center' })); // clear of the fixed bar
    await f.locator('[name=hub][value=delhi]').check({ force: true });
    await f.locator('[name=budget_band][value="25_40"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await f.locator('[name=budget_band][value="25_40"]').check({ force: true });
    await f.locator('[name=name]').fill('Test Compass Visitor');
    await f.locator('[name=whatsapp]').fill('9000000022');
    await f.locator('[name=note]').fill('Automated test from tools/checks/compass/behaviour.mjs. Not a real enquiry.');
    await f.locator('[name=consent]').check();
    await page.waitForTimeout(3300); // the endpoint refuses a send within 3 seconds of the page being made
    await Promise.all([page.waitForNavigation(), f.locator('[data-form-send]').click()]);
    const end = new URL(page.url());
    ok('no JavaScript: a real send from a trip page ends on /thank-you/ with a reference (ONE TEST LEAD WRITTEN)', end.pathname === '/thank-you/' && /^UR-/.test(end.searchParams.get('ref') || ''), page.url());
    fs.writeFileSync(HERE + '/../../../private_leads/ratelimit.json', '{}');
  }
  await ctx.close();
}

} finally {
  await browser.close();
  console.log(out.join('\n'));
  console.log(`\n${out.filter((l) => l.startsWith('PASS')).length} passed, ${out.filter((l) => l.startsWith('FAIL')).length} failed`);
}
