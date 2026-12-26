// Checks for the review fixes on the compass pages (design/REVIEW-FIXES.md, section C): one or more per item.
// Run: BASE=http://127.0.0.1:8043 node tools/checks/compass/review.mjs   (local server must be up)
// Nothing is sent: no form is submitted.
import { launch, open, BASE } from '../lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const TRIPS = ['goa-couple-getaway', 'kashmir-couple', 'jaisalmer-desert-camp'];
const settle = 2600;
/* The figures the server prints for a city, read from the HTML it sends (no browser, no script). */
const served = async (page, url) => {
  const html = await (await page.request.get(BASE + url)).text();
  const o = {};
  for (const m of html.matchAll(/data-cp-row="([^"]+)"[\s\S]*?data-cp-deg="\1">(\d+)<[\s\S]*?data-cp-km="\1">([\d,]+)</g)) o[m[1]] = [m[2], m[3]];
  return o;
};
const shownRows = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-cp-row]')].map((r) => [r.getAttribute('data-cp-row'), [r.querySelector('[data-cp-deg]').textContent, r.querySelector('[data-cp-km]').textContent]])));
/* Watches every figure on every frame from before the page's scripts run. Records a figure that is on show more than
   a tenth from its true value, or whose text for assistive technology (what is not aria-hidden) is not the true value.
   The true value is worked out from the data the server put in the page, the chosen city and the place aimed at. */
