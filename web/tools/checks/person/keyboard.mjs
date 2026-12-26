// Keyboard through each of the six pages: every stop in <main> is reached in page order, is on screen
// and shows a focus ring. Also prints what a screen reader is given for the tables and the time bar.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/keyboard.mjs
import { launch, open, BASE, HERE } from '../lib.mjs';
import path from 'node:path';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const PAGES = { how: '/how-it-works/', about: '/about/', cancel: '/cancellation-policy/', pay: '/payment-terms/', privacy: '/privacy/', custom: '/custom-trip/' };
const browser = await launch();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const [name, url] of Object.entries(PAGES)) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    // every stop the page offers, in page order (the closed dialog and hidden parts are not stops)
    const want = await page.evaluate(() => [...document.querySelectorAll('main a[href], main button, main input, main select, main textarea')]
      .filter((e) => !e.disabled && e.type !== 'hidden' && e.tabIndex >= 0 && e.offsetWidth + e.offsetHeight > 0 && !e.closest('[hidden], [inert]') && !(e.type === 'radio' && e.name && document.querySelector(`main input[type=radio][name="${e.name}"]`) !== e && !e.checked && !document.querySelector(`main input[type=radio][name="${e.name}"]:checked`)) && !(e.type === 'radio' && document.querySelector(`main input[type=radio][name="${e.name}"]:checked`) && !e.checked))
      .map((e) => (e.name || e.textContent.trim() || e.getAttribute('aria-label') || e.id).slice(0, 28)));
    const got = [], bad = [];
    let first = true;
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press('Tab');
      const s = await page.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const ring = e.matches('.ur-chip input') ? e.nextElementSibling : e, cs = getComputedStyle(ring), b = ring.getBoundingClientRect();
        return { main: !!e.closest('main'), footer: !!e.closest('.ur-footer'), label: (e.name || e.textContent.trim() || e.getAttribute('aria-label') || e.id).slice(0, 28),
          ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, color: cs.outlineColor, bg: (() => { for (let p = ring; p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; } return ''; })(),
          seen: b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth };
      });
      if (!s) continue;
      if (s.footer) break;
      if (!s.main) continue;
      got.push(s.label);
      if (!s.ring) bad.push('no focus ring: ' + s.label);
      if (!s.seen) bad.push('off screen: ' + s.label);
      if (s.color === s.bg) bad.push('ring same colour as ground: ' + s.label);
      if (first && w === 390 && name === 'about') { first = false; await page.screenshot({ path: path.join(HERE, 'person/shots', '390-about-focus.png') }); }
    }
    ok(`${name} ${w}: Tab reaches all ${want.length} stops in page order`, JSON.stringify(got) === JSON.stringify(want), `got ${got.join(' > ')} | want ${want.join(' > ')}`);
    ok(`${name} ${w}: every stop shows a focus ring and is on screen`, bad.length === 0, bad.join(' | '));
    if (w === 390 && (name === 'cancel' || name === 'about')) {
      const sel = name === 'cancel' ? 'main table' : 'main section:nth-of-type(2)';
      out.push(`INFO  ${name}: what assistive technology is given:\n` + (await page.locator(sel).first().ariaSnapshot()).split('\n').map((l) => '        ' + l).join('\n'));
    }
    ok(`${name} ${w}: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
}
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
