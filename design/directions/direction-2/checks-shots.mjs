// Screenshots and checks for this prototype.
// Run: node checks-shots.mjs      It opens the page by file:// and starts no server. One browser, closed at the end.
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import fs from 'fs';
import path from 'path';
const require = createRequire('/home/recruitkr-server/unraveled road/site/'); // only for playwright-core
const { chromium } = require('playwright-core');
const dir = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(dir, 'index.html')).href;
const out = n => path.join(dir, 'screens', n);
const log = (...a) => console.log(...a);
const assert = (ok, msg) => { log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) process.exitCode = 1; };
const active = p => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.getAttribute('name') || a.className || a.tagName) + (a.value && a.type === 'radio' ? '=' + a.value : '') : ''; });

/* ---- byte sizes ---- */
const size = f => fs.statSync(path.join(dir, f)).size;
const fonts = fs.readdirSync(path.join(dir, 'fonts')).filter(f => f.endsWith('.woff2'));
const fontBytes = fonts.reduce((n, f) => n + size('fonts/' + f), 0);
log(`SIZE index.html ${size('index.html')} B, styles.css ${size('styles.css')} B, app.js ${size('app.js')} B, fonts ${fontBytes} B in ${fonts.length} files`);
assert(size('styles.css') <= 40000, 'CSS within 40 KB');
assert(size('app.js') <= 20000, 'JS within 20 KB');
assert(fonts.length <= 4, 'at most four woff2 files');
assert(size('index.html') + size('styles.css') + size('app.js') + fontBytes < 1e6, 'page under 1 MB');