const WATCH = () => {
  window.__cp = { frames: 0, rolling: 0, bad: [] };
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
  (function loop() {
    requestAnimationFrame(loop);
    const box = document.querySelector('[data-cp]');
    if (!box || !document.querySelector('.ur-footer')) return;
    const cfg = JSON.parse(box.getAttribute('data-cp'));
    const hub = (document.querySelector('[data-cp-hubpick]:checked') || { value: cfg.hub }).value;
    const lit = document.querySelector('.cp-mark.is-on');
    const active = lit ? lit.getAttribute('data-cp-mark') : cfg.active;
    window.__cp.frames++;
    document.querySelectorAll('[data-cp-deg],[data-cp-km]').forEach((el) => {
      const deg = el.getAttribute('data-cp-deg'), key = deg || el.getAttribute('data-cp-km');
      const want = cfg.places[key === '@' ? active : key][hub][deg ? 0 : 1];
      const copy = el.cloneNode(true);
      copy.querySelectorAll('[aria-hidden=true]').forEach((n) => n.remove());
      const real = copy.textContent, moving = el.querySelector('[aria-hidden=true]');
      const shown = +(moving ? moving.textContent : el.textContent).replace(/\D/g, '');
      if (moving) window.__cp.rolling++;
      if (Math.abs(shown - want) > want * 0.1 + 0.5 || real !== fmt(want)) window.__cp.bad.push(`${key} ${deg ? 'deg' : 'km'} shows ${shown}, read aloud "${real}", true ${want}`);
    });
  })();
};
const browser = await launch();
try {

/* ---------- C1, C2: /trips/ on a phone ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(settle);
  const g = await page.evaluate(() => {
    const top = (s) => { const el = document.querySelector(s); return el ? Math.round(el.getBoundingClientRect().top) : null; };
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
    const bar = document.querySelector('.ur-bar.is-on');
    return {
      y: scrollY, h1: document.querySelector('h1').textContent.replace(/\u00a0/g, ' '), end: bar ? Math.round(bar.getBoundingClientRect().top) : innerHeight,
      name: r('.cp-row .cp-name'), facts: r('.cp-row .cp-row__facts'),
      order: ['h1', '.cp-lede', '.cp-who', '.cp-dial', '.cp-ledger', '.cp-cap'].map(top),
      dial: Math.round(document.querySelector('.cp-dial').getBoundingClientRect().width),
      beside: Math.abs(document.querySelector('.cp-dial').getBoundingClientRect().top - document.querySelector('.cp-from').getBoundingClientRect().top) < document.querySelector('.cp-dial').offsetHeight,
      hit: Math.round(document.querySelector('.cp-mark__hit').getBoundingClientRect().width),
    };
  });
  ok('C1: 390x844, /trips/: the first trip row\'s name and facts are inside the first screen, above the bottom bar', g.y === 0 && g.facts[0] > 0 && g.facts[1] <= g.end && g.name[0] > 0 && g.name[1] <= g.end, `facts ${g.facts} name ${g.name} screen ends ${g.end}`);
  ok('C1: order is heading, price line, who, dial, ledger, then the bearings note; the dial is at most 220 px and sits beside the starting-city chips', g.order.every((v, i) => v !== null && (i === 0 || v > g.order[i - 1])) && g.dial <= 220 && g.beside, `tops ${g.order} dial ${g.dial}px`);
  ok('C1: the names on the small dial are still targets of 44 px', g.hit >= 44, `${g.hit}px`);
  ok('C2: heading reads "Three trips open. A fourth on the way."', g.h1 === 'Three trips open. A fourth on the way.', g.h1);

  /* ---------- C4: the strip ---------- */
  const strip = () => page.evaluate(() => { const s = document.querySelector('.cp-strip'), b = s.firstElementChild; return { on: b.getClientRects().length > 0, top: Math.round(b.getBoundingClientRect().top), bottom: Math.round(b.getBoundingClientRect().bottom), name: s.querySelector('[data-cp-name]').textContent }; });
  const rowTo = (slug, y) => page.evaluate(([s, v]) => window.scrollTo(0, scrollY + document.querySelector(`[data-cp-row="${s}"]`).getBoundingClientRect().top - v), [slug, y]);
  ok('C4: at the top of the page the strip is not shown and takes no room', !(await strip()).on && await page.evaluate(() => document.querySelector('.cp-strip').offsetHeight === 0));
  await page.focus('.cp-dial [data-cp-aim="jaisalmer-desert-camp"]');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1300);
  const jump = await page.evaluate(() => { const b = document.querySelector('.cp-strip__in').getBoundingClientRect(), f = document.querySelector('#trip-jaisalmer-desert-camp .cp-row__facts').getBoundingClientRect(); return { name: document.querySelector('.cp-strip [data-cp-name]').textContent, strip: Math.round(b.bottom), facts: Math.round(f.top), on: b.height > 0 }; });
  ok('C4: a jump from the dial to a row lands it under the strip: the strip names it and the row\'s first line is clear of the strip', jump.on && jump.name === 'Jaisalmer' && jump.facts >= jump.strip, JSON.stringify(jump));
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
  await page.waitForTimeout(900);
  const got = [];
  const names = { 'goa-couple-getaway': 'Goa', 'kashmir-couple': 'Kashmir', 'jaisalmer-desert-camp': 'Jaisalmer', meghalaya: 'Meghalaya' };
  let prev = '';
  for (const s of Object.keys(names)) {
    await rowTo(s, 110);                  // the row's top is still 110 px down: below the strip
    await page.waitForTimeout(1300);
    const before = await strip();
    await rowTo(s, 40);                   // now its top is under the strip
    await page.waitForTimeout(1300);
    const after = await strip();
    const needle = await page.evaluate(() => { const m = /rotate\((-?[\d.]+)deg\)/.exec(document.querySelector('.cp-strip [data-cp-needle]').style.transform); return ((Math.round(+m[1]) % 360) + 360) % 360; });
    got.push({ s, fine: (prev === '' ? !before.on : before.on && before.name === prev) && after.on && after.top === 0 && after.name === names[s], before: before.on ? before.name : 'off', after: after.on ? after.name : 'off', needle });
    prev = names[s];
  }
  ok('C4: the strip names a trip only after that row\'s top has passed under it (before that: nothing, or the row above)', got.every((x) => x.fine) && got.map((x) => x.needle).join() === '189,353,271,92', got.map((x) => `${x.s.split('-')[0]}: ${x.before} → ${x.after} ${x.needle}°`).join(' | '));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1300);
  ok('C4: back at the top the strip is gone and the dial points at the first trip again', !(await strip()).on && await page.evaluate(() => document.querySelector('.cp-mark.is-on').getAttribute('data-cp-mark') === 'goa-couple-getaway'));
  ok('C4: the strip\'s reading may wrap (no fixed height, no nowrap on the line)', await page.evaluate(() => { const p = document.querySelector('.cp-strip p'), c = getComputedStyle(p), b = getComputedStyle(p.parentElement); return c.whiteSpace === 'normal' && c.overflow === 'visible' && b.maxHeight === 'none' && !/px/.test(p.parentElement.style.height); }));
  ok('no console errors (phone run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 460 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, scrollY + document.querySelector('[data-cp-row="kashmir-couple"]').getBoundingClientRect().top - 20));
  await page.waitForTimeout(900);
  ok('C4: on a screen under 480 px tall the strip is not sticky (it is not shown at all)', await page.evaluate(() => getComputedStyle(document.querySelector('.cp-strip')).display === 'none' && !document.querySelector('.cp-strip__in').getClientRects().length));
  await ctx.close();
}

