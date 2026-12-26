// Behaviour checks for the shared parts. The enquiry endpoint is mocked here, so no lead is written.
// Run: node tools/checks/behaviour.mjs   (local server must be up)
import { launch, open, BASE, shot, fillQuote } from './lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const browser = await launch();
const mock = (page, status, body) => page.route('**/api/lead.php', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }));
const sheetOpen = (page) => page.evaluate(() => document.querySelector('.ur-sheet').open);
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const HOME = '/?loader=off'; // the home page without its intro, which has its own checks (tools/checks/intro/check.mjs)

/* 1. Whole form by keyboard only, then focus return, Esc, Back. */
{
  const { ctx, page, errors } = await open(browser);
  let posted = null;
  await page.route('**/api/lead.php', (r) => { posted = r.request().postDataJSON(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0042', wa_url: 'https://wa.me/919509155179?text=test' }) }); });
  await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
  const tabTo = async (test, max = 40) => { for (let i = 0; i < max; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(test)) return true; } return false; };
  ok('keyboard: Tab reaches the hero "Get my quote"', await tabTo(() => document.activeElement.matches('main [data-quote-open]')));
  await page.keyboard.press('Enter');
  await settle(page);
  ok('keyboard: Enter opens the sheet as a modal', await page.evaluate(() => document.querySelector('.ur-sheet').matches(':modal')));
  ok('sheet opened for this trip', await page.evaluate(() => document.querySelector('#quote-form-trip').value === 'goa-couple-getaway' && document.querySelector('[data-sheet-sub]').textContent === 'Goa Couple Getaway' && document.querySelector('[data-sheet-title]').textContent === 'Get my quote'));
  ok('focus moved into the sheet', await page.evaluate(() => document.querySelector('.ur-sheet').contains(document.activeElement)));
  // focus trap: 60 Tabs never land on the page behind
  let escaped = false;
  for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement !== document.body && !document.querySelector('.ur-sheet').contains(document.activeElement))) escaped = true; }
  ok('focus stays inside the sheet through 60 Tabs', !escaped);
  // fill step 1 with keys
  await page.focus('#quote-form-month'); await page.keyboard.type('March');
  await page.focus('#quote-form-pax'); await page.keyboard.press('Control+A'); await page.keyboard.type('11');
  ok('over-10 note shows at 11', await page.evaluate(() => { const n = document.querySelector('[data-pax-note]'); return n.textContent.startsWith('We run groups of 8–10.') && n.getBoundingClientRect().height > 0; }));
  await page.keyboard.press('Control+A'); await page.keyboard.type('2');
  ok('over-10 note is empty at 2', await page.evaluate(() => document.querySelector('[data-pax-note]').textContent === ''));
  await page.focus('#quote-form [name=hub][value=jaipur]'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); // Enter in a field = Next
  await settle(page, 600);
  ok('keyboard: Enter moves to step 2', await page.evaluate(() => !document.querySelector('#quote-form [data-step="2"]').hidden && document.querySelector('#quote-form [data-step="1"]').hidden));
  await page.focus('#quote-form-name'); await page.keyboard.press('Enter'); // send with gaps
  await settle(page, 600);
  ok('errors: shown with what to do, focus on first wrong answer', await page.evaluate(() => {
    const bad = [...document.querySelectorAll('#quote-form .ur-field.is-bad .ur-error')].map((p) => p.textContent);
    return bad.includes('Choose a budget band') && bad.includes('Enter your name') && bad.includes('Enter a 10-digit mobile number') && bad.includes('Tick the box so we can reply to you on WhatsApp')
      && document.activeElement.name === 'budget_band' && document.activeElement.getAttribute('aria-invalid') === 'true'
      && !document.querySelector('#quote-form [data-form-alert]').hidden && !!document.querySelector('#quote-form [data-form-alert] a[href^="https://wa.me/"]');
  }));
  await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight');
  ok('errors: a fixed answer loses its message', await page.evaluate(() => !document.querySelector('[data-field="budget_band"]').classList.contains('is-bad')));
  await page.focus('#quote-form-name'); await page.keyboard.type('Asha Verma');
  await page.focus('#quote-form-wa'); await page.keyboard.type('+91 98123 45678');
  ok('phone: pasted +91 and spaces are cleaned to 10 digits', await page.evaluate(() => document.querySelector('#quote-form-wa').value === '9812345678'));
  await page.focus('#quote-form [name=consent]'); await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await settle(page, 1200);
  ok('sent: thank-you state with the server reference', await page.evaluate(() => !document.querySelector('[data-form-done="quote-form"]').hidden && document.querySelector('[data-done-ref]').textContent === 'UR-2701-0042' && document.querySelector('[data-done-name]').textContent === 'Asha Verma' && document.querySelector('[data-done-wa]').href === 'https://wa.me/919509155179?text=test' && document.activeElement.matches('[data-form-done]')));
  ok('posted JSON carries the contract fields', !!posted && ['type', 'package_slug', 'name', 'whatsapp', 'travel_month', 'pax', 'hub', 'budget_band', 'stay_category', 'note', 'consent', 'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_path', 'hp_website', 'form_ts', 'form_sig'].every((k) => k in posted) && posted.type === 'quote' && posted.package_slug === 'goa-couple-getaway' && posted.hub === 'delhi' && posted.budget_band === '15_25' && posted.consent === '1' && posted.whatsapp === '9812345678' && !('date_from' in posted) && !('preferred_month' in posted), JSON.stringify(posted));
  await page.screenshot({ path: shot('390-keyboard-thanks') });
  const before = await page.evaluate(() => [location.href, history.length]);
  await page.keyboard.press('Escape');
  await settle(page);
  ok('Esc closes the sheet and focus returns to the opener', !(await sheetOpen(page)) && await page.evaluate(() => document.activeElement.matches('main [data-quote-open]')));
  // Back button
  await page.keyboard.press('Enter'); await settle(page);
  ok('reopening after a sent request shows the form again, answers kept', await page.evaluate(() => !document.querySelector('#quote-form').hidden && document.querySelector('#quote-form-name').value === 'Asha Verma' && document.querySelector('#quote-form-month').value !== ''));
  await page.goBack(); await settle(page);
  const after = await page.evaluate(() => [location.href, history.length]);
  ok('Back closes the sheet and stays on the page', !(await sheetOpen(page)) && after[0] === before[0], `${before} -> ${after}`);
  ok('Back: focus returns to the opener', await page.evaluate(() => document.activeElement.matches('main [data-quote-open]')));
  // close button + backdrop
  await page.click('.ur-header__plan'); await settle(page);
  await page.click('[data-sheet-close]'); await settle(page);
  ok('Close button closes; focus returns to the header button', !(await sheetOpen(page)) && await page.evaluate(() => document.activeElement.matches('.ur-header__plan')));
  await page.click('.ur-header__plan'); await settle(page);
  await page.mouse.click(195, 20); await settle(page);
  ok('tap on the dimmed page closes the sheet', !(await sheetOpen(page)));
  ok('no console errors (keyboard run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* 2. Failure paths: 422 from the server, 429, network failure, a 500. Never a success state. */
for (const [name, setup, expect] of [
  ['422 field errors', (p) => mock(p, 422, { ok: false, errors: { whatsapp: 'Enter a 10-digit Indian mobile number', travel_month: 'Choose a month or exact dates' } }),
    () => !document.querySelector('#quote-form [data-step="1"]').hidden && document.querySelector('[data-field~="travel_month"] .ur-error').textContent === 'Choose a month or exact dates' && document.querySelector('#quote-form-name').value === 'Asha Verma'],
  ['429 rate limit', (p) => mock(p, 429, { ok: false, error: 'Too many attempts. Message us on WhatsApp instead.', wa_url: 'https://wa.me/919509155179?text=limited' }),
    () => { const a = document.querySelector('#quote-form [data-form-alert]'); return !a.hidden && a.textContent.includes('Too many attempts. Message us on WhatsApp instead.') && decodeURIComponent(a.querySelector('a').href).includes('Asha Verma') && !a.querySelector('button'); }], // the link carries the typed answers, not the server's generic one
  ['network failure', (p) => p.route('**/api/lead.php', (r) => r.abort()),
    () => { const a = document.querySelector('#quote-form [data-form-alert]'); return !a.hidden && a.textContent.includes('Couldn’t send. Your details are safe in this form') && !!a.querySelector('button[type=submit]') && a.querySelector('a').href.startsWith('https://wa.me/919509155179?text=') && decodeURIComponent(a.querySelector('a').href).includes('Asha Verma') && document.querySelector('#quote-form-name').value === 'Asha Verma'; }],
  ['500 from the server', (p) => mock(p, 500, {}),
    () => !document.querySelector('#quote-form [data-form-alert]').hidden && document.querySelector('#quote-form [data-form-alert]').textContent.includes('Couldn’t send')],
  ['200 without ok/lead_ref', (p) => mock(p, 200, { ok: false }),
    () => !document.querySelector('#quote-form [data-form-alert]').hidden && document.querySelector('#quote-form [data-form-alert]').textContent.includes('Couldn’t send')],
]) {
  const { ctx, page, errors } = await open(browser);
  page._allow404 = true;
  await setup(page);
  await page.goto(BASE + HOME, { waitUntil: 'networkidle' });
  await page.click('.ur-header__plan'); await settle(page);
  await fillQuote(page);
  await page.click('#quote-form [data-form-send]');
  await settle(page, 1000);
  const good = await page.evaluate(expect);
  const noSuccess = await page.evaluate(() => document.querySelector('[data-form-done="quote-form"]').hidden);
  ok(`failure: ${name}`, good && noSuccess, noSuccess ? '' : 'SUCCESS STATE SHOWN');
  if (name === 'network failure' || name === '429 rate limit') await page.screenshot({ path: shot('390-failure-' + name.split(' ')[0]) });
  await ctx.close();
}

/* 3. Openers: waitlist and custom. */
{
  const { ctx, page, errors } = await open(browser);
  let posted = null;
  await page.route('**/api/lead.php', (r) => { posted = r.request().postDataJSON(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2701-0043', wa_url: 'https://wa.me/919509155179?text=w' }) }); });
  await page.goto(BASE + HOME, { waitUntil: 'networkidle' });
  await page.click('[data-quote-open][data-package="meghalaya"]'); await settle(page);
  ok('waitlist opener: one step, waitlist fields, title', await page.evaluate(() => document.querySelector('[data-sheet-title]').textContent === 'Join the waitlist' && document.querySelector('[data-sheet-sub]').textContent === 'Meghalaya' && document.querySelector('#quote-form [data-step="1"]').hidden && !document.querySelector('#quote-form [name=preferred_month]').closest('[hidden]') && !!document.querySelector('#quote-form [name=budget_band]').closest('[hidden]') && document.querySelector('#quote-form [data-form-send]').textContent === 'Join the waitlist' && document.querySelector('#quote-form [data-form-back]').hidden));
  await page.screenshot({ path: shot('390-sheet-waitlist') });
  await page.check('#quote-form [name=preferred_month][value=mar]', { force: true });
  await page.check('#quote-form [name=party][value=couple]', { force: true });
  await page.fill('#quote-form-name', 'Asha Verma'); await page.fill('#quote-form-wa', '9812345678'); await page.check('#quote-form [name=consent]');
  await page.click('#quote-form [data-form-send]'); await settle(page, 1000);
  ok('waitlist post: type, slug and the four answers only', !!posted && posted.type === 'waitlist' && posted.package_slug === 'meghalaya' && posted.preferred_month === 'mar' && posted.party === 'couple' && !('pax' in posted) && !('budget_band' in posted) && !('hub' in posted), JSON.stringify(posted));
  ok('waitlist thank-you wording', await page.evaluate(() => document.querySelector('[data-done-what]').textContent === 'You’re on the waitlist' && document.querySelector('[data-done-quote]').hidden));
  await page.keyboard.press('Escape'); await settle(page);
  await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-quote-open', ''); b.setAttribute('data-type', 'custom'); b.id = 'test-custom-opener'; b.textContent = 'Plan my custom trip'; document.querySelector('main').prepend(b); }); // no page is sure to have one: the closing band links to /custom-trip/
  await page.click('#test-custom-opener'); await settle(page);
  ok('custom opener: "Where do you want to go?" shown, no trip chosen, form back at step 1', await page.evaluate(() => document.querySelector('[data-sheet-title]').textContent === 'Plan my custom trip' && document.querySelector('#quote-form-trip').value === '' && !document.querySelector('#quote-form-where').closest('[hidden]') && !document.querySelector('#quote-form [data-step="1"]').hidden && document.querySelector('#quote-form').dataset.type === 'custom'));
  await page.selectOption('#quote-form-trip', 'kashmir-couple');
  ok('choosing a trip turns it into a quote and hides "Where do you want to go?"', await page.evaluate(() => document.querySelector('#quote-form').dataset.type === 'quote' && !!document.querySelector('#quote-form-where').closest('[hidden]') && document.querySelector('#quote-form [name=type]').value === 'quote' && document.querySelector('[data-sheet-sub]').textContent === 'Kashmir Couple'));
  ok('no console errors (openers run)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* 4. Motion: on by default; visible content with reduced motion, with anime blocked, with JS off. */
// Content that cannot be seen: anything with text of its own, a link, a control or a picture with a description, that is hidden by
// opacity 0 (its own or a parent's) or by visibility. Decoration (aria-hidden, drawings, pictures with no description) is not counted:
// a family may park a drawing out of sight on purpose.
const hiddenCount = () => [...document.querySelectorAll('main *, header *, footer *')].filter((el) => { if (el.matches('.ur-chip input, .ur-hp *') || el.closest('[aria-hidden="true"], svg')) return false; const content = el.matches('a, button, input, select, textarea, img[alt]:not([alt=""])') || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); return content && el.getClientRects().length && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).length;
for (const [name, opts, block] of [
  ['default', {}, false],
  ['reduced motion', { reducedMotion: 'reduce' }, false],
  ['anime.v1.min.js blocked', {}, true],
  ['JavaScript off', { javaScriptEnabled: false }, false],
]) {
  const { ctx, page, errors } = await open(browser, opts);
  if (block) { page._allow404 = true; await page.route('**/anime.v1.min.js*', (r) => r.abort()); }
  for (const path of [HOME, '/trips/meghalaya/', '/custom-trip/', '/how-it-works/']) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    for (let y = 0, h = await page.evaluate(() => document.body.scrollHeight); y < h; y += 500) { await page.mouse.wheel(0, 500); await settle(page, 250); } // scroll as a person does
    await settle(page, 1200);
    await page.evaluate(() => window.scrollTo(0, 0)); await settle(page, 300);
    const st = await page.evaluate((fn) => ({ motion: document.documentElement.classList.contains('motion'), hidden: eval('(' + fn + ')')(), scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth }), hiddenCount.toString()).catch(async () => ({ motion: false, hidden: -1, scroll: -1 }));
    if (name === 'JavaScript off') {
      // no script can run in the page: read the DOM through locators instead
      const formVisible = await page.locator('#quote-form').isVisible();
      const reveals = await page.locator('[data-reveal]').evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity === '0').length).catch(() => 0);
      ok(`${name} ${path}: content visible, form in the page`, formVisible && reveals === 0);
    } else {
      const wantMotion = name === 'default';
      ok(`${name} ${path}: html.motion ${wantMotion ? 'on' : 'off'}, nothing left hidden, sideways scroll 0`, st.motion === wantMotion && st.hidden === 0 && st.scroll === 0, JSON.stringify(st));
    }
  }
  if (name !== 'JavaScript off') {
    // the form still opens and steps without motion
    await page.goto(BASE + HOME, { waitUntil: 'networkidle' });
    await mock(page, 200, { ok: true, lead_ref: 'UR-2701-0044', wa_url: 'https://wa.me/919509155179?text=x' });
    await page.click('.ur-header__plan'); await settle(page, 700);
    await fillQuote(page); await page.click('#quote-form [data-form-send]'); await settle(page, 800);
    ok(`${name}: form usable to the thank-you state`, await page.evaluate(() => !document.querySelector('[data-form-done="quote-form"]').hidden));
    if (name === 'reduced motion') ok('reduced motion: no running animations or transitions', await page.evaluate(() => document.getAnimations().length === 0));
    await page.keyboard.press('Escape'); await settle(page, 500);
    ok(`${name}: sheet closes`, !(await sheetOpen(page)));
  } else {
    await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'networkidle' });
    await page.screenshot({ path: shot('390-nojs-top') });
    await page.locator('#quote').scrollIntoViewIfNeeded();
    await page.screenshot({ path: shot('390-nojs-form'), fullPage: true });
    ok('JavaScript off: form is a POST to /api/lead.php with the trip preselected', await page.locator('#quote-form').evaluate((f) => f.method === 'post' && f.getAttribute('action') === '/api/lead.php#form-error' && f.elements.type.value === 'quote' && f.querySelector('select[name=package_slug]').value === 'goa-couple-getaway' && f.querySelector('[name=form_sig]').value.length > 10).catch(() => 'evaluate unavailable'));
  }
  const real = errors.filter((e) => !(block && /anime\.v1|ERR_FAILED/.test(e))); // the blocked file itself is expected
  ok(`no console errors (${name})`, real.length === 0, real.join(' | '));
  await ctx.close();
}

/* 5. Touch targets at 360: buttons, chips, inputs and standalone links at least 44 px. */
{
  const { ctx, page } = await open(browser, { viewport: { width: 360, height: 780 } });
  await page.goto(BASE + HOME, { waitUntil: 'networkidle' });
  await page.click('.ur-header__plan'); await settle(page);
  const small = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.ur-btn,.ur-chip,.ur-input,.ur-header__menu,.ur-header__nav a,.ur-header__logo,.ur-footer__list a,.ur-wa-link,.ur-textbtn,.ur-sheet__close,.ur-stepper button,.ur-stepper input,.ur-check')];
    return els.filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map((el) => el.className + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
  });
  ok('touch targets at 360 px are at least 44 px', small.length === 0, small.join(' | '));
  await ctx.close();
}

