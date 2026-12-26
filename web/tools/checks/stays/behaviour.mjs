// Behaviour of the stays pages in a real browser. Needs a local server whose database holds the demo
// stays of tools/dev/seed-stays.php (and nothing else public), for example the one tests/stays-pages.php leaves.
// Run:  BASE=http://127.0.0.1:3271 ROOT=/path/to/that/server's/root node tools/checks/stays/behaviour.mjs
// ROOT (optional) is the server's UR_TEST_ROOT: its rate-limit file is cleared so the one real enquiry goes through.
// SHOTS (optional) is a folder for screenshots. The enquiry is made-up: "Asha Verma", 9812345678.
import fs from 'node:fs';
import path from 'node:path';
import { launch, open, BASE } from '../lib.mjs';

const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note && !pass ? ' — ' + (typeof note === 'string' ? note : JSON.stringify(note)) : ''}`);
const SHOTS = process.env.SHOTS || '';
const shot = async (page, name, full = false) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: full }); };
if (process.env.ROOT) fs.rmSync(path.join(process.env.ROOT, 'private_leads/ratelimit.json'), { force: true });
const browser = await launch();
const rest = (page, ms = 550) => page.waitForTimeout(ms);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The cards of a /stays/ page as the server prints them: [{slug, shown, price, per, total}] in page order. */
async function served(page, qs = '') {
  const html = await (await page.request.get(BASE + '/stays/' + qs)).text();
  return html.split('<li class="st-card"').slice(1).map((c) => ({
    slug: c.match(/data-st-link="([^"]+)"/)[1], shown: !/^[^>]* hidden>/.test(c), price: c.match(/data-st-price>([^<]*)</)[1],
    per: c.match(/data-st-per>([^<]*)</)[1], total: (c.match(/data-st-total>([^<]*)</) || [])[1] || '',
  }));
}
/** The same, as the page shows them now. A card on its way out (it has left the flow) counts as gone. */
const cards = (page) => page.evaluate(() => [...document.querySelectorAll('[data-st-card]')].map((c) => ({
  slug: c.querySelector('[data-st-link]').getAttribute('data-st-link'), shown: !c.hidden && c.style.position !== 'absolute',
  price: c.querySelector('[data-st-price]').textContent, per: c.querySelector('[data-st-per]').textContent,
  total: (c.querySelector('[data-st-total]') || {}).textContent || '',
})));
const shownSlugs = (list) => list.filter((c) => c.shown).map((c) => c.slug);
const rupees = (text) => +text.replace(/[^\d]/g, '');
const status = (page) => page.evaluate(() => document.querySelector('[data-st-status]').textContent);
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const setGuests = (page, n) => page.evaluate((v) => { const i = document.querySelector('[data-st-guests]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, n);
/** Everything that should be visible is: no card or heading left transparent, moved away or out of the flow. */
const nothingHidden = (page) => page.evaluate(() => [...document.querySelectorAll('[data-st-card]:not([hidden]), main h1, main h2:not(.ur-vh), .st-room, .st-book, .st-gal__img')]
  .filter((e) => { const c = getComputedStyle(e); return +c.opacity < 1 || c.visibility === 'hidden' || c.position === 'absolute' || (c.transform !== 'none' && c.transform !== 'matrix(1, 0, 0, 1, 0, 0)'); })
  .map((e) => e.className || e.tagName));

try {
  /* ------------------------------------------------------------ 1. the slider, by keyboard (phone) */
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.goto(BASE + '/stays/', { waitUntil: 'networkidle' });
    await rest(page, 900);
    const all = await cards(page);
    ok('list: 12 demo stays, all shown, cheapest first', all.length === 12 && shownSlugs(all).length === 12 && same(all.map((c) => rupees(c.price)), all.map((c) => rupees(c.price)).sort((a, b) => a - b)), all.length);
    ok('list: the count line', (await status(page)) === '12 of 12 stays fit ₹3,600 a person a night for 2 people.', await status(page));
    ok('list: nothing is left hidden after the entrance', (await nothingHidden(page)).length === 0, await nothingHidden(page));
    await shot(page, '390-list');
    await page.focus('[data-st-range]');
    const ring = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 3; });
    ok('slider: keyboard focus shows a 3 px ring', ring);
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
    await rest(page);
    let now = await cards(page), v = await page.inputValue('[data-st-range]');
    ok('slider: ArrowLeft ten times lowers it by ten ₹50 steps', v === '3100', v);
    ok('slider: the cards over the budget are gone, the others stay', same(shownSlugs(now), all.filter((c) => rupees(c.price) <= 3100).map((c) => c.slug)));
    await page.keyboard.press('Home');
    await rest(page);
    now = await cards(page);
    ok('slider: Home goes to the lowest price, ₹450', (await page.inputValue('[data-st-range]')) === '450');
    ok('slider: only the stays at ₹450 are shown', same(shownSlugs(now), all.filter((c) => rupees(c.price) <= 450).map((c) => c.slug)) && shownSlugs(now).length === 2, shownSlugs(now));
    ok('slider: the count line follows', (await status(page)) === '2 of 12 stays fit ₹450 a person a night for 2 people.', await status(page));
    ok('slider: the value is shown and spoken in rupees', await page.evaluate(() => document.querySelector('[data-st-val]').textContent === '₹450' && document.querySelector('[data-st-range]').getAttribute('aria-valuetext') === '₹450 a person a night'));
    ok('slider: the address carries the budget', new URL(page.url()).search === '?budget=450', page.url());
    ok('slider: a screen reader hears the result once the hand rests', (await page.evaluate(() => document.querySelector('[data-st-live]').textContent)) === '2 of 12 stays fit ₹450 a person a night for 2 people.');
    ok('slider: hidden cards are really out of the page (no ghost left behind)', await page.evaluate(() => [...document.querySelectorAll('[data-st-card]')].every((c) => c.hidden || c.getAttribute('style') === null || c.getAttribute('style') === '')));
    await shot(page, '390-list-450');
    await page.keyboard.press('PageUp');
    await page.keyboard.press('End');
    await rest(page);
    ok('slider: End brings every stay back and clears the address', shownSlugs(await cards(page)).length === 12 && new URL(page.url()).search === '', page.url());
    ok('slider: the strip stays on screen while the list scrolls (phone)', await page.evaluate(async () => { scrollTo(0, 1400); await new Promise((r) => setTimeout(r, 200)); const r = document.querySelector('.st-budget').getBoundingClientRect(); return r.top === 0 && r.bottom < innerHeight / 3; }));
    await shot(page, '390-list-scrolled');
    ok('phone list: no console errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  /* ------------------------------------------------------------ 2. the slider by pointer, people, kind, region, empty (desktop) */
  let shareUrl = '';
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
    await page.goto(BASE + '/stays/', { waitUntil: 'networkidle' });
    await rest(page, 900);
    const all = await cards(page);
    await shot(page, '1440-list');
    const box = await page.locator('[data-st-range]').boundingBox();
    const y = box.y + box.height / 2, seen = [];
    await page.mouse.move(box.x + box.width - 16, y);
    await page.mouse.down();
    for (let i = 1; i <= 30; i++) {                           // right end to left end in 30 moves, reading the page on the way
      await page.mouse.move(box.x + box.width - 16 - (box.width - 32) * (i / 30), y);
      if (i % 10 === 0) { await rest(page, 420); seen.push([+await page.inputValue('[data-st-range]'), shownSlugs(await cards(page)).length, await status(page)]); }
    }
    ok('drag: while the pointer is still down, the cards and the count already match the slider',
      seen.every(([b, n, s]) => n === all.filter((c) => rupees(c.price) <= b).length && s.startsWith(n + ' of 12 stays fit ₹' + b.toLocaleString('en-US') + ' ')), seen);
    for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 16 + (box.width - 32) * 0.145 * (i / 12), y);   // back up to about ₹900
    await page.mouse.up();
    await rest(page);
    const b = +await page.inputValue('[data-st-range]');
    let now = await cards(page);
    ok('drag: released near ₹900, the slider sits on a ₹50 step', b % 50 === 0 && b >= 800 && b <= 1000, b);
    ok('drag: the cards shown are exactly those at or under it', same(shownSlugs(now), all.filter((c) => rupees(c.price) <= b).map((c) => c.slug)), shownSlugs(now));
    ok('drag: the count line and the address agree', (await status(page)) === `${shownSlugs(now).length} of 12 stays fit ₹${b} a person a night for 2 people.` && new URL(page.url()).searchParams.get('budget') === String(b), (await status(page)) + ' ' + page.url());
    ok('drag: nothing is left half-moved', (await nothingHidden(page)).length === 0, await nothingHidden(page));
    await shot(page, '1440-list-dragged');

    // people: the browser's prices against the server's, for every party size
    await page.focus('[data-st-range]');
    await page.keyboard.press('End');
    const wrong = [];
    for (const g of [1, 3, 4, 5, 6, 7, 8, 9, 10, 2]) {
      await setGuests(page, g);
      const want = await served(page, '?guests=' + g), got = await cards(page);
      if (!same(want.map((c) => [c.slug, c.price, c.per]), got.map((c) => [c.slug, c.price, c.per]))) wrong.push(g);
    }
    ok('people: for 1 to 10 people the browser shows the same prices, words and order as the server', wrong.length === 0, wrong);
    await page.click('[data-st-step="1"]');
    await rest(page);
    ok('people: plus makes it 3 and the address says so', (await page.inputValue('[data-st-guests]')) === '3' && new URL(page.url()).searchParams.get('guests') === '3', page.url());
    ok('people: the links to the stays carry it', await page.evaluate(() => [...document.querySelectorAll('[data-st-link]')].every((a) => a.getAttribute('href').endsWith('/?guests=3'))));
    for (let i = 0; i < 12; i++) await page.click('[data-st-step="1"]');
    ok('people: it stops at 10', (await page.inputValue('[data-st-guests]')) === '10');
    for (let i = 0; i < 12; i++) await page.click('[data-st-step="-1"]');
    ok('people: and at 1', (await page.inputValue('[data-st-guests]')) === '1' && (await status(page)).endsWith('for 1 person.'), await status(page));
    await page.click('[data-st-step="1"]');

    // kind and region
    await page.check('[data-st-kind][value=hostel]', { force: true });
    await page.selectOption('[data-st-region]', 'Goa');
    await rest(page);
    now = await cards(page);
    const want = await served(page, '?kind=hostel&region=Goa');
    ok('kind and region: the same stays the server would show', same(shownSlugs(now), shownSlugs(want)) && shownSlugs(now).length === 1, shownSlugs(now));
    ok('kind and region: in the address, and read out', page.url().endsWith('?kind=hostel&region=Goa') && (await page.evaluate(() => document.querySelector('[data-st-live]').textContent)).endsWith('Kind: Hostel or dormitory. Region: Goa.'), page.url());
    await page.check('[data-st-kind][value=camp]', { force: true });
    await rest(page);
    ok('empty: a kind the region does not have is said plainly', await page.evaluate(() => !document.querySelector('[data-st-empty]').hidden && document.querySelector('[data-st-empty-text]').textContent === 'No stay of this kind in this region yet.'));
    await page.click('[data-st-raise]');
    await rest(page);
    ok('empty: "Show every kind and region" brings all 12 back', shownSlugs(await cards(page)).length === 12 && await page.evaluate(() => document.querySelector('[data-st-empty]').hidden));
    await page.check('[data-st-kind][value=hotel]', { force: true });
    await page.focus('[data-st-range]');
    await page.keyboard.press('Home');
    await rest(page);
    const said = await page.evaluate(() => document.querySelector('[data-st-empty-text]').textContent);
    ok('empty: nothing fits ₹450 for hotels, and the page names the lowest price', said === 'No stay fits ₹450 a person a night for 2 people. The lowest price is ₹1,200.', said);
    await shot(page, '1440-list-empty');
    await page.click('[data-st-raise]');
    await rest(page);
    now = await cards(page);
    ok('empty: the button sets the slider there and a stay appears', (await page.inputValue('[data-st-range]')) === '1200' && shownSlugs(now).length === 1 && await page.evaluate(() => document.activeElement.matches('[data-st-range]')), shownSlugs(now));
    shareUrl = page.url();
    ok('share: the address holds the whole view', new URL(shareUrl).search === '?budget=1200&kind=hotel', shareUrl);
    ok('desktop list: no console errors', errors.length === 0, errors.join(' | '));

    // dates go to the server
    await page.goto(BASE + '/stays/?guests=3&utm_source=test', { waitUntil: 'networkidle' });
    await page.fill('[name=checkin]', '2027-02-05');
    await page.locator('[name=checkin]').blur();
    await page.waitForURL(/checkin=2027-02-05/);
    await page.selectOption('[name=nights]', '3');
    await page.waitForURL(/nights=3/);
    await page.waitForLoadState('networkidle');
    const u = new URL(page.url());
    ok('dates: choosing a check-in and nights asks the server, keeping people and the campaign tag', u.searchParams.get('guests') === '3' && u.searchParams.get('checkin') === '2027-02-05' && u.searchParams.get('nights') === '3' && u.searchParams.get('utm_source') === 'test', page.url());
    const dated = await cards(page);
    ok('dates: every card shows a total for those nights', dated.length === 12 && dated.every((c) => /^₹[\d,]+$/.test(c.total)), dated.map((c) => c.total));
    const bad = [];
    for (const g of [1, 2, 5, 3]) {
      await setGuests(page, g);
      const want2 = await served(page, `?guests=${g}&checkin=2027-02-05&nights=3`), got = await cards(page);
      if (!same(want2.map((c) => [c.slug, c.price, c.per, c.total]), got.map((c) => [c.slug, c.price, c.per, c.total]))) bad.push(g);
    }
    ok('dates: with dates too, the browser re-prices people exactly as the server does (weekend nights included)', bad.length === 0, bad);
    await shot(page, '1440-list-dates');
    await ctx.close();
  }

  /* ------------------------------------------------------------ 3. no JavaScript */
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    await page.goto(BASE + shareUrl.replace(/^https?:\/\/[^/]+/, ''), { waitUntil: 'networkidle' });
    const got = await page.$$eval('[data-st-card]:not([hidden]) [data-st-link]', (a) => a.map((x) => x.getAttribute('data-st-link')));
    ok('no JavaScript: the shared address shows the same view', got.length === 1 && (await page.inputValue('[data-st-range]')) === '1200' && await page.isChecked('[name=kind][value=hotel]'), got);
    await page.goto(BASE + '/stays/', { waitUntil: 'networkidle' });
    ok('no JavaScript: every card is visible and the form has its button', (await page.$$eval('[data-st-card]', (c) => c.filter((e) => e.getBoundingClientRect().height > 100 && getComputedStyle(e).opacity === '1').length)) === 12 && await page.isVisible('.st-nojs'));
    await page.fill('[name=guests]', '4');
    await page.check('[name=kind][value=homestay]', { force: true });
    await page.selectOption('[name=region]', 'Rajasthan');
    await page.fill('[name=checkin]', '2027-02-12');
    await page.selectOption('[name=nights]', '2');
    await page.click('.st-nojs');
    await page.waitForLoadState('networkidle');
    const u = new URL(page.url());
    const shown = await page.$$eval('[data-st-card]:not([hidden]) h3', (h) => h.map((x) => x.textContent.trim()));
    ok('no JavaScript: "Show stays" sends every choice and the server answers', ['guests=4', 'kind=homestay', 'region=Rajasthan', 'checkin=2027-02-12', 'nights=2', 'budget='].every((p) => u.search.includes(p)) && same(shown, ['Lake-side homestay, Udaipur']), u.search + ' ' + shown);
    ok('no JavaScript: the total for the dates is on the card', /in total for 2 nights from 12 Feb 2027/.test(await page.textContent('[data-st-card]:not([hidden])')));
    await shot(page, '390-nojs-list', true);
    await page.click('[data-st-card]:not([hidden]) [data-st-link]');
    await page.waitForLoadState('networkidle');
    ok('no JavaScript: the stay opens with the people and dates', /\/stays\/ur-s-\d+\/\?guests=4&checkin=2027-02-12&nights=2$/.test(page.url()) && /For 4 people, 2 nights from 12 Feb 2027: 2 rooms/.test(await page.textContent('.st-rooms')), page.url());
    ok('no JavaScript: "Update the price" is there, and the photos scroll by themselves', await page.isVisible('.st-book .st-nojs') && await page.evaluate(() => { const t = document.querySelector('[data-st-track]'); return t.scrollWidth > t.clientWidth && getComputedStyle(t).overflowX === 'auto' && !document.querySelector('.st-gal__nav').offsetHeight; }));
    await page.click('.st-book [data-quote-open]');
    ok('no JavaScript: "Request this stay" jumps to the enquiry form at the foot of the page', page.url().endsWith('#quote') && await page.evaluate(() => { const r = document.querySelector('#quote').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
    const where = await page.inputValue('#quote-form-where');
    ok('no JavaScript: the form already says which stay, how many people and when', /^Stay UR-S-\d+ · Lake-side homestay, Udaipur · 4 people$/.test(where) && (await page.inputValue('#quote-form-pax')) === '4' && (await page.inputValue('#quote-form-month')) === '2027-02' && (await page.inputValue('#quote-form-note')) === 'Check-in 12 Feb 2027, 2 nights.', where);
    await page.check('#quote-form [name=hub][value=self]', { force: true });
    await page.check('#quote-form [name=budget_band][value="lt15"]', { force: true });
    await page.fill('#quote-form-name', 'Asha Verma');
    await page.fill('#quote-form-wa', '9812345678');
    await page.check('#quote-form [name=consent]');
    await page.waitForTimeout(3200);                          // the form refuses a send in its first seconds (a robot's speed)
    await Promise.all([page.waitForURL(/\/thank-you\//), page.click('#quote-form [data-form-send]')]);
    ok('no JavaScript: the made-up enquiry is sent and the thank-you page gives a reference', /UR-\d{4}-\d{4}/.test(await page.textContent('main')), page.url());
    ok('no JavaScript: no console errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  /* ------------------------------------------------------------ 4. reduced motion; anime.js missing; site.js missing */
  for (const [label, opts, block] of [['reduced motion', { reducedMotion: 'reduce' }, null], ['anime.js blocked', {}, '**/anime.v1.min.js*'], ['site.js blocked', {}, '**/site.js*'], ['stays.js blocked', {}, '**/stays.js*']]) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, ...opts });
    if (block) await page.route(block, (r) => r.abort());
    await page.goto(BASE + '/stays/', { waitUntil: 'networkidle' });
    await rest(page, 300);
    ok(`${label}: nothing on the list is hidden, at once`, (await nothingHidden(page)).length === 0 && (await page.$$eval('[data-st-card]:not([hidden])', (c) => c.length)) === 12, await nothingHidden(page));
    if (/site|stays/.test(label)) {
      ok(`${label}: the page is the plain form, with its "Show stays" button`, await page.isVisible('.st-nojs'));
    } else {
      await page.focus('[data-st-range]');
      await page.keyboard.press('Home');
      const at = await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [...document.querySelectorAll('[data-st-card]')].filter((c) => !c.hidden).length + ' ' + [...document.querySelectorAll('[data-st-card][style]')].filter((c) => c.getAttribute('style')).length; });
      ok(`${label}: the slider still filters, and cards simply hide (no move, checked in the same instant)`, at === '2 0', at);
    }
    await page.goto(BASE + (await page.$eval('[data-st-link]', (a) => a.getAttribute('data-st-link'))), { waitUntil: 'networkidle' });
    await rest(page, 300);
    ok(`${label}: nothing on the stay page is hidden`, (await nothingHidden(page)).length === 0, await nothingHidden(page));
    const real = errors.filter((e) => !/requestfailed|ERR_FAILED/.test(e));
    ok(`${label}: no console errors`, real.length === 0, real.join(' | '));
    await ctx.close();
  }

  /* ------------------------------------------------------------ 5. one stay: photos, people, the request */
  for (const [w, h, touch] of [[390, 844, true], [1440, 900, false]]) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
    await page.goto(BASE + '/stays/', { waitUntil: 'networkidle' });
    const slug = await page.evaluate(() => [...document.querySelectorAll('[data-st-link]')].find((a) => a.textContent === 'Backpacker hostel, Old Manali').getAttribute('data-st-link'));
    await page.goto(BASE + slug, { waitUntil: 'networkidle' });
    await rest(page, 900);
    await shot(page, w + '-stay');
    await shot(page, w + '-stay-full', true);
    const at = () => page.evaluate(() => [document.querySelector('[data-st-at]').textContent, Math.round(document.querySelector('[data-st-track]').scrollLeft), document.querySelector('[data-st-go="-1"]').disabled, document.querySelector('[data-st-go="1"]').disabled]);
    const start = await at();
    await page.click('[data-st-go="1"]');
    await rest(page, 700);
    const next = await at();
    ok(`${w} photos: Next moves one photo on and the count follows`, start[0] === '1' && start[2] === true && next[0] === '2' && next[1] > start[1] && next[2] === false, [start, next]);
    await page.focus('[data-st-track]');
    await page.keyboard.press('ArrowRight');
    await rest(page, 700);
    const third = await at();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await rest(page, 900);
    const back = await at();
    ok(`${w} photos: the arrow keys do the same when the strip has focus`, third[0] === '3' && back[0] === '1' && back[1] === 0 && back[2] === true, [third, back]);
    for (let i = 0; i < 5; i++) { await page.click('[data-st-go="1"]', { force: true }).catch(() => {}); await rest(page, 450); }
    ok(`${w} photos: at the last photo Next is switched off`, (await at())[3] === true && (await at())[0] === (w < 640 ? '5' : '4'), await at());

    const wrong = [];
    for (const g of [1, 3, 4, 7, 10, 2]) {
      await setGuests(page, g);
      const html = await (await page.request.get(BASE + slug + '?guests=' + g)).text();
      const want = [...html.matchAll(/data-st-party>([^<]*)</g)].map((m) => m[1]).concat(html.match(/data-st-price>([^<]*)</)[1], html.match(/data-st-per>([^<]*)</)[1]);
      const got = await page.evaluate(() => [...document.querySelectorAll('[data-st-party]')].map((e) => e.textContent).concat(document.querySelector('.st-book [data-st-price]').textContent, document.querySelector('.st-book [data-st-per]').textContent));
      if (!same(want, got)) wrong.push([g, want, got]);
    }
    ok(`${w} people: for 1 to 10 people the rooms and the "from" price read exactly as the server writes them`, wrong.length === 0, wrong[0]);
    await page.click('.st-book [data-st-step="1"]');
    await rest(page);
    ok(`${w} people: plus makes it 3; the address follows; a double room for three is two rooms`, new URL(page.url()).search === '?guests=3' && (await page.textContent('.st-rooms')).includes('For 3 people: 2 rooms, ₹2,800 a night. That is ₹934 a person.'), page.url());
    await setGuests(page, 1);
    ok(`${w} people: one person in a double room pays for the room, and the page says so`, (await page.textContent('.st-rooms')).includes('For 1 person: 1 room, ₹1,400 a night. One person pays for the whole room.'));
    await setGuests(page, 3);
    ok(`${w} people: the way back to the list keeps the number`, (await page.getAttribute('.st-back a', 'href')) === '/stays/?guests=3');

    // one yellow button on screen at a time, all the way down
    const twice = await page.evaluate(async () => {
      const bad = [];
      for (let y = 0; y <= document.body.scrollHeight; y += 150) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
        const on = [...document.querySelectorAll('.ur-btn--primary')].filter((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.height > 0 && r.bottom > 0 && r.top < innerHeight && c.visibility !== 'hidden' && c.backgroundColor === 'rgb(235, 204, 40)' && !e.closest('[inert]') && (!e.closest('.ur-bar') || e.closest('.ur-bar').classList.contains('is-on')); });
        if (on.length > 1) bad.push(y + ': ' + on.map((e) => e.textContent.trim()).join(' + '));
      }
      scrollTo(0, 0);
      return bad;
    });
    ok(`${w}: never two yellow buttons on screen, at any scroll position`, twice.length === 0, twice.slice(0, 3));

    let sent = null;
    page.on('request', (r) => { if (r.url().endsWith('/api/lead.php') && r.method() === 'POST') sent = r.postDataJSON(); });
    await page.evaluate(() => document.querySelector('.st-book [data-quote-open]').scrollIntoView({ block: 'center' }));
    await page.click('.st-book [data-quote-open]');
    await rest(page, 900);
    const sheet = await page.evaluate(() => ({ modal: document.querySelector('.ur-sheet').matches(':modal'), title: document.querySelector('[data-sheet-title]').textContent, sub: document.querySelector('[data-sheet-sub]').textContent,
      where: document.querySelector('#quote-form-where').value, pax: document.querySelector('#quote-form-pax').value, whereShown: document.querySelector('#quote-form-where').getBoundingClientRect().height > 0 }));
    ok(`${w} request: the button opens the site's enquiry form as a request for this stay`, sheet.modal && sheet.title === 'Request this stay' && sheet.sub === 'Backpacker hostel, Old Manali' && sheet.whereShown, sheet);
    ok(`${w} request: it is filled in with the stay code, the title and 3 people`, /^Stay UR-S-\d{4} · Backpacker hostel, Old Manali · 3 people$/.test(sheet.where) && sheet.pax === '3', sheet);
    await shot(page, w + '-stay-request');
    if (w === 1440) {                                         // one real, made-up enquiry: sent once
      await page.selectOption('#quote-form-month', { index: 1 });
      await page.check('#quote-form [name=hub][value=self]', { force: true });
      await page.click('#quote-form [data-form-next]');
      await page.check('#quote-form [name=budget_band][value="lt15"]', { force: true });
      await page.fill('#quote-form-name', 'Asha Verma');
      await page.fill('#quote-form-wa', '9812345678');
      await page.check('#quote-form [name=consent]');
      const label = await page.textContent('#quote-form [data-form-send]');
      const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/lead.php')), page.click('#quote-form [data-form-send]')]);
      const body = await res.json().catch(() => ({}));
      await rest(page, 900);
      ok('request: the send button says "Send my request"', label === 'Send my request', label);
      ok('request: the server takes it and gives a reference', res.status() === 200 && body.ok === true && /^UR-\d{4}-\d{4}$/.test(body.lead_ref || ''), res.status() + ' ' + JSON.stringify(body).slice(0, 200));
      ok('request: what was sent is a custom-trip request naming the stay', !!sent && sent.type === 'custom' && sent.package_slug === '' && /^Stay UR-S-\d{4} · Backpacker hostel, Old Manali · 3 people$/.test(sent.destination_idea) && sent.pax === '3' && sent.landing_path.startsWith('/stays/'), sent);
      ok('request: the visitor sees "You’re done." with the reference', await page.evaluate((ref) => !document.querySelector('[data-form-done="quote-form"]').hidden && document.querySelector('[data-done-ref]').textContent === ref, body.lead_ref));
      await shot(page, '1440-stay-sent');
    } else {
      await page.keyboard.press('Escape');
      await rest(page, 600);
      await page.evaluate(() => scrollTo(0, document.querySelector('.st-rooms').getBoundingClientRect().top + scrollY));
      await rest(page, 600);
      ok('390: once the button has scrolled away the bottom bar is there', await page.evaluate(() => document.querySelector('.ur-bar').classList.contains('is-on')));
      await page.click('.ur-bar [data-quote-open]');
      await rest(page, 900);
      ok('390: the bottom bar opens the same request, filled in', await page.evaluate(() => document.querySelector('.ur-sheet').matches(':modal') && document.querySelector('[data-sheet-title]').textContent === 'Request this stay' && /· 3 people$/.test(document.querySelector('#quote-form-where').value)));
    }
    ok(`${w} stay: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  /* ------------------------------------------------------------ 6. five sizes, 200% text, touch targets */
  for (const [w, h] of [[390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    for (const [name, url] of [['list', '/stays/'], ['list with dates', '/stays/?guests=3&checkin=2027-02-05&nights=3&budget=1500'], ['stay', null]]) {
      await page.goto(BASE + (url || (await page.$eval('[data-st-link]', (a) => a.getAttribute('data-st-link'))) + '?guests=3&checkin=2027-02-05&nights=3'), { waitUntil: 'networkidle' });
      await rest(page, 700);
      const small = await page.evaluate(() => [...document.querySelectorAll('.st input, .st select, .st button, .st a, .st .ur-chip')].filter((e) => { const r = e.getBoundingClientRect(); const big = e.matches('.st-card__title a') ? e.closest('.st-card').getBoundingClientRect() : r; return r.width > 0 && !e.matches('[type=radio]') && !e.closest('p.st-how, p.st-secret') && (big.height < 44 || big.width < 44); }).map((e) => (e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
      ok(`${w} ${name}: no sideways scroll`, (await sideways(page)) <= 0, await sideways(page));
      ok(`${w} ${name}: every control is at least 44 px`, small.length === 0, small.slice(0, 6));
      if (w !== 390 && w !== 1440) await shot(page, `${w}-${name.replace(/ /g, '-')}`);
    }
    ok(`${w}: no console errors on the three pages`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, { viewport: { width: 390, height: 844 } });
    for (const [name, url] of [['list', '/stays/?checkin=2027-02-05&nights=3'], ['stay', null]]) {
      await page.goto(BASE + (url || (await page.$eval('[data-st-link]', (a) => a.getAttribute('data-st-link'))) + '?guests=3&checkin=2027-02-05&nights=3'), { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: 'html{font-size:200%}' });
      await rest(page, 400);
      const cut = await page.evaluate(() => [...document.querySelectorAll('.st *')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 2 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').map((e) => e.className || e.tagName));
      ok(`390 at 200% text, ${name}: no sideways scroll and no text cut off`, (await sideways(page)) <= 0 && cut.length === 0, [await sideways(page), cut.slice(0, 5)]);
      await shot(page, `390-200pc-${name}`, true);
    }
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(out.join('\n'));
const failed = out.filter((l) => l.startsWith('FAIL')).length;
console.log(`\n${out.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
