// Layout shift in real use, from a PerformanceObserver that runs for the whole visit (not only the load).
// Scenarios: first visit through the intro and the pop-up; a returning visitor whose saved choices load after
// first paint; "Show all 12 trips" on a phone; web fonts arriving late.
// Run: node cls.mjs   -> raw/cls.json and raw/cls-*.png
import path from 'node:path';
import { BASE, OBSERVE, RAW, SLOW_4G, cls, launch, phone, returning, save, throttle } from './lib.mjs';

const browser = await launch();
const out = { when: new Date().toISOString(), scenarios: [] };
const shot = (page, name) => page.screenshot({ path: path.join(RAW, `cls-${name}.png`) });

async function open({ width = 390, height = 844, url = '/', init = null, cpu = 4, net = null, route = null }) {
  const context = await browser.newContext(phone(width, height));
  const page = await context.newPage();
  await page.addInitScript(OBSERVE);
  if (init) await page.addInitScript(...init);
  if (route) await route(page);
  await throttle(page, { cpu, net });
  await page.goto(BASE + url, { waitUntil: 'commit' });
  return { context, page };
}
const read = (page) => page.evaluate(() => window.__obs);
function report(name, obs, extra = {}) {
  const r = {
    name, ...extra,
    cls: cls(obs.shifts), clsCountingShiftsAfterInput: cls(obs.shifts, { withInput: true }),
    shifts: obs.shifts.length, shiftsWithoutInput: obs.shifts.filter((s) => !s.input).length,
    biggest: [...obs.shifts].sort((a, b) => b.value - a.value).slice(0, 6), all: obs.shifts, paints: obs.paints, lcp: obs.lcp.at(-1),
  };
  out.scenarios.push(r);
  console.log(`\n${name}: CLS ${r.cls} (counting shifts within 500 ms of input: ${r.clsCountingShiftsAfterInput}), ${r.shifts} shifts, ${r.shiftsWithoutInput} without recent input`, extra.note ?? '');
  for (const s of r.biggest.slice(0, 4)) console.log(`   ${s.value} at ${s.t} ms${s.input ? ' (after input)' : ''}: ${s.sources.slice(0, 3).map((x) => `${x.node} [${x.from}] -> [${x.to}]`).join(' | ')}`);
  return r;
}

// ---- 1. first visit: intro, pop-up, three answers, "Show my trips"
for (const [width, height] of [[390, 844], [360, 740]]) {
  const { context, page } = await open({ width, height });
  await page.waitForSelector('dialog[open]', { timeout: 60000 });
  await page.waitForTimeout(1200);
  const afterIntro = await read(page);
  report(`first visit ${width}x${height}: load, intro, pop-up opens`, afterIntro);
  await page.locator('dialog[open] button', { hasText: 'Corporate team' }).tap();
  await page.waitForTimeout(700);
  await page.locator('#onboarding-city').selectOption('mumbai');
  await page.locator('dialog[open] button', { hasText: 'Next' }).tap();
  await page.waitForTimeout(700);
  // ₹20,000 with the keyboard: a range input takes a value only through events
  await page.locator('#onboarding-budget').evaluate((el) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '20000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(700);
  await page.locator('dialog[open] button', { hasText: 'Show my trips' }).tap();
  await page.waitForTimeout(2500);
  const all = await read(page);
  const later = { ...all, shifts: all.shifts.filter((s) => !afterIntro.shifts.some((a) => a.t === s.t)) };
  report(`first visit ${width}x${height}: answering the pop-up and "Show my trips"`, later, { scrollY: await page.evaluate(() => scrollY) });
  await shot(page, `first-visit-${width}-after-popup`);
  await context.close();
}

// ---- 2. returning visitor: corporate, Mumbai, ₹20,000 are read from storage after the first paint
for (const [label, opts] of [
  ['4x CPU, fast network', { cpu: 4 }],
  ['4x CPU, slow 4G', { cpu: 4, net: SLOW_4G }],
  ['6x CPU, slow 4G', { cpu: 6, net: SLOW_4G }],
]) {
  const { context, page } = await open({ url: '/', init: returning({ travellerType: 'corporate', cityId: 'mumbai', budget: 20000 }), ...opts });
  // What the server sent, before the saved choices are applied (the first frame).
  await page.waitForFunction(() => window.__obs?.paints.some((p) => p.name === 'first-contentful-paint'), null, { timeout: 60000 });
  const before = await page.evaluate(() => ({ t: Math.round(performance.now()), hero: document.querySelector('#hero-title + p')?.textContent.slice(0, 50), count: document.getElementById('trips-count')?.textContent, heroH: Math.round(document.querySelector('main section').getBoundingClientRect().height), budget: document.getElementById('hero-budget')?.value, city: document.getElementById('hero-city')?.value }));
  if (label.includes('fast')) await shot(page, 'returning-390-first-paint');
  await page.waitForFunction(() => document.getElementById('hero-budget')?.value === '20000', null, { timeout: 60000 });
  const swapAt = await page.evaluate(() => Math.round(performance.now()));
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ hero: document.querySelector('#hero-title + p')?.textContent.slice(0, 50), count: document.getElementById('trips-count')?.textContent, heroH: Math.round(document.querySelector('main section').getBoundingClientRect().height), budget: document.getElementById('hero-budget')?.value, city: document.getElementById('hero-city')?.value }));
  if (label.includes('fast')) await shot(page, 'returning-390-after-prefs');
  report(`returning visitor (corporate, Mumbai, ₹20,000), ${label}`, await read(page), { before, after, savedChoicesAppliedAtMs: swapAt });
  console.log('   first paint showed:', JSON.stringify(before), '\n   then became:', JSON.stringify(after), `at ~${swapAt} ms`);
  await context.close();
}

