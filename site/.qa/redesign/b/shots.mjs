// Part B of the redesign (docs/REDESIGN.md): screenshots and measurements of the trips, meet-ups, trust,
// footer and call-back dialog. Needs the site running.
// Run from site/: QA_BASE=http://localhost:3232 node .qa/redesign/b/shots.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = process.env.QA_BASE ?? 'http://localhost:3232';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const phone = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const VIEWS = {
  360: phone(360, 740),
  390: phone(390, 844),
  412: phone(412, 915),
  1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const failures = [];
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
};

async function open(options, query = '', theme) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => note(false, `page error: ${e.message}`));
  await page.goto(`${BASE}/?loader=off${query}`);
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  if (theme) await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  return page;
}
const shot = (target, name) => target.screenshot({ path: path.join(OUT, `${name}.png`) });
const toSection = async (page, selector) => {
  await page.evaluate((s) => document.querySelector(s).scrollIntoView({ behavior: 'instant' }), selector);
  await page.waitForTimeout(350);
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
// Every link, button, input and select that can be seen inside `scope`, smaller than 44px either way.
// A radio drawn as a chip is measured by its label, which is what a finger hits.
const small = (page, scope) =>
  page.evaluate((s) => {
    const out = [];
    for (const el of document.querySelectorAll(`${s} a, ${s} button, ${s} input, ${s} select`)) {
      const target = el.matches('input[type="radio"]') ? el.closest('label') : el;
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.width < 44 || r.height < 44) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.name).trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  }, scope);

for (const [tag, options] of Object.entries(VIEWS)) {
  const page = await open(options);
  note((await overflow(page)) <= 0, `${tag}: no sideways scroll (${await overflow(page)}px extra)`);
  for (const scope of ['#trips', '#meet-ups', '#trust', 'footer']) {
    const tiny = await small(page, scope);
    note(tiny.length === 0, `${tag}: every control in ${scope} is at least 44px${tiny.length ? `: ${tiny.join('; ')}` : ''}`);
  }

  await toSection(page, '#trips');
  await shot(page, `trips-${tag}`);
  await shot(page.locator('#trips article').first(), `card-${tag}`);

  const card = await page.evaluate(() => {
    const article = document.querySelector('#trips article');
    const [wa, call] = article.querySelectorAll('a, button');
    return {
      height: Math.round(article.getBoundingClientRect().height * 10) / 10,
      width: Math.round(article.getBoundingClientRect().width),
      oneRow: wa.getBoundingClientRect().top === call.getBoundingClientRect().top,
      buttons: `${Math.round(wa.getBoundingClientRect().width)} + ${Math.round(call.getBoundingClientRect().width)}`,
    };
  });
  console.log(`     ${tag}: first card ${card.width} x ${card.height}; buttons ${card.buttons}, ${card.oneRow ? 'one row' : 'two rows'}`);
  if (tag !== '1440') note(card.oneRow, `${tag}: the two card buttons sit on one row`);

  if (tag === '1440') {
    // Rows of three: the perforation, the first bill line and the buttons must sit at one height across a row,
    // whatever the titles and blurbs do. The 1440 card is 347px wide, so some blurbs wrap and some do not.
    const rows = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#trips article')];
      const y = (el) => Math.round(el.getBoundingClientRect().top);
      const facts = cards.map((c) => ({
        top: y(c),
        titleLines: Math.round(c.querySelector('h3').getBoundingClientRect().height / 26.4),
        headHeight: Math.round(c.firstElementChild.getBoundingClientRect().height),
        perf: y(c.querySelector('.lane')),
        bill: y(c.querySelector('dl')),
        foot: y(c.querySelector('a')),
      }));
      const byRow = {};
      for (const f of facts) (byRow[f.top] ??= []).push(f);
      return Object.values(byRow);
    });
    rows.forEach((row, i) => {
      const same = (key) => new Set(row.map((f) => f[key])).size === 1;
      note(
        same('perf') && same('bill') && same('foot'),
        `1440 row ${i + 1}: title lines ${row.map((f) => f.titleLines).join('/')}, perforation at ${row.map((f) => f.perf).join('/')}, bill at ${row.map((f) => f.bill).join('/')}, buttons at ${row.map((f) => f.foot).join('/')}`,
      );
    });
    // Force the wrap: a long title on the middle card of the first row.
    await page.evaluate(() => {
      document.querySelectorAll('#trips article h3')[1].textContent = 'Kasol and Kheerganga trek with a night camp at the hot spring';
    });
    const forced = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#trips article')].slice(0, 3);
      const y = (el) => Math.round(el.getBoundingClientRect().top);
      return cards.map((c) => [Math.round(c.querySelector('h3').getBoundingClientRect().height / 26.4), y(c.querySelector('.lane')), y(c.querySelector('dl')), y(c.querySelector('a'))]);
    });
    note(
      [1, 2, 3].every((k) => new Set(forced.map((f) => f[k])).size === 1) && forced[1][0] > 1,
      `1440, middle title forced to ${forced[1][0]} lines: perforation ${forced.map((f) => f[1]).join('/')}, bill ${forced.map((f) => f[2]).join('/')}, buttons ${forced.map((f) => f[3]).join('/')}`,
    );
    await shot(page, 'trips-1440-title-wraps');
  }

  if (tag === '390') {
    // Show all: the button goes, 12 cards show, focus lands on the seventh.
    await page.getByRole('button', { name: /Show all/ }).scrollIntoViewIfNeeded();
    await shot(page, 'trips-390-show-all-button');
    await page.getByRole('button', { name: /Show all/ }).click();
    await page.waitForTimeout(400);
    const all = await page.evaluate(() => ({
      visible: [...document.querySelectorAll('#trips li')].filter((li) => li.offsetHeight > 0).length,
      focused: [...document.querySelectorAll('#trips li')].indexOf(document.activeElement),
    }));
    note(all.visible === 12 && all.focused === 6, `390: after "Show all", ${all.visible} cards show and focus is on card ${all.focused + 1}`);
    await shot(page, 'trips-390-after-show-all');
    await page.screenshot({ path: path.join(OUT, 'page-390-full.png'), fullPage: true });
  }
  if (tag === '1440') await page.screenshot({ path: path.join(OUT, 'page-1440-full.png'), fullPage: true });

  if (tag === '390' || tag === '1440') {
    for (const [name, selector] of [['meetups', '#meet-ups'], ['trust', '#trust'], ['footer', 'footer']]) {
      await toSection(page, selector);
      await shot(page.locator(selector), `${name}-${tag}`);
    }
    if (tag === '1440') {
      const cols = await page.evaluate(() =>
        [...document.querySelectorAll('#meet-ups li')].map((li) => [...li.children].slice(1).map((c) => Math.round(c.getBoundingClientRect().left)).join(',')),
      );
      note(new Set(cols).size === 1, `1440: meet-up columns start at the same x in every row (${cols[0]})`);
    }
  }
  await page.context().close();

  if (tag === '390' || tag === '1440') {
    // Empty state, then "Raise budget": focus must land on #trips-count.
    const empty = await open(options, '&for=solo&budget=5000');
    await toSection(empty, '#trips');
    await shot(empty, `empty-${tag}`);
    note((await small(empty, '#trips')).length === 0, `${tag}: empty state controls are at least 44px`);
    // By keyboard, so the ring on the count line shows as a keyboard user sees it.
    await empty.getByRole('button', { name: /Raise budget/ }).focus();
    await empty.keyboard.press('Enter');
    await empty.waitForTimeout(400);
    note((await empty.evaluate(() => document.activeElement.id)) === 'trips-count', `${tag}: after "Raise budget", focus is on #trips-count`);
    await shot(empty, `empty-${tag}-after-raise`);
    await empty.context().close();

    const corp = await open(options, '&for=corporate');
    note((await corp.evaluate(() => !document.getElementById('meet-ups'))) === true, `${tag}: meet-ups are hidden for Corporate`);
    await toSection(corp, '#trips');
    await shot(corp, `corporate-${tag}`);
    await corp.context().close();
  }
}