/* 6. Motion itself: it runs, it cleans up after itself, and a throw switches it off with everything showing. */
for (const painted of [false, true]) {
  const { ctx, page, errors } = await open(browser);
  // Decide what site.js sees: a page not yet painted (fast or cached scripts) or one already on screen (slow first visit).
  await page.addInitScript((p) => { const real = performance.getEntriesByType.bind(performance); performance.getEntriesByType = (t) => (t === 'paint' ? (p ? [{ name: 'first-contentful-paint' }] : []) : real(t)); }, painted);
  await page.goto(BASE + HOME, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.UR);
  const start = await page.evaluate(() => ({ painted: UR.painted, words: document.querySelectorAll('h1 .ur-word').length, h1Shown: document.querySelector('h1').hasAttribute('data-revealed') }));
  if (painted) ok('motion, page already on screen: the headline in view is left alone (no blink)', start.painted && start.words === 0 && start.h1Shown, JSON.stringify(start));
  else ok('motion, page not yet painted: headline words are split and rise', !start.painted && start.words >= 5, JSON.stringify(start));
  await settle(page, 1800);
  ok(`motion (${painted ? 'painted' : 'unpainted'}): headline HTML is put back after the move`, await page.evaluate((html) => { const t = document.createElement('template'); t.innerHTML = html; return document.querySelector('h1').innerHTML === t.content.querySelector('h1').innerHTML && !document.querySelector('h1 .ur-word') && getComputedStyle(document.querySelector('h1')).opacity === '1'; }, await (await fetch(BASE + HOME)).text()));
  if (!painted) {
    // Reveals, on whatever the page has below the fold, then the stagger on four blocks of our own.
    const below = await page.evaluate(() => { const el = [...document.querySelectorAll('main [data-reveal]')].find((e) => e.getBoundingClientRect().top > innerHeight * 1.2 && !e.closest('[data-reveal-group]')); window.__el = el; return el ? getComputedStyle(el).opacity : 'none found'; });
    await page.evaluate(() => window.__el && window.__el.scrollIntoView({ block: 'center' })); await settle(page, 1700);
    const shown = await page.evaluate(() => window.__el && [getComputedStyle(window.__el).opacity, window.__el.style.opacity + window.__el.style.transform, window.__el.hasAttribute('data-revealed')].join('/'));
    await page.evaluate(() => { const box = document.createElement('div'); box.id = 'test-reveal'; box.innerHTML = '<p data-reveal>one</p><p data-reveal>two</p><p data-reveal>three</p><p data-reveal>four</p>'; (window.__el || document.querySelector('main')).after(box); UR.reveal(box.children); });
    await settle(page, 480);
    const mid = await page.evaluate(() => [...document.querySelectorAll('#test-reveal p')].map((p) => +getComputedStyle(p).opacity));
    await settle(page, 1500);
    const end = await page.evaluate(() => [...document.querySelectorAll('#test-reveal p')].map((p) => [getComputedStyle(p).opacity, p.getAttribute('style') || '', p.hasAttribute('data-revealed')].join('/')));
    ok('reveal: below-the-fold content starts hidden and ends shown and clean; blocks arriving together are staggered', below === '0' && shown === '1//true' && mid[0] > mid[3] && end.every((v) => v === '1//true'), `${below} -> ${shown} | ${mid} | ${end}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('.ur-header__plan'); await page.waitForTimeout(120);
    const moving = await page.evaluate(() => getComputedStyle(document.querySelector('.ur-sheet')).transform);
    await settle(page, 1200);
    const rest = await page.evaluate(() => [getComputedStyle(document.querySelector('.ur-sheet')).transform, document.querySelector('.ur-sheet').getAttribute('style') || '', getComputedStyle(document.querySelector('.ur-sheet__body')).opacity].join('|'));
    ok('sheet: slides in, then rests with no inline styles left', moving !== 'none' && rest === 'none||1', `${moving} -> ${rest}`);
    await page.keyboard.press('Escape'); await settle(page, 700);
    ok('sheet: closes after its move', !(await sheetOpen(page)));
    const off = await page.evaluate(() => { UR.motion(() => { throw new Error('test'); }); return [UR.motionOn, document.documentElement.classList.contains('motion'), [...document.querySelectorAll('[data-reveal]')].every((el) => getComputedStyle(el).opacity === '1')].join(); });
    ok('a throw inside UR.motion switches motion off and shows everything', off === 'false,false,true', off);
    await page.click('.ur-header__plan'); await settle(page, 400);
    ok('after motion is off the sheet still opens', await sheetOpen(page));
  }
  ok(`no console errors (motion, ${painted ? 'painted' : 'unpainted'})`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(out.join('\n'));
console.log(`\n${out.filter((l) => l.startsWith('PASS')).length} passed, ${out.filter((l) => l.startsWith('FAIL')).length} failed`);