/* ---------- C5: count-ups ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.addInitScript(WATCH);
  const want = await served(page, '/trips/?hub=delhi'), wantJ = await served(page, '/trips/');
  ok('the server prints figures for all four rows, for both cities (the values the page is compared with)', Object.keys(want).length === 4 && Object.keys(wantJ).length === 4 && JSON.stringify(want) !== JSON.stringify(wantJ), JSON.stringify(want));
  const cdp = await ctx.newCDPSession(page);
  const res = [];
  // each run: change the city, then bring a row that has not been seen yet into view while the figures are still counting
  for (const [wait, slug] of [[60, 'kashmir-couple'], [250, 'jaisalmer-desert-camp'], [550, 'meghalaya'], [0, 'goa-couple-getaway']]) {
    await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    if (slug === 'goa-couple-getaway') await page.evaluate(() => window.scrollTo(0, 120)); // the first row is on screen already: it is counting when the city changes
    await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
    await page.waitForTimeout(wait);
    await page.evaluate((s) => document.querySelector(`[data-cp-row="${s}"] .cp-row__facts`).scrollIntoView({ block: 'center' }), slug);
    if (wait === 250) {
      // mid-count: what the accessibility tree holds for this row
      await page.waitForTimeout(120);
      const mid = await page.evaluate((s) => { const el = document.querySelector(`[data-cp-row="${s}"] [data-cp-km]`); return { rolling: !!el.querySelector('[aria-hidden=true]'), text: el.textContent }; }, slug);
      const { nodes } = await cdp.send('Accessibility.getFullAXTree');
      const texts = nodes.filter((n) => !n.ignored && n.name && n.name.value).map((n) => n.name.value).join(' ¦ ');
      ok('C5: while a figure counts, the accessibility tree holds the true value (Jaisalmer from Delhi: 255°, 650 km) and not the moving copy', /\b255\b/.test(texts) && /\b650\b/.test(texts) && texts.includes('Bearings and distances now from Delhi.'), `counting at that moment: ${mid.rolling} ("${mid.text}")`);
    }
    await page.waitForTimeout(1600);
    const now = await shownRows(page);
    res.push(`${slug.split('-')[0]}+${wait}ms ${now[slug]}${JSON.stringify(now) === JSON.stringify(want) ? '' : ' WRONG ' + JSON.stringify(now)}`);
  }
  ok('C5: a row scrolled into view within 700 ms of a city change ends on the figure the server prints for that city (all four rows compared each time)', res.every((r) => !r.includes('WRONG')), res.join(' | '));
  // one long visit under watch: arrive, scroll the whole ledger, change the city twice with rows on screen, scroll again
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const steps = async () => { const h = await page.evaluate(() => document.body.scrollHeight); for (let y = 0; y < h; y += 260) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(110); } };
  await steps();
  await page.evaluate(() => document.querySelector('[data-cp-row="kashmir-couple"]').scrollIntoView());
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('input[name=hub][value=delhi]').click());
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('[data-cp-row="jaisalmer-desert-camp"]').scrollIntoView());
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('input[name=hub][value=jaipur]').click());
  await page.waitForTimeout(1200);
  await steps();
  await page.waitForTimeout(900);
  const w1 = await page.evaluate(() => window.__cp);
  ok('C5: on /trips/, on every frame of a whole visit, no figure on show is more than 10% from its true value and the text read aloud is the true value', w1.bad.length === 0 && w1.rolling > 20 && JSON.stringify(await shownRows(page)) === JSON.stringify(wantJ), `${w1.frames} frames, ${w1.rolling} figure-frames spent counting, ${w1.bad.length} bad${w1.bad.length ? ': ' + [...new Set(w1.bad)].slice(0, 4).join('; ') : ''}`);
  ok('no console errors (count-up run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 } });
  await page.addInitScript(WATCH);
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  for (const s of ['kashmir-couple', 'meghalaya', 'jaisalmer-desert-camp']) { await page.hover(`.cp-dial [data-cp-aim="${s}"]`); await page.waitForTimeout(350); }
  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(300);
  await page.hover('[data-cp-row="goa-couple-getaway"] h2');
  await page.waitForTimeout(1500);
  const w2 = await page.evaluate(() => window.__cp);
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(1500);
  const w3 = await page.evaluate(() => window.__cp);
  ok('C5: the same at 1440 px with the pointer moving between places and a city change, and on a trip page', w2.bad.length === 0 && w3.bad.length === 0 && w2.rolling > 20 && w3.rolling > 5, `/trips/: ${w2.frames} frames, ${w2.rolling} counting, ${w2.bad.length} bad ${[...new Set(w2.bad)].slice(0, 3).join('; ')} | trip: ${w3.frames} frames, ${w3.rolling} counting, ${w3.bad.length} bad ${[...new Set(w3.bad)].slice(0, 3).join('; ')}`);
  await ctx.close();
}

/* ---------- C6, C7, C8, C9 and the shared contract, at 1440 ---------- */
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
  const cdp = await ctx.newCDPSession(page);
  const ax = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.role && n.role.value === 'link').map((n) => n.name.value);
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(settle);
  const links = await ax();
  ok('C7: the names on the dial are links named in normal case in the accessibility tree ("Goa", not "GOA")', ['Goa', 'Kashmir', 'Jaisalmer', 'Meghalaya'].every((n) => links.includes(n)) && !links.some((n) => /^(GOA|KASHMIR|JAISALMER|MEGHALAYA)$/.test(n)) && await page.evaluate(() => getComputedStyle(document.querySelector('.cp-mark__t')).textTransform === 'uppercase'), links.filter((n) => /^(goa|kashmir|jaisalmer|meghalaya)$/i.test(n)).join(', '));
  ok('C7: "See this trip: Goa Couple Getaway" has no stray space, and the words on screen are part of the name', links.includes('See this trip: Goa Couple Getaway') && links.includes('See this trip: Kashmir Couple') && !links.some((n) => /See this trip\s+:/.test(n)), links.filter((n) => n.startsWith('See')).join(' | '));
  ok('contract 6: each row\'s button is "Get my quote" with the trip added for screen readers', (await page.evaluate(() => [...document.querySelectorAll('.cp-row [data-quote-open]')].map((a) => a.textContent.trim().replace(/\s+/g, ' ')))).join('|') === 'Get my quote for Goa Couple Getaway|Get my quote for Kashmir Couple|Get my quote for Jaisalmer Desert Camp');

  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => { const s = document.querySelector('[data-cp-status]'); return { text: s.textContent, role: s.getAttribute('role'), seen: s.getClientRects().length > 0 }; });
  ok('C6: changing the city says "Bearings and distances now from Delhi." in the status element', st.text === 'Bearings and distances now from Delhi.' && st.role === 'status' && st.seen, JSON.stringify(st));
  await page.waitForTimeout(1200);
  await page.click('label.ur-chip:has([data-cp-who=couple])');
  await page.waitForTimeout(700);
  const off = await page.evaluate(() => [...document.querySelectorAll('[data-cp-aim]')].map((a) => ({ s: a.getAttribute('data-cp-aim').split('-')[0], hidden: a.getAttribute('aria-hidden'), tab: a.getAttribute('tabindex'), pe: getComputedStyle(a.querySelector('.cp-mark__hit')).pointerEvents })));
  ok('C6: with "Couples" on, the dial link of the trip filtered out is aria-hidden, out of the Tab order and takes no pointer; the others are untouched', off.every((o) => o.s === 'jaisalmer' ? o.hidden === 'true' && o.tab === '-1' && o.pe === 'none' : o.hidden === null && o.tab === null && o.pe === 'all'), JSON.stringify(off));
  ok('C6: … and it is gone from the accessibility tree', !(await ax()).includes('Jaisalmer') && (await ax()).includes('Kashmir'));
  await page.click('label.ur-chip:has(input[name=hub][value=jaipur])');
  await page.waitForTimeout(300);
  ok('C6: with a filter on, the city message keeps the count ("… now from Jaipur. Showing 2 of 3 open trips.")', (await page.textContent('[data-cp-status]')) === 'Bearings and distances now from Jaipur. Showing 2 of 3 open trips.', await page.textContent('[data-cp-status]'));
  await page.click('label.ur-chip:has([data-cp-who=couple])');
  await page.waitForTimeout(500);
  ok('C6: filter off again: the dial link is back', await page.evaluate(() => { const a = document.querySelector('[data-cp-aim="jaisalmer-desert-camp"]'); return !a.hasAttribute('aria-hidden') && !a.hasAttribute('tabindex'); }));

  // C8: the Women-first note
  await page.click('[data-cp-wf]');
  await page.waitForTimeout(600);
  const look = () => page.evaluate(() => { const n = document.querySelector('#cp-wf-note,#who-note'); if (!n) return null; const c = getComputedStyle(n); return [c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth, c.borderLeftColor, c.borderTopColor, c.borderTopLeftRadius, c.backgroundColor, c.paddingTop, c.paddingLeft].join(' '); });
  const mine = await look();
  const b = mine.split(' ');
  ok('C8: the Women-first note has no coloured stripe (four equal 1 px borders in one colour)', b[0] === '1px' && b[0] === b[1] && b[1] === b[2] && b[2] === b[3] && (mine.match(/rgb\([^)]+\)/g) || []).slice(0, 2).every((c, i, l) => c === l[0]), mine);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  const home = await look();
  ok('C8: it looks as the note on Home does today (border, radius, ground, padding)', home === mine, `home: ${home}`);

  // sticky header: the dial column and a jump from the dial
  await page.goto(BASE + '/trips/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(settle);
  await page.click('.cp-dial [data-cp-aim="jaisalmer-desert-camp"]');
  await page.waitForTimeout(1200);
  const j = await page.evaluate(() => { const h = document.querySelector('.ur-header').getBoundingClientRect(), r = document.querySelector('#trip-jaisalmer-desert-camp').getBoundingClientRect(), s = document.querySelector('.cp-side').getBoundingClientRect(), f = document.querySelector('#trip-jaisalmer-desert-camp .cp-row__facts').getBoundingClientRect(); return { header: [Math.round(h.top), Math.round(h.bottom)], row: Math.round(r.top), facts: Math.round(f.top), side: [Math.round(s.top), Math.round(s.bottom)], vh: innerHeight, hash: location.hash }; });
  ok('sticky header (1440x900): a jump from the dial lands the row just under the header, and the dial column stays whole between the header and the foot of the screen', j.header[0] === 0 && j.row >= j.header[1] && j.row <= j.header[1] + 48 && j.facts > j.header[1] && j.side[0] >= j.header[1] && j.side[1] <= j.vh && j.hash === '#trip-jaisalmer-desert-camp', JSON.stringify(j));

  // C9 and the shared headings
  const c9 = async () => page.evaluate(() => { const c = document.querySelectorAll('.ur-closing'), a = c[0] && c[0].querySelector('.ur-btn'); return { n: c.length, own: document.querySelectorAll('.cp-end').length, h: c[0] && c[0].querySelector('h2').textContent, btn: a && a.textContent.trim(), href: a && a.getAttribute('href'), open: a && a.hasAttribute('data-quote-open'), pkg: a && a.getAttribute('data-package'), inMain: !!(c[0] && c[0].closest('main')), last: !!c[0] && !c[0].nextElementSibling }; });
  const t9 = await c9();
  ok('C9: /trips/ ends in the shared closing band, once: "Not seeing your trip?" with "Plan my custom trip" to /custom-trip/', t9.n === 1 && t9.own === 0 && t9.h === 'Not seeing your trip?' && t9.btn === 'Plan my custom trip' && t9.href === '/custom-trip/' && t9.inMain, JSON.stringify(t9));
  const type = () => page.evaluate(() => [...document.querySelectorAll('main h2:not(.ur-closing h2), main h3, main .ur-eyebrow')].map((h) => { const c = getComputedStyle(h.querySelector('.cp-kind') || h); return `${h.tagName}:${c.fontStretch}/${c.fontWeight}/${c.fontSize}`; }));
  const ty = [...new Set(await type())];
  for (const s of TRIPS) {
    await page.goto(BASE + `/trips/${s}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const p9 = await c9();
    ok(`C9: /trips/${s}/ ends in the shared closing band, once, with "Get my quote" for this trip`, p9.n === 1 && p9.own === 0 && p9.btn === 'Get my quote' && p9.open && p9.pkg === s && p9.inMain, JSON.stringify(p9));
    const f = await page.evaluate(() => ({ h2: document.querySelector('#cp-facts-h').textContent, dt: [...document.querySelectorAll('.cp-facts dt')].map((d) => d.textContent), dd: [...document.querySelectorAll('.cp-facts dd')].map((d) => d.textContent.trim().replace(/\s+/g, ' ')), main: document.querySelector('main').innerText, read: document.querySelector('.cp-hero__dial .cp-read').innerText.replace(/\s+/g, ' '), under: document.querySelector('.cp-hero__dial .cp-read').getBoundingClientRect().top >= document.querySelector('.cp-hero__dial .cp-dial').getBoundingClientRect().bottom, doc: [...document.querySelectorAll('a.cp-doc')].map((a) => Math.round(a.getBoundingClientRect().height)) }));
    const group = s === 'jaisalmer-desert-camp';
    ok(`C3: /trips/${s}/: "The facts" in the order Length, Departures, Price, Who it's for${group ? ' (with "Groups of 8–10 · ages 18–35")' : ''}; no Region, direction or distance rows`, f.h2 === 'The facts' && f.dt.join('|') === 'Length|Departures|Price|Who it’s for' && f.dd[3] === (group ? 'Small groups Groups of 8–10 · ages 18–35' : 'Couples') && (f.main.match(/Groups of 8–10/g) || []).length === (group ? 1 : 0), `${f.dt.join('|')} · ${f.dd[3]}`);
    ok(`C3: /trips/${s}/: direction and straight-line distance are one reading under the dial; "The price depends on your dates and stay; the quote is free." is said once, in the price row`, f.under && /^[A-Z-]+ · \d+° about [\d,]+ km in a straight line from Jaipur$/i.test(f.read) && (f.main.match(/The price depends on your dates and stay; the quote is free\./g) || []).length === 1 && f.dd[2].includes('The price depends'), f.read);
    ok(`C7: /trips/${s}/: the "Cancellation policy" and "Payment terms" links are 44 px tall or more`, f.doc.length === 2 && f.doc.every((h) => h >= 44), f.doc.join(','));
    ty.push(...await type());
  }
  await page.click('label.ur-chip:has(input[name=hub][value=delhi])');
  await page.waitForTimeout(300);
  ok('C6: on a trip page the city change is announced too (a status element that is not shown)', await page.evaluate(() => { const s = document.querySelector('[data-cp-status]'); return s.getAttribute('role') === 'status' && s.textContent === 'Bearings and distances now from Delhi.' && s.classList.contains('ur-vh'); }));
  const kinds = [...new Set(ty)];
  ok('shared headings: every h2 (the words beside a giant place name included), h3 and eyebrow on the compass pages is normal width; one size each', kinds.every((k) => k.includes(':100%/')) && kinds.filter((k) => k.startsWith('H2')).length === 1 && kinds.filter((k) => k.startsWith('H3')).length <= 1, kinds.join(' '));
  ok('… and the place names and the h1 keep the condensed face', await page.evaluate(() => getComputedStyle(document.querySelector('.cp-name')).fontStretch === '75%' && getComputedStyle(document.querySelector('.cp-else__n')).fontStretch === '75%'));
  ok('no console errors (1440 run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- C6 without JavaScript: the server marks the filtered-out dial link too ---------- */
{
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  await page.goto(BASE + '/trips/?couple=1', { waitUntil: 'networkidle' });
  ok('C6, no JavaScript: /trips/?couple=1 comes with the Jaisalmer dial link aria-hidden, out of the Tab order and dimmed', await page.evaluate(() => { const a = document.querySelector('[data-cp-aim="jaisalmer-desert-camp"]'), g = document.querySelector('[data-cp-aim="goa-couple-getaway"]'); return a.getAttribute('aria-hidden') === 'true' && a.getAttribute('tabindex') === '-1' && a.closest('.cp-mark').classList.contains('is-off') && getComputedStyle(a.querySelector('.cp-mark__hit')).pointerEvents === 'none' && !g.hasAttribute('aria-hidden'); }));
  ok('no JavaScript: the strip is not shown, and the Women-first button says it is open while its note shows', await page.evaluate(() => !document.querySelector('.cp-strip__in').getClientRects().length && document.querySelector('[data-cp-wf]').getAttribute('aria-expanded') === 'true' && document.querySelector('#cp-wf-note').getClientRects().length > 0));
  await ctx.close();
}

} finally {
  await browser.close();
  console.log(out.join('\n'));
  console.log(`\n${out.filter((l) => l.startsWith('PASS')).length} passed, ${out.filter((l) => l.startsWith('FAIL')).length} failed`);
}
