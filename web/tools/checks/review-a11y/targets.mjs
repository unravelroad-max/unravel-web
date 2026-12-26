// Target sizes (2.5.8: 24 px minimum or the spacing exception; 44 px preferred) and things reachable while hidden.
import { launch, ctxPage, PAGES, BASE, settle } from './lib.mjs';
const browser = await launch();
const MEASURE = () => {
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.value || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const list = [];
  for (const el of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"])')) {
    if (el.closest('[hidden],[inert],dialog:not([open]),.ur-hp') || el.disabled) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    let box = el; if (el.matches('.ur-chip input')) box = el.parentElement; else if (el.matches('.ur-check input')) box = el.parentElement;
    let r = box.getBoundingClientRect();
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const p = el.parentElement;
    const inline = el.tagName === 'A' && cs.display === 'inline' && [...p.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim().length > 1);
    list.push({ tag: el.tagName.toLowerCase(), cls: (el.className.baseVal ?? el.className).toString().slice(0, 30), name: name(el), w: Math.round(r.width), h: Math.round(r.height), cx: r.left + r.width / 2, cy: r.top + r.height / 2 + scrollY, l: r.left, t: r.top + scrollY, rr: r.right, b: r.bottom + scrollY, inline, parent: p.tagName.toLowerCase() + '.' + p.className });
  }
  const small = list.filter((x) => x.w < 24 || x.h < 24);
  for (const s of small) {
    // spacing exception: a 24 px circle on the target's centre must not touch another target or another small target's circle
    s.clash = list.filter((o) => o !== s).some((o) => { const dx = Math.max(o.l - s.cx, 0, s.cx - o.rr), dy = Math.max(o.t - s.cy, 0, s.cy - o.b); return Math.hypot(dx, dy) < 12; });
  }
  return { n: list.length, small, under44: list.filter((x) => (x.w < 44 || x.h < 44) && !(x.w < 24 || x.h < 24)) };
};
const HIDDENFOCUS = () => [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter((el) => {
  if (el.disabled || el.closest('[inert]')) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false;
  for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden') return false; }
  if (el.closest('[aria-hidden=true]')) return true;                       // focusable inside aria-hidden
  const r = el.getBoundingClientRect(); return (r.right < 0 || r.left > innerWidth) && !el.matches('.ur-skip');   // parked off screen but tabbable
}).map((el) => el.tagName + '.' + (el.className.baseVal ?? el.className) + '[' + (el.name || '') + '] tabindex=' + el.getAttribute('tabindex'));
try {
  for (const width of (process.argv[2] ? [+process.argv[2]] : [390, 1440])) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: 'reduce' });
    const under = new Map();
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' }); await settle(page);
      const r = await page.evaluate(MEASURE);
      console.log(`${width} ${p.padEnd(28)} ${r.n} targets | under 24: ${r.small.map((s) => `${s.tag} "${s.name}" ${s.w}x${s.h} ${s.inline ? 'inline-in-sentence(exempt)' : s.clash ? 'SPACING CLASH' : 'spacing ok'} in ${s.parent.slice(0, 26)}`).join(' ; ') || 'none'}`);
      for (const u of r.under44) { const k = `${u.tag}.${u.cls} "${u.name}" ${u.w}x${u.h}`; if (!under.has(k)) under.set(k, p); }
      const hf = await page.evaluate(HIDDENFOCUS); if (hf.length) console.log('   focusable while hidden/aria-hidden/off-screen: ' + hf.join(' ; '));
      if (p === '/trips/') {
        await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(300);
        const s1 = await page.evaluate(MEASURE);
        await page.selectOption('#quote-form-month', { index: 1 }); await page.check('#quote-form [name=hub][value=delhi]', { force: true }); await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
        const s2 = await page.evaluate(MEASURE);
        for (const [lab, s] of [['sheet step 1', s1], ['sheet step 2', s2]]) {
          console.log(`   ${lab}: under 24: ${s.small.map((x) => `${x.tag} "${x.name}" ${x.w}x${x.h} ${x.inline ? 'inline(exempt)' : x.clash ? 'SPACING CLASH' : 'spacing ok'}`).join(' ; ') || 'none'} | 24–43: ${s.under44.map((x) => `${x.tag} "${x.name}" ${x.w}x${x.h}`).join(' ; ')}`);
        }
        const hf2 = await page.evaluate(HIDDENFOCUS); if (hf2.length) console.log('   focusable while hidden (sheet open): ' + hf2.join(' ; '));
        await page.keyboard.press('Escape');
      }
    }
    console.log(`-- ${width}: targets between 24 and 43 px on a side (pass AA, below the 44 px preference):`);
    for (const [k, p] of under) console.log('   ' + k + '  (first seen ' + p + ')');
    await ctx.close();
  }
} finally { await browser.close(); }