// ---- 2b. the same mechanism from a shared link (no storage): /?loader=off&for=solo&budget=20000 and the empty state
for (const url of ['/?loader=off&for=solo&budget=20000', '/?loader=off&for=solo&budget=5000']) {
  const { context, page } = await open({ url, init: returning() });
  await page.waitForFunction((b) => document.getElementById('hero-budget')?.value === b, url.match(/budget=(\d+)/)[1], { timeout: 60000 });
  await page.waitForTimeout(2500);
  report(`link ${url} (pop-up already answered), 4x CPU`, await read(page));
  await context.close();
}

// ---- 3. "Show all 12 trips" on a phone
{
  const { context, page } = await open({ url: '/', init: returning() });
  const button = page.locator('button', { hasText: /^Show all \d+ trips$/ });
  await button.waitFor();
  await page.waitForTimeout(1500);
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 200));
  await page.waitForTimeout(600);
  const pos = () => page.evaluate(() => {
    const li = document.querySelectorAll('#trips ul > li');
    const top = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
    return { scrollY: Math.round(scrollY), card6Top: top(li[5]), card7Top: top(li[6]), card7Shown: li[6] ? getComputedStyle(li[6]).display !== 'none' : null, docHeight: document.documentElement.scrollHeight, button: top([...document.querySelectorAll('button')].find((b) => /^Show all/.test(b.textContent))), focus: document.activeElement?.tagName };
  });
  const before = await pos();
  const pre = await read(page);
  await shot(page, 'show-all-before');
  const b = await button.boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(1500);
  const after = await pos();
  await shot(page, 'show-all-after');
  const all = await read(page);
  const tapEvents = all.events.filter((e) => e.id && !pre.events.some((p) => p.t === e.t && p.name === e.name));
  report('"Show all 12 trips" at 390x844, 4x CPU', { ...all, shifts: all.shifts.filter((s) => !pre.shifts.some((a) => a.t === s.t)) }, { before, after, interactionMs: Math.max(0, ...tapEvents.map((e) => e.dur)), longtasksAfterTap: all.longtasks.filter((t) => !pre.longtasks.some((p) => p.t === t.t)) });
  console.log('   before:', JSON.stringify(before), '\n   after: ', JSON.stringify(after));
  await context.close();
}

// ---- 4. web fonts arriving late (each .woff2 held back 2.5 s), with and without the pop-up; and never arriving
const slowFonts = (ms) => (page) => page.route('**/*.woff2', async (route) => { await new Promise((r) => setTimeout(r, ms)); await route.continue(); });
const noFonts = (page) => page.route('**/*.woff2', (route) => route.abort());
const measure = (page) => page.evaluate(() => {
  const h = (sel) => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null; };
  return { h1: h('#hero-title'), heroLead: h('#hero-title + p'), heroPanel: h('main section .panel'), heroSection: h('main section'), topBar: h('header'), firstCard: h('#trips li article'), page: document.documentElement.scrollHeight, fonts: [...document.fonts].filter((f) => f.status === 'loaded').length };
});
for (const [label, opts] of [
  ['returning visitor (no pop-up)', { url: '/', init: returning() }],
  ['first visit with the pop-up, loader off', { url: '/?loader=off' }],
]) {
  const { context, page } = await open({ ...opts, cpu: 4, route: slowFonts(2500) });
  await page.waitForFunction(() => window.__obs?.paints.some((p) => p.name === 'first-contentful-paint'), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  const fallback = await measure(page);
  if (label.startsWith('returning')) await shot(page, 'fonts-fallback');
  await page.waitForFunction(() => document.fonts.status === 'loaded' && [...document.fonts].some((f) => f.status === 'loaded'), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const loaded = await measure(page);
  if (label.startsWith('returning')) await shot(page, 'fonts-loaded');
  const obs = await read(page);
  report(`fonts 2.5 s late, ${label}, 390x844, 4x CPU`, obs, { fallback, loaded });
  console.log('   heights with fallback fonts:', JSON.stringify(fallback), '\n   heights with web fonts:     ', JSON.stringify(loaded));
  await context.close();
}
{
  const { context, page } = await open({ url: '/', init: returning(), cpu: 1, route: noFonts });
  await page.waitForTimeout(2500);
  out.fontsBlocked = await measure(page);
  console.log('\nfonts never arrive (heights):', JSON.stringify(out.fontsBlocked));
  await context.close();
}

save('cls.json', out);
await browser.close();
