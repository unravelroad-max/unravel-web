// The review fixes on the "one person" pages that are not motion (P3, P4, P5, P8 and the shared heading rule).
// P1 is steps.mjs, P2 is in motion.mjs, P7 is custom-form.mjs.
// Run from web/: BASE=http://127.0.0.1:8044 node tools/checks/person/review.mjs
import { launch, open, BASE } from '../lib.mjs';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const PAGES = { how: '/how-it-works/', about: '/about/', cancel: '/cancellation-policy/', pay: '/payment-terms/', privacy: '/privacy/', custom: '/custom-trip/' };
const still = { reducedMotion: 'reduce' }; // layout and colour only: nothing is mid-entrance
const browser = await launch();

/* P3: contrast of the big figures against the ground they sit on. */
{
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 844 }, ...still });
  const seen = {};
  for (const [name, url] of Object.entries(PAGES)) {
    await page.goto(BASE + url, { waitUntil: 'load' });
    const list = await page.evaluate(() => {
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      return [...document.querySelectorAll('.ps-fig')].map((n) => {
        let g = n, bg;
        do { bg = rgb(getComputedStyle(g).backgroundColor); g = g.parentElement; } while (g && bg[3] === 0);
        const a = lum(rgb(getComputedStyle(n).color)), b = lum(bg);
        return { bg: bg.slice(0, 3).join(','), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), weight: getComputedStyle(n).fontWeight };
      });
    });
    for (const f of list) (seen[f.bg] ||= []).push(f.ratio);
    ok(`P3 ${name}: every big figure is at least 4.5:1 (${list.length} figures)`, list.length > 0 && list.every((f) => f.ratio >= 4.5), [...new Set(list.map((f) => f.ratio.toFixed(2) + ':1 on rgb(' + f.bg + ')'))].join(', '));
  }
  out.push('INFO  P3 measured: ' + Object.entries(seen).map(([bg, r]) => `rgb(${bg}) ${Math.min(...r).toFixed(2)}:1`).join('; ') + ' (248,239,226 is cream, 243,230,211 is sand)');
  await ctx.close();
}

/* No sideways scroll at 320, 360 and 390; and at 390 with the WCAG 1.4.12 text spacing, and with text at 200%. */
const SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h }, ...still });
  for (const [name, url] of Object.entries(PAGES)) {
    await page.goto(BASE + url, { waitUntil: 'load' });
    const side = () => page.evaluate(() => ({ side: document.documentElement.scrollWidth - document.documentElement.clientWidth, figs: [...document.querySelectorAll('.ps-fig')].filter((n) => n.getBoundingClientRect().right > innerWidth + 0.5 || n.scrollWidth > n.clientWidth + 1).length }));
    let s = await side();
    ok(`${w} ${name}: no sideways scroll`, s.side === 0 && s.figs === 0, `${s.side}px, ${s.figs} figures past the edge`);
    if (w !== 390) continue;
    const tag = await page.addStyleTag({ content: SPACING });
    s = await side();
    ok(`P3 390 ${name}: no sideways scroll with the WCAG text spacing`, s.side === 0 && s.figs === 0, `${s.side}px, ${s.figs} figures past the edge`);
    await tag.evaluate((n) => n.remove());
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    s = await side();
    ok(`P3 390 ${name}: with text at 200% no big figure runs off the screen (they wrap)`, s.figs === 0, `${s.figs} figures past the edge; page sideways scroll ${s.side}px`);
  }
  await ctx.close();
}