// In-between widths: no sideways scroll, and a look at the two-column and first three-column layouts.
for (const width of [320, 640, 768, 1024, 1280, 1920]) {
  const page = await open({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  note((await overflow(page)) <= 0, `${width}: no sideways scroll (${await overflow(page)}px extra)`);
  const tiny = [];
  for (const scope of ['#trips', '#meet-ups', '#trust', 'footer']) tiny.push(...(await small(page, scope)));
  note(tiny.length === 0, `${width}: every control in the four sections is at least 44px${tiny.length ? `: ${tiny.join('; ')}` : ''}`);
  if (width === 320 || width === 768 || width === 1024) {
    await toSection(page, '#trips');
    await shot(page, `trips-${width}`);
    await toSection(page, '#meet-ups');
    await shot(page, `meetups-${width}`);
  }
  await page.context().close();
}

// The call-back dialog: empty, invalid, not sent. 390x420 stands for a phone with the keyboard open.
for (const [tag, options] of [['390x844', VIEWS[390]], ['390x420', phone(390, 420)], ['1440', VIEWS[1440]]]) {
  const page = await open(options);
  await page.locator('#trips').getByRole('button', { name: /Call me back/ }).first().click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.waitForTimeout(350);
  await shot(page, `dialog-${tag}-empty`);
  const tiny = await small(page, 'dialog[open]');
  note(tiny.length === 0, `${tag}: every control in the call-back dialog is at least 44px${tiny.length ? `: ${tiny.join('; ')}` : ''}`);

  await page.fill('input[name="name"]', '12');
  await page.fill('input[name="phone"]', '123');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  note((await page.evaluate(() => document.activeElement.name)) === 'name', `${tag}: invalid input sends focus to the first bad field`);
  await shot(page, `dialog-${tag}-invalid`);

  await page.fill('input[name="name"]', 'Asha Rao');
  await page.fill('input[name="phone"]', '9876543210');
  if (tag === '390x844') {
    // Hold the request so the "Sending…" state can be seen.
    await page.route('**/api/callback', async (route) => {
      await new Promise((r) => setTimeout(r, 600));
      await route.continue();
    });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    await shot(page, `dialog-${tag}-sending`);
  } else {
    await page.keyboard.press('Enter');
  }
  await page.waitForSelector('dialog [role="alert"]');
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => {
    const el = document.querySelector('dialog [role="alert"]');
    const r = el.getBoundingClientRect();
    return { focused: document.activeElement === el, top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.top >= 0 && r.bottom <= innerHeight, h: innerHeight };
  });
  note(box.focused && box.inside, `${tag}: the not-sent box is focused and inside the viewport (${box.top} to ${box.bottom} of ${box.h})`);
  note((await overflow(page)) <= 0, `${tag}: no sideways scroll with the dialog open`);
  await shot(page, `dialog-${tag}-not-sent`);
  await page.context().close();
}

// "Request sent" and "failed" cannot be reached without a webhook: the API's answer is stubbed for these two pictures only.
for (const [name, answer] of [['sent', { status: 200, body: '{"ok":true}' }], ['failed', { status: 500, body: '{"ok":false}' }]]) {
  const page = await open(VIEWS[390]);
  await page.route('**/api/callback', (route) => route.fulfill({ ...answer, contentType: 'application/json' }));
  await page.locator('#trips').getByRole('button', { name: /Call me back/ }).first().click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.fill('input[name="name"]', 'Asha Rao');
  await page.fill('input[name="phone"]', '9876543210');
  await page.getByLabel('Evening').check({ force: true });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await shot(page, `dialog-390x844-${name}-stubbed`);
  await page.context().close();
}

// Keyboard focus: a card button, the quiet card button, a form field, a chip, a footer link.
{
  const page = await open(VIEWS[390]);
  const article = page.locator('#trips article').first();
  await article.locator('a').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await shot(page, 'focus-390-card-primary');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await shot(page, 'focus-390-card-quiet');
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.waitForTimeout(300);
  await shot(page, 'focus-390-field');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await shot(page, 'focus-390-chip');
  await page.keyboard.press('Escape');
  await page.locator('footer a').first().focus();
  await page.keyboard.press('Tab');
  // Smooth scrolling is on and the footer is a long way down: wait until the page has stopped moving.
  await page.evaluate(
    () =>
      new Promise((done) => {
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still > 8) done();
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  await shot(page, 'focus-390-footer-link');
  await page.context().close();
}

// Tab through the four sections: every stop must show the 2px ring.
for (const tag of ['390', '1440']) {
  const page = await open(VIEWS[tag]);
  await page.evaluate(() => document.getElementById('trips-count').focus());
  const bare = [];
  let stops = 0;
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (!el.closest('#trips, #meet-ups, #trust, footer')) return 'outside';
      const cs = getComputedStyle(el);
      return { ring: cs.outlineStyle === 'solid' && cs.outlineWidth === '2px', what: `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 24)}"` };
    });
    if (stop === null) break;
    if (stop === 'outside') continue;
    stops++;
    if (!stop.ring) bare.push(stop.what);
  }
  note(bare.length === 0 && stops > 10, `${tag}: ${stops} Tab stops in the four sections, all with the 2px ring${bare.length ? `; without: ${bare.join('; ')}` : ''}`);
  await page.context().close();
}

