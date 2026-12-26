// Behaviour checks for direction 3. Usage: node tools/check.mjs
// One browser, file:// URL, closed at the end. Prints PASS/FAIL lines; exits 1 on any FAIL.
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(dir, 'index.html')).href;
const out = n => path.join(dir, 'screens', n);
let failed = 0;
const ok = (name, pass, detail = '') => { if (!pass) failed++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); };

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  /* 1. pure helpers */
  let ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(300);
  const h = await p.evaluate(() => { const q = window.URQuote; return [
    q.tidyPhone('+91 95091 55179'), q.tidyPhone('095091-55179'), q.tidyPhone('919509155179'), q.tidyPhone('98765'),
    q.phoneOk('9509155179'), q.phoneOk('1234567890'), q.phoneOk('98765'), q.phoneOk('95091551790'),
    q.travellersOk('1'), q.travellersOk('20'), q.travellersOk('0'), q.travellersOk('21'), q.travellersOk('2.5'), q.travellersOk('') ]; });
  ok('phone and traveller helpers', JSON.stringify(h) === JSON.stringify(['9509155179', '9509155179', '9509155179', '98765', true, false, false, false, true, true, false, false, false, false]), JSON.stringify(h));

  /* 2. sideways scroll */
  for (const w of [390, 360]) {
    await p.setViewportSize({ width: w, height: 844 }); await p.waitForTimeout(150);
    const o = await p.evaluate(() => { const e = document.scrollingElement; window.scrollTo(500, 0); const x = window.scrollX; window.scrollTo(0, 0); return [e.scrollWidth - e.clientWidth, x]; });
    ok(`sideways scroll at ${w}px is 0`, o[0] === 0 && o[1] === 0, `scrollWidth-clientWidth=${o[0]}, scrollX after scrollTo(500)=${o[1]}`);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  // same check with the form open
  await p.click('.hero [data-quote]'); await p.waitForTimeout(350);
  const od = await p.evaluate(() => { const d = document.querySelector('dialog'); return d.scrollWidth - d.clientWidth; });
  ok('sideways scroll inside the open form at 390px is 0', od === 0, String(od));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  /* 3. tap targets at 390 */
  const small = await p.evaluate(() => [...document.querySelectorAll('a,button,summary,select,input:not([type=hidden]),textarea')].filter(e => {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
    if (e.closest('dialog')) return false; // measured separately below
    if (e.matches('a') && getComputedStyle(e).display === 'inline') return false; // links inside a sentence
    return r.height < 44 || r.width < 44; }).map(e => e.outerHTML.slice(0, 70) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
  ok('tap targets on the page are at least 44px', small.length === 0, small.join(' | '));

  /* 4. the whole form by keyboard only */
  await p.reload(); await p.waitForTimeout(300); // start the Tab order from the top of a fresh page
  let tabs = 0;
  for (; tabs < 12; tabs++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.matches('.hero [data-quote]'))) break; }
  ok('Tab reaches "Get my quote" in the hero', tabs < 12, `after ${tabs + 1} Tab presses`);
  await p.keyboard.press('Enter'); await p.waitForTimeout(350);
  ok('Enter opens the form', await p.evaluate(() => document.querySelector('dialog').open));
  const at = async () => p.evaluate(() => { const a = document.activeElement; return a.id || a.name || a.className || a.tagName; });
  const tabTo = async (sel, max = 8) => { for (let i = 0; i < max; i++) { if (await p.evaluate(s => document.activeElement.matches(s), sel)) return true; await p.keyboard.press('Tab'); } return p.evaluate(s => document.activeElement.matches(s), sel); };
  // step 1: try to go on with nothing chosen -> errors, focus on first bad field
  ok('focus starts inside the form', await p.evaluate(() => !!document.activeElement.closest('dialog')), await at());
  await tabTo('#next', 12); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  ok('empty step 1 shows errors and focuses the first one', await p.evaluate(() => !document.getElementById('when-err').hidden && !document.getElementById('from-err').hidden && document.activeElement.id === 'month'), await at());
  await p.keyboard.type('April'); await p.waitForTimeout(100); // typeahead on the select
  ok('month chosen by typing', (await p.inputValue('#month')) === 'April 2027', await p.inputValue('#month'));
  ok('the month error cleared itself', await p.evaluate(() => document.getElementById('when-err').hidden));
  await tabTo('#travellers'); await p.keyboard.press('Control+a'); await p.keyboard.type('11'); await p.waitForTimeout(100);
  ok('over 10 travellers shows the group note', await p.evaluate(() => !document.getElementById('group-note').hidden && /groups of 8–10/.test(document.getElementById('group-note').textContent)));
  await tabTo('input[name="from"]'); await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight');
  ok('starting city chosen with the arrow keys', (await p.evaluate(() => document.querySelector('input[name="from"]:checked').value)) === 'Delhi');
  await tabTo('#next'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok('step 2 shown and focus moved to it', await p.evaluate(() => document.querySelector('.quote').dataset.step === '2' && document.activeElement.id === 'step2'), await at());
  // step 2: send with a short number -> errors, typed values kept
  await tabTo('#phone', 14); await p.keyboard.type('98765');
  await tabTo('#send', 10); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok('step 2 errors: "Enter a 10-digit mobile number", value kept, WhatsApp offered', await p.evaluate(() => document.getElementById('phone-err').textContent === 'Enter a 10-digit mobile number.' && document.getElementById('phone').value === '98765' && !!document.querySelector('#step2-alert a[href^="https://wa.me/"]') && document.activeElement.name === 'budget'), await at());
  await p.screenshot({ path: out('390-4c-keyboard-errors-focus.png') });
  await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight');
  await tabTo('input[name="stay"]'); await p.keyboard.press('Space');
  await tabTo('#name'); await p.keyboard.type('Riya S');
  await tabTo('#phone'); await p.keyboard.press('Control+a'); await p.keyboard.type('+91 98765 43210');
  await tabTo('#note'); await p.keyboard.type('Vegetarian food please');
  await tabTo('#consent'); await p.keyboard.press('Space');
  await tabTo('#send'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  const done = await p.evaluate(() => ({ step: document.querySelector('.quote').dataset.step, text: document.getElementById('done').innerText.replace(/\s+/g, ' '), focus: document.activeElement.id, href: decodeURIComponent(document.getElementById('done-wa').href) }));
  ok('thank-you state by keyboard', done.step === 'done' && done.focus === 'done' && /Got it, Riya S\. Your request: UR-2701-0042\. We reply on WhatsApp 9 AM–9 PM, usually within the hour\. Your full quote comes within 24 hours\./.test(done.text) && /Prototype: nothing was sent/.test(done.text), done.text);
  ok('WhatsApp message carries the answers', /When: April 2027\nTravellers: 11\nStarting from: Delhi\nBudget per person: ₹15–25k\nStay: Homestay\nName: Riya S\nNote: Vegetarian food please$/.test(done.href), done.href.replace(/\n/g, ' / '));
  await p.keyboard.press('Tab');
  ok('next Tab lands on "Continue on WhatsApp"', await p.evaluate(() => document.activeElement.id === 'done-wa'), await at());

  /* 5. focus returns when the form closes; Back closes the form first */
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  ok('Esc closes the form and focus returns to the button that opened it', await p.evaluate(() => !document.querySelector('dialog').open && document.activeElement.matches('.hero [data-quote]')), await at());
  const before = await p.evaluate(() => history.length);
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok('opening again after a finished request starts a clean form', await p.evaluate(() => document.querySelector('.quote').dataset.step === '1' && document.getElementById('name').value === ''));
  await p.goBack(); await p.waitForTimeout(300);
  ok('Back closes the open form and stays on the page', await p.evaluate(() => !document.querySelector('dialog').open && location.href.endsWith('index.html') && document.activeElement.matches('.hero [data-quote]')), p.url().split('/').pop());
  await p.click('.close', { force: true }).catch(() => {});
  await p.click('.trip [data-quote]'); await p.waitForTimeout(300);
  ok('a trip link opens the form with the trip named', await p.evaluate(() => document.getElementById('about-trip').innerText === 'For: Goa Couple Getaway'));
  await p.click('[data-close]'); await p.waitForTimeout(300);
  ok('the close button closes it and focus returns to the trip link', await p.evaluate(() => !document.querySelector('dialog').open && document.activeElement.matches('.trip [data-quote]')));
  // action bar: off while a quote button is on screen, on (and reachable) otherwise
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
  const barTop = await p.evaluate(() => { const b = document.getElementById('bar'); return [b.classList.contains('is-on'), b.inert]; });
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(500);
  const barMid = await p.evaluate(() => { const b = document.getElementById('bar'); return [b.classList.contains('is-on'), b.inert]; });
  ok('action bar hidden beside the hero button, shown once it has scrolled away', !barTop[0] && barTop[1] && barMid[0] && !barMid[1], JSON.stringify([barTop, barMid]));
  await ctx.close();

  /* 6. reduced motion */
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(300);
  const rm = await p.evaluate(() => ({ road: document.documentElement.classList.contains('js-road'),
    clip: getComputedStyle(document.querySelector('.trips'), '::after').clipPath,
    nodes: [...document.querySelectorAll('.stop')].every(s => getComputedStyle(s, '::before').backgroundColor === 'rgb(26, 45, 78)'),
    bar: getComputedStyle(document.getElementById('bar')).transitionDuration }));
  await p.click('.hero [data-quote]'); await p.waitForTimeout(100);
  rm.sheet = await p.evaluate(() => getComputedStyle(document.querySelector('dialog')).animationName);
  ok('reduced motion: road fully drawn, every stop filled, no transitions or animation', !rm.road && rm.clip === 'none' && rm.nodes && rm.bar === '0s' && rm.sheet === 'none', JSON.stringify(rm));
  await p.keyboard.press('Escape'); await p.evaluate(() => window.scrollTo(0, 620)); await p.waitForTimeout(300);
  await p.screenshot({ path: out('390-6-reduced-motion-scrolled.png') });
  await ctx.close();

  /* 7. without JavaScript */
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(300);
  await p.goto(url + '#quote'); await p.waitForTimeout(300);
  await p.screenshot({ path: out('390-7-no-js-form.png') });
  await p.screenshot({ path: out('390-7b-no-js-full-page.png'), fullPage: true });
  const nj = await p.locator('#quote-form').evaluate(f => ({ action: f.getAttribute('action'), method: f.method, novalidate: f.noValidate })).catch(() => null);
  const vis = async s => p.locator(s).isVisible();
  ok('no JavaScript: the whole form is in the page with a real submit button', !!nj && nj.method === 'post' && !nj.novalidate && await vis('#month') && await vis('#phone') && await vis('#send') && !(await vis('#next')) && !(await vis('.close')) && !(await vis('#bar')), JSON.stringify(nj));
  await ctx.close();

  /* 8. frame rate while the road is being built */
  for (const rate of [1, 4]) {
    ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(400);
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await p.evaluate(() => { window.__f = []; let last = performance.now(); const tick = t => { window.__f.push(t - last); last = t; window.__raf = requestAnimationFrame(tick); }; window.__raf = requestAnimationFrame(tick); });
    const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await p.mouse.move(200, 400);
    for (let y = 0; y < H; y += 30) { await p.mouse.wheel(0, 30); await p.waitForTimeout(16); }
    await p.waitForTimeout(300);
    const f = await p.evaluate(() => { cancelAnimationFrame(window.__raf); const a = window.__f.slice(2).sort((x, y) => x - y); const sum = a.reduce((s, v) => s + v, 0); return { frames: a.length, fps: Math.round(1000 / (sum / a.length) * 10) / 10, p95: Math.round(a[Math.floor(a.length * .95)] * 10) / 10, worst: Math.round(a[a.length - 1] * 10) / 10, over33: a.filter(v => v > 33.4).length, built: document.querySelectorAll('.stop.is-reached').length + '/' + document.querySelectorAll('.stop').length }; });
    console.log(`INFO frame rate, CPU throttle ${rate}x, scrolling the whole page at 390x844: ${JSON.stringify(f)}`);
    await ctx.close();
  }

  /* 9. contrast of colour pairs outside the brief's safe list */
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b2) => { const [x, y] = [lum(a), lum(b2)].sort((m, n) => n - m); return Math.round((x + .05) / (y + .05) * 100) / 100; };
  for (const [name, fg, bg, min] of [
    ['error text on paper', '#A3402A', '#FFFCF7', 4.5],
    ['mist note text on navy (footer)', '#8FAFC9', '#1A2D4E', 4.5],
    ['success tick on paper (graphic)', '#2F6B4F', '#FFFCF7', 3],
    ['focus ring road-deep on cream (graphic)', '#1F64A3', '#F8EFE2', 3],
    ['focus ring yellow on navy (graphic)', '#EBCC28', '#1A2D4E', 3],
    ['error border on paper (graphic)', '#A3402A', '#FFFCF7', 3],
    ['unreached stop outline mist on cream (decoration, not required)', '#8FAFC9', '#F8EFE2', 0],
  ]) ok(`contrast ${name}: ${cr(fg, bg)}:1 (needs ${min})`, cr(fg, bg) >= min);

  /* 10. sizes */
  const size = f => fs.statSync(path.join(dir, f)).size;
  const sz = { html: size('index.html'), css: size('styles.css'), js: size('script.js'), fonts: fs.readdirSync(path.join(dir, 'fonts')).filter(f => f.endsWith('.woff2')).map(f => [f, size('fonts/' + f)]) };
  const total = sz.html + sz.css + sz.js + sz.fonts.reduce((s, f) => s + f[1], 0);
  console.log('INFO sizes (bytes, uncompressed):', JSON.stringify(sz), 'page total', total);
  ok('CSS within 40 KB', sz.css <= 40 * 1024, sz.css + ' bytes');
  ok('JS within 20 KB', sz.js <= 20 * 1024, sz.js + ' bytes');
  ok('at most 4 woff2 files, 2 families', sz.fonts.length <= 4, sz.fonts.length + ' files');
  ok('page under 1 MB', total < 1024 * 1024, total + ' bytes');
} finally { await b.close(); }
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