/* P4, P5, P8 and the shared heading rule. */
{
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 844 }, ...still });
  await page.goto(BASE + '/about/', { waitUntil: 'load' });
  const a = await page.evaluate(() => {
    const top = (s) => document.querySelector(s).getBoundingClientRect().top, face = document.querySelector('.ps-face');
    return { h1: top('h1'), lede: top('.ps-hero .ur-lede'), face: top('.ps-face'), label: face.getAttribute('aria-label'), text: face.textContent.trim(), role: face.getAttribute('role') };
  });
  ok('P4 About at 390: the headline and intro come before the stand-in', a.h1 < a.lede && a.lede < a.face, `h1 ${Math.round(a.h1)}, intro ${Math.round(a.lede)}, stand-in ${Math.round(a.face)}`);
  ok('P4 About: stand-in wording', a.text === 'Photo of adi: not added yet' && a.label === 'Photo of adi, not added yet' && a.role === 'img', `"${a.text}" / "${a.label}"`);

  for (const name of ['pay', 'privacy', 'about']) {
    await page.goto(BASE + PAGES[name], { waitUntil: 'load' });
    const rows = await page.evaluate(() => [...document.querySelectorAll('.ps-facts li')].map((li) => {
      const cap = li.querySelector('p:last-child').cloneNode(true);
      cap.querySelectorAll('.ur-vh').forEach((n) => n.remove());
      return { fig: li.querySelector('.ps-fig').textContent, shown: cap.textContent.trim(), heard: li.querySelector('p:last-child').textContent.trim(), figHidden: li.querySelector('.ps-fig').getAttribute('aria-hidden') };
    }));
    const nums = (t) => t.match(/\d+/g) || [];
    ok(`P5 ${name}: no caption repeats its figure`, rows.length > 0 && rows.every((r) => !nums(r.fig).some((n) => nums(r.shown).includes(n))), rows.map((r) => `${r.fig} / ${r.shown}`).join(' | '));
    ok(`P5 ${name}: read aloud, each caption still carries its figure`, rows.every((r) => r.figHidden === 'true' && nums(r.fig).every((n) => nums(r.heard).includes(n))), rows.map((r) => r.heard).join(' | '));
    if (name === 'privacy') ok('P5 privacy: the giant 0 is gone', rows.every((r) => r.fig.trim() !== '0') && rows.length === 2, rows.map((r) => r.fig).join(', '));
  }

  for (const [name, url] of Object.entries(PAGES)) {
    await page.goto(BASE + url, { waitUntil: 'load' });
    const c = await page.evaluate(() => {
      const bands = document.querySelectorAll('.ur-closing'), main = document.querySelector('main');
      const face = (n) => { const s = getComputedStyle(n); return [s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.fontStretch, s.letterSpacing].join(' '); };
      // the closing band's heading is styled by base.css
      const set = (sel) => [...new Set([...document.querySelectorAll(sel)].filter((n) => !n.matches('.ur-closing h2, .ur-vh') && !n.closest('dialog, form, .ur-sheet, #quote')).map(face))];
      return { bands: bands.length, last: bands.length ? main.lastElementChild === bands[0] || !bands[0].nextElementSibling : null, old: document.querySelectorAll('.ps-close, .ps-label').length,
        btn: bands.length ? bands[0].querySelector('.ur-btn').textContent.trim() + ' -> ' + bands[0].querySelector('.ur-btn').getAttribute('href') : '', h2: set('main h2'), h3: set('main h3'), eyebrow: set('main .ur-eyebrow') };
    });
    if (name === 'custom') ok('P8 custom trip: no closing band (the page is the form)', c.bands === 0 && c.old === 0);
    else ok(`P8 ${name}: one shared closing band, last in the page, to /custom-trip/; no hand-built band`, c.bands === 1 && c.last && c.old === 0 && c.btn === 'Plan my custom trip -> /custom-trip/', c.btn);
    ok(`contract ${name}: h2, h3 and eyebrows each have one face (normal width)`, c.h2.length <= 1 && c.h3.length <= 1 && c.eyebrow.length <= 1 && [...c.h2, ...c.h3, ...c.eyebrow].every((f) => / 100%/.test(f)), `h2 ${c.h2.join(' / ') || 'none'}; h3 ${c.h3.join(' / ') || 'none'}; eyebrow ${c.eyebrow.join(' / ') || 'none'}`);
  }
  await ctx.close();
}

/* The sticky heading on How it works sits below the sticky header (1024 px and up). */
{
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, ...still });
  await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' });
  const s = await page.evaluate(() => {
    const h = document.querySelector('#wrong-h'), list = document.querySelector('.ps-split .ps-rules');
    scrollTo(0, list.getBoundingClientRect().top + scrollY + 300);
    return { head: document.querySelector('.ur-header').getBoundingClientRect().bottom, top: h.getBoundingClientRect().top, pos: getComputedStyle(document.querySelector('.ur-header')).position };
  });
  ok('1440 How it works: the sticky heading stays clear of the sticky header', s.pos === 'sticky' && s.top >= s.head + 16, `header ends at ${Math.round(s.head)}, heading starts at ${Math.round(s.top)}`);
  await ctx.close();
}

await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
