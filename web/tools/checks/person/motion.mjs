// Motion on the "one person" pages: does it run, which style properties it writes, how long it lasts,
// and the frame rate with the CPU slowed 4 times.
// Run from web/: BASE=http://127.0.0.1:8023 node tools/checks/person/motion.mjs
import { launch, open, BASE, HERE } from '../lib.mjs';
import path from 'node:path';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const browser = await launch();
const only = process.argv.slice(2);
const PAGES_ALL = { how: '/how-it-works/', about: '/about/', cancel: '/cancellation-policy/', pay: '/payment-terms/', privacy: '/privacy/', custom: '/custom-trip/' };

// Record every inline style property written while the page runs, and count frames.
const spy = () => {
  window.__props = new Set(); window.__frames = []; window.__figs = [];
  // only this family's own elements: site.js (headline words, reveals, the sheet) is checked by behaviour.mjs
  const mine = (el) => el.closest && el.closest('[class*="ps-"]') && !el.matches('[data-reveal], [data-rise], [data-rise] *') && !el.closest('form'); // the shared form is site.js's
  const note = (el) => { if (mine(el)) for (let i = 0; i < el.style.length; i++) window.__props.add(el.style[i]); };
  new MutationObserver((list) => list.forEach((m) => note(m.target)))
    .observe(document, { attributes: true, attributeFilter: ['style'], subtree: true });
  let last = performance.now();
  // every frame: what each big figure reads (P2: a figure never shows any value but its own)
  const tick = (t) => { window.__frames.push(t - last); last = t; document.querySelectorAll('.ps-fig').forEach((n, i) => (window.__figs[i] ||= new Set()).add(n.textContent)); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

const PAGES = Object.fromEntries(Object.entries(PAGES_ALL).filter(([k]) => !only.length || only.includes(k)));
for (const [name, url] of Object.entries(PAGES)) {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(spy);
    await page.goto(BASE + url, { waitUntil: 'load' });
    const started = await page.evaluate(() => ({ motion: document.documentElement.classList.contains('motion'), waiting: document.querySelectorAll('.ps-wait').length }));
    await page.waitForTimeout(700);
    if (w === 390) await page.screenshot({ path: path.join(HERE, 'person/shots', `motion-${name}-0.7s.png`) });
    await page.waitForTimeout(2300);
    const load = await page.evaluate(() => { const f = window.__frames.splice(0); return f; });
    // scripted scroll down the page, 3 s, native scrolling
    const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const t0 = Date.now();
    while (Date.now() - t0 < 3000) { await page.mouse.wheel(0, Math.max(60, total / 40)); await page.waitForTimeout(60); }
    const scroll = await page.evaluate(() => window.__frames.splice(0));
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(5200);
    const end = await page.evaluate(async () => ({
      waiting: document.querySelectorAll('.ps-wait').length,
      props: [...window.__props].filter((p) => !/^(--now|--v)$/.test(p)).sort(), // the two values the server prints
      figs: window.__figs.map((s) => [...s]),
      printed: [...new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html').querySelectorAll('.ps-fig')].map((n) => n.textContent),
      inline: [...document.querySelectorAll('main [style]')].filter((n) => !n.matches('.ps-day__bar, .ps-meter i')).map((n) => n.className + ':' + n.getAttribute('style')).filter((s) => !/:$/.test(s)),
      running: (window.__frames.splice(0), 0),
    }));
    // after 5.2 s at the bottom nothing may still be animating: count style writes in one more second
    await page.evaluate(() => { window.__late = 0; new MutationObserver((l) => { window.__late += l.length; }).observe(document.querySelector('main'), { attributes: true, attributeFilter: ['style'], subtree: true }); });
    await page.waitForTimeout(1000);
    const late = await page.evaluate(() => window.__late);
    const fps = (f) => { const s = f.slice(2); const sum = s.reduce((a, b) => a + b, 0); return { fps: Math.round(1000 * s.length / sum), worst: Math.round(Math.max(...s)) , over50: s.filter((x) => x > 50).length }; };
    const a = fps(load), b = fps(scroll);
    ok(`${name} ${w}: motion started (html.motion, ${started.waiting} things waiting)`, started.motion);
    ok(`${name} ${w}: everything arrived (0 left waiting)`, end.waiting === 0, String(end.waiting));
    const layout = end.props.filter((p) => !/^(transform|opacity|stroke-dasharray|stroke-dashoffset|stroke-linecap)$/.test(p));
    ok(`${name} ${w}: only transform, opacity and stroke offsets written`, layout.length === 0, 'written: ' + end.props.join(', '));
    ok(`${name} ${w}: no inline styles left behind`, end.inline.length === 0, end.inline.join(' | '));
    ok(`${name} ${w}: nothing still animating 5 s after the last entrance`, late === 0, late + ' style writes');
    const moved = end.figs.map((seen, i) => (seen.length === 1 && seen[0] === end.printed[i] ? '' : `${end.printed[i]} showed ${seen.join(' ')}`)).filter(Boolean);
    ok(`${name} ${w}: no figure counted up: all ${end.printed.length} showed only the printed value in every frame`, end.figs.length === end.printed.length && end.printed.length > 0 && moved.length === 0, moved.join(' | ') || end.printed.join(' '));
    out.push(`INFO  ${name} ${w}: 4x CPU — on load ${a.fps} fps (worst frame ${a.worst} ms, ${a.over50} over 50 ms); while scrolling ${b.fps} fps (worst ${b.worst} ms, ${b.over50} over 50 ms)`);
    ok(`${name} ${w}: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
}
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