/* ---- contrast of every text pair used that is not on the brief's safe list ---- */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
for (const [name, fg, bg, min] of [
  ['error on paper (field errors)', '#A3402A', '#FFFCF7', 4.5],
  ['road blue on cream, 44 px+ ("story.")', '#2C86D2', '#F8EFE2', 3],
  ['cream on navy (footer, end band)', '#F8EFE2', '#1A2D4E', 4.5],
  ['navy on sand (prototype strip, over-10 note)', '#1A2D4E', '#F3E6D3', 4.5],
  ['muted on cream (hours, trip details)', '#5B6B82', '#F8EFE2', 4.5],
  ['muted on paper (form hints)', '#5B6B82', '#FFFCF7', 4.5],
  ['road-deep on cream (links)', '#1F64A3', '#F8EFE2', 4.5],
  ['navy on sun (Meghalaya badge)', '#1A2D4E', '#E89D24', 4.5],
]) { const r = cr(fg, bg); assert(r >= min, `contrast ${name}: ${r.toFixed(2)}:1 (needs ${min})`); }

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  /* ---- pictures, and the form by mouse ---- */
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.goto(url); await p.waitForTimeout(2300);
    await p.screenshot({ path: out(`${w}-1-first-screen.png`) });
    // Full page by growing the window, not by fullPage: Chrome's full-page capture restarts the road's draw animation and catches it at frame 0.
    const tall = await p.evaluate(() => document.documentElement.scrollHeight);
    await p.setViewportSize({ width: w, height: tall }); await p.waitForTimeout(300);
    await p.screenshot({ path: out(`${w}-2-full-page.png`) });
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200);
    const sx = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(sx === 0, `${w}px sideways scroll = ${sx}`);
    if (w === 390) {
      await p.evaluate(() => scrollTo({ top: 760, behavior: 'instant' })); await p.waitForTimeout(400);
      await p.screenshot({ path: out('390-2b-trips.png') });
      assert(await p.evaluate(() => !document.querySelector('#bar').classList.contains('off')), '390px action bar shows once the hero buttons are off screen');
      await p.click('#wf-btn'); await p.click('.pick[data-who="group"]'); await p.waitForTimeout(100);
      await p.screenshot({ path: out('390-2c-trips-filtered.png') });
      assert(await p.isVisible('#wf-note') && (await p.locator('.trip:visible').count()) === 2, '390px Women-first opens a note and does not filter; Small groups leaves Jaisalmer + Meghalaya');
      await p.click('.pick[data-who="group"]'); await p.click('#wf-btn');
      await p.evaluate(() => scrollTo({ top: 1750, behavior: 'instant' })); await p.waitForTimeout(300);
      await p.screenshot({ path: out('390-2d-how-why.png') });
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
    }

    await p.click('#hero-actions [data-quote]'); await p.waitForTimeout(300);
    await p.screenshot({ path: out(`${w}-3-form-step1.png`) });
    await p.check('input[name="when"][value="dates"]', { force: true });
    assert(await p.evaluate(() => { const d = document.querySelector('.q-dialog'); return d.scrollWidth <= d.clientWidth; }), `${w}px exact-dates fields fit the form`);
    await p.screenshot({ path: out(`${w}-3a-form-step1-exact-dates.png`) });
    await p.check('input[name="when"][value="month"]', { force: true });
    await p.click('#q-next'); await p.waitForTimeout(150);          // empty step 1 -> errors
    await p.screenshot({ path: out(`${w}-3b-form-step1-errors.png`) });
    await p.selectOption('#f-month', 'March 2027');
    for (let i = 0; i < 10; i++) await p.click('#pax-more');         // 2 -> 12
    assert(await p.isVisible('#pax-big'), `${w}px over-10 note shows at 12 travellers`);
    await p.check('input[name="start"][value="Delhi"]', { force: true });
    assert(!(await p.isVisible('#q-alert')), `${w}px error summary goes once everything is fixed`);
    await p.screenshot({ path: out(`${w}-3c-form-step1-over10.png`) });
    await p.click('#q-next');
    await p.fill('#f-name', 'Meera'); await p.fill('#f-phone', '98765');
    await p.click('#q-2 button[type=submit]'); await p.waitForTimeout(150);   // step 2 errors
    await p.mouse.move(5, 5);
    await p.screenshot({ path: out(`${w}-4-form-step2-errors.png`) });
    await p.evaluate(() => document.querySelector('.q-dialog').scrollTo(0, 99999));
    await p.screenshot({ path: out(`${w}-4b-form-step2-errors-lower.png`) });
    assert(await p.inputValue('#f-name') === 'Meera' && await p.inputValue('#f-phone') === '98765', `${w}px errors keep what was typed`);
    assert((await p.textContent('#e-phone')) === 'Enter a 10-digit mobile number', `${w}px phone error says what to do`);
    assert(await p.isVisible('#q-alert a[href*="wa.me"]'), `${w}px errors offer WhatsApp`);
    await p.check('input[name="budget"][value="25–40k"]', { force: true });
    await p.check('input[name="stay"][value="Homestay"]', { force: true });
    await p.fill('#f-phone', '98765 43210'); await p.check('#f-consent');
    await p.click('#q-2 button[type=submit]'); await p.waitForTimeout(150);
    await p.mouse.move(5, 5);
    await p.screenshot({ path: out(`${w}-5-thank-you.png`) });
    const done = await p.textContent('#q-done');
    assert(/Got it, Meera\./.test(done) && /UR-2701-0042/.test(done) && /nothing was sent/.test(done), `${w}px thank-you text and prototype note`);
    const href = decodeURIComponent(await p.getAttribute('#done-wa', 'href'));
    assert(/wa\.me\/919509155179/.test(href) && /Travellers: 12/.test(href) && /March 2027/.test(href) && /Delhi/.test(href), `${w}px WhatsApp link carries the details`);
    await p.goBack(); await p.waitForTimeout(200);
    assert(!(await p.evaluate(() => document.querySelector('.q-dialog').open)) && p.url() === url, `${w}px Back closes the form and stays on the page`);
    assert(errs.length === 0, `${w}px no console errors ${errs.join(' | ')}`);
    await ctx.close();
  }

  /* ---- 360 px: the narrowest phone in the brief ---- */
  {
    const p = await b.newPage({ viewport: { width: 360, height: 740 } });
    await p.goto(url); await p.waitForTimeout(400);
    const sx = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(sx === 0, `360px sideways scroll = ${sx}`);
    await p.screenshot({ path: out('360-1-first-screen.png'), animations: 'disabled' });
    const small = await p.evaluate(() => [...document.querySelectorAll('a, button, summary, .chip, select, input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44) && getComputedStyle(e).position !== 'absolute'; }).map(e => (e.textContent || e.id).trim().slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
    assert(small.length === 0, `360px touch targets under 44 px: ${small.join('; ') || 'none'}`);
    await p.close();
  }

  /* ---- the whole form by keyboard only, then focus returning ---- */
  {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(url); await p.waitForTimeout(300);
    const k = async (...keys) => { for (const key of keys) await p.keyboard.press(key); };
    let n = 0; while (n++ < 12 && !(await p.evaluate(() => document.activeElement.matches('#hero-actions [data-quote]')))) await k('Tab');
    assert(n <= 12, `keyboard: reached "Get my quote" in ${n} Tabs`);
    await k('Enter');
    assert(await active(p) === 'q-title', 'keyboard: opening moves focus to the form title');
    await k('Tab'); assert(await active(p) === 'q-close', 'keyboard: close button is next');
    await k('Tab', 'Tab');                      // "A month" radio, then the month select
    assert(await active(p) === 'f-month', 'keyboard: month select reached');
    await p.keyboard.type('Apr');
    await k('Tab', 'Tab');                      // minus, then the number
    await k('ArrowUp', 'ArrowUp');              // 2 -> 4
    await k('Tab', 'Tab');                      // plus, then "Starting from"
    await k('Space', 'ArrowRight');             // Jaipur, then Delhi
    await k('Tab');
    assert(await active(p) === 'q-next', 'keyboard: Next reached');
    await k('Enter');
    assert((await active(p)).startsWith('budget'), 'keyboard: step 2 opens on the first budget choice');
    await k('Space', 'ArrowRight', 'Tab');      // 15–25k, then Stay
    await k('Space', 'Tab');                    // Homestay, then name
    await p.keyboard.type('Kabir'); await k('Tab');
    await p.keyboard.type('9876543210'); await k('Tab', 'Tab');   // note, then consent
    await k('Space', 'Tab', 'Tab');             // tick, Back, Send
    await p.screenshot({ path: out('1440-6-keyboard-focus-on-send.png') });
    await k('Enter'); await p.waitForTimeout(100);
    assert(await active(p) === 'done-h', 'keyboard: thank-you takes focus');
    const href = decodeURIComponent(await p.getAttribute('#done-wa', 'href'));
    assert(/April 2027/.test(href) && /Travellers: 4/.test(href) && /Delhi/.test(href) && /15–25k/.test(href) && /Homestay/.test(href) && /Kabir/.test(href), 'keyboard: every answer made it into the WhatsApp message');
    await k('Escape'); await p.waitForTimeout(200);
    assert(await p.evaluate(() => !document.querySelector('.q-dialog').open && document.activeElement.matches('#hero-actions [data-quote]')), 'keyboard: Esc closes the form and focus returns to the button that opened it');
    await p.close();
  }

  /* ---- reduced motion ---- */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(url); await p.waitForTimeout(60);
    const r = await p.evaluate(() => ({ anims: document.getAnimations().length, off: getComputedStyle(document.querySelector('.road-sm .road-bed')).strokeDashoffset, barT: getComputedStyle(document.querySelector('#bar')).transitionDuration, sb: getComputedStyle(document.documentElement).scrollBehavior }));
    await p.screenshot({ path: out('390-7-reduced-motion-at-60ms.png') });
    assert(r.anims === 0 && r.off === '0px' && r.barT === '0s' && r.sb === 'auto', `reduced motion: nothing animates and the road is fully drawn at once ${JSON.stringify(r)}`);
    await ctx.close();
  }

  /* ---- frame rate while the hero road draws (the only animation) ---- */
  for (const [w, h, rate] of [[390, 844, 1], [390, 844, 4], [1440, 900, 1]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await p.addInitScript(() => { window.__f = []; const t = n => { window.__f.push(n); requestAnimationFrame(t); }; requestAnimationFrame(t); });
    await p.goto(url); await p.waitForTimeout(2200);
    const f = await p.evaluate(() => { const a = window.__f.filter(t => t - window.__f[0] <= 1650); const d = a.slice(1).map((t, i) => t - a[i]); return { fps: (a.length - 1) / ((a[a.length - 1] - a[0]) / 1000), worst: Math.max(...d) }; });
    log(`FPS ${w}px, CPU ${rate}x slower: ${f.fps.toFixed(1)} frames/s over the 1.65 s draw, longest frame ${f.worst.toFixed(1)} ms`);
    await p.close();
  }

  /* ---- JavaScript off: the form is one plain form at the foot of the page ---- */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(url);
    await p.locator('#quote').scrollIntoViewIfNeeded();
    await p.screenshot({ path: out('390-8-no-javascript-full.png'), fullPage: true, animations: 'disabled' });
    const sx = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(sx === 0, `no JavaScript: sideways scroll = ${sx}`);
    const ok = await p.locator('#f-name').isVisible() && await p.locator('#f-month').isVisible() && await p.locator('#q-2 button[type=submit]').isVisible() && !(await p.locator('#q-next').isVisible());
    assert(ok, 'no JavaScript: both steps and the send button are visible, the Next button is not');
    await ctx.close();
  }
} finally { await b.close(); }