// Reduced motion: colour transitions drop to nothing, and a card that enters does not scale or slide.
{
  const page = await open({ ...VIEWS[390], reducedMotion: 'reduce' });
  const dur = await page.evaluate(() => getComputedStyle(document.querySelector('#trips article a')).transitionDuration);
  await page.evaluate(() => {
    const el = document.getElementById('hero-budget');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '9000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.evaluate(() => {
    const el = document.getElementById('hero-budget');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '100000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // One frame after the cards come back: with motion on they would be part-way through a 200ms fade.
  const entering = await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done([...document.querySelectorAll('#trips li')].map((li) => `${getComputedStyle(li).opacity}/${getComputedStyle(li).transform}`))))),
  );
  // framer-motion's reducedMotion="user" stops the scale and the slide; the opacity fade stays, which is not movement.
  const still = entering.every((v) => /\/(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(v));
  note(parseFloat(dur) < 0.001 && still, `reduced motion: button transition ${dur}; cards one frame after re-entering (opacity/transform): ${[...new Set(entering)].join(', ')}`);
  await page.context().close();
}

// The two alternate palettes.
for (const theme of ['mist', 'dusk']) {
  const page = await open(VIEWS[390], '', theme);
  await toSection(page, '#trips');
  await shot(page, `card-390-${theme}`);
  for (const [name, selector] of [['meetups', '#meet-ups'], ['trust', '#trust'], ['footer', 'footer']]) {
    await toSection(page, selector);
    await shot(page.locator(selector), `${name}-390-${theme}`);
  }
  await page.locator('#trips').getByRole('button', { name: /Call me back/ }).first().click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.fill('input[name="name"]', '12');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await shot(page, `dialog-390-${theme}-invalid`);
  await page.context().close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failed.` : '\nAll passed.');
process.exit(failures.length ? 1 : 0);
