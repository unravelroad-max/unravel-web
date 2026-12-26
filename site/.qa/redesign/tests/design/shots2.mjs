// Follow-up measurements for the design review: tab order, spec values, narrow switch, font check.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const BASE = 'http://localhost:3240';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const phone = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const desk = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const out = {};
const open = async (opts, url = '/?loader=off') => {
  const ctx = await browser.newContext(opts); const page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForSelector('dialog[open]', { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  return page;
};
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });
const active = () => { const a = document.activeElement; if (!a || a === document.body) return null; const b = a.getBoundingClientRect(); const cs = getComputedStyle(a); const bar = document.querySelector('header').getBoundingClientRect().bottom; return { tag: a.tagName, text: (a.textContent || a.getAttribute('aria-label') || a.id || a.value || '').trim().replace(/\s+/g, ' ').slice(0, 34), top: Math.round(b.top), bottom: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, inHeader: !!a.closest('header'), bar: Math.round(bar), vh: innerHeight }; };

for (const [tag, opts] of [['390', phone(390, 844)], ['1440', desk(1440, 900)]]) {
  const page = await open(opts);
  await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); });
  const fwd = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(350);
    const info = await page.evaluate(active); if (!info) { if (i > 3) break; continue; }
    if (fwd.length && fwd[0].text === info.text && fwd.length > 5) break;
    fwd.push(info);
    if ([0, 1, 2, 3, 6, 7, 8, 9].includes(fwd.length - 1) && tag === '390') await shot(page, `tab-${tag}-${String(fwd.length - 1).padStart(2, '0')}`);
  }
  const back = [];
  for (let i = 0; i < fwd.length + 2; i++) {
    await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(350);
    const info = await page.evaluate(active); if (!info) continue; back.push(info);
  }
  out[`tab${tag}`] = { fwd, back };
  await page.context().close();

  // spec values
  const p = await open(opts);
  out[`spec${tag}`] = await p.evaluate(() => {
    const cs = (sel, props) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null; const s = getComputedStyle(el); const b = el.getBoundingClientRect(); const o = { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10, x: Math.round(b.left), y: Math.round(b.top + scrollY) }; for (const k of props) o[k] = s[k]; return o; };
    const T = ['fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'color', 'letterSpacing', 'textTransform'];
    const header = document.querySelector('header');
    const res = {
      header: cs(header, ['position', 'top', 'backgroundColor']),
      wordmark: cs(header.querySelector('a, span, p'), T),
      personalise: cs('[aria-label="Personalise your trips"]', T),
      topCallback: cs(header.querySelector('button[aria-haspopup="dialog"]:not([aria-label])'), [...T, 'borderTopWidth', 'borderTopColor']),
      switchTrack: cs('[role="radiogroup"]', ['backgroundColor', 'padding', 'borderRadius']),
      switchOpt: cs(document.querySelector('[role="radiogroup"] label'), T),
      h1a: cs(document.querySelector('#hero-title span'), T), h1b: cs(document.querySelector('#hero-title span + span, #hero-title span.block:last-child'), T),
      heroTag: cs('#hero-title .tag-zero', ['padding', 'borderRadius', 'backgroundColor', 'color']),
      lede: cs('#hero-title + p', [...T, 'maxWidth']),
      panel: cs('[aria-label="Your city and budget"]', ['padding', 'backgroundColor', 'borderRadius', 'boxShadow']),
      select: cs('#hero-city', ['minHeight', 'borderTopWidth', 'borderTopColor', 'fontSize', 'appearance']),
      figure: cs(document.querySelector('[aria-label="Your city and budget"] output, [aria-label="Your city and budget"] .text-figure'), T),
      slider: cs('#hero-budget', ['height']),
      heroPrimary: cs(document.querySelector('main section a[target="_blank"]'), [...T, 'backgroundColor', 'borderRadius', 'padding']),
      heroQuiet: cs(document.querySelector('main section button[aria-haspopup="dialog"]'), [...T, 'backgroundColor', 'borderTopWidth', 'borderTopColor']),
      earnH2: cs('#how-we-earn-heading', T), earnPanel: cs('#how-we-earn .panel', ['padding']),
      tripsH2: cs('#trips-heading', T), tripsCount: cs('#trips-count', T),
      card: cs('#trips article', ['borderRadius', 'boxShadow', 'backgroundColor']),
      cardTitle: cs('#trips article h3', T), cardPrice: cs('#trips article .text-price', T), cardDd: cs('#trips article dd', T), cardDt: cs('#trips article dt', T),
      cardBlurb: cs('#trips article h3 + p', T),
      meetH2: cs('#meet-ups-heading', T), trustH2: cs('#trust-heading', T), trustBody: cs('#trust h3 + p, #trust li p, #trust p', T),
      footer: cs('footer', ['paddingTop', 'paddingBottom', 'backgroundColor']), footerLink: cs('footer a', T),
      fab: cs('a.fixed', ['width', 'height', 'right', 'bottom', 'backgroundColor', 'boxShadow']),
      grid: cs(document.querySelector('#trips article').parentElement.parentElement, ['gridTemplateColumns', 'gap', 'display']),
    };
    // which font actually renders the rupee sign
    res.fonts = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 40)}`);
    res.rupeeOk = document.fonts.check('16px ' + getComputedStyle(document.body).fontFamily.split(',')[0], '₹');
    // section paddings: gap between the last content of a section and the first content of the next
    res.seams = [...document.querySelectorAll('main section')].map((s) => { const b = s.getBoundingClientRect(); const kids = [...s.querySelectorAll('h1,h2,h3,p,a,button,article,.panel,li')].filter((k) => k.getBoundingClientRect().height > 0); const top = Math.min(...kids.map((k) => k.getBoundingClientRect().top)); const bot = Math.max(...kids.map((k) => k.getBoundingClientRect().bottom)); return { id: s.id || 'hero', top: Math.round(b.top + scrollY), h: Math.round(b.height), padTop: Math.round(top - b.top), padBottom: Math.round(b.bottom - bot) }; });
    return res;
  });
  await p.context().close();
}

// the switch with Corporate selected on the narrowest phones; the lede and the count row
for (const w of [320, 360]) {
  const page = await open(phone(w, 640), '/?loader=off&for=corporate');
  await shot(page, `narrow-${w}-corporate-top`);
  out[`switch${w}`] = await page.evaluate(() => [...document.querySelectorAll('[role="radiogroup"] label')].map((l) => { const b = l.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(l); const t = r.getBoundingClientRect(); return { text: l.textContent.trim(), w: Math.round(b.width), textW: Math.round(t.width), slack: Math.round(b.width - t.width) }; }));
  await page.context().close();
}

// the stuck bar while scrolling at 390, and what is under it
{
  const page = await open(phone(390, 844));
  await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await page.waitForTimeout(300);
  out.stuck390 = await page.evaluate(() => { const h = document.querySelector('header').getBoundingClientRect(); return { top: h.top, bottom: h.bottom, visible: h.bottom }; });
  await page.context().close();
}

fs.writeFileSync(path.join(OUT, 'spec.json'), JSON.stringify(out, null, 1));
await browser.close();
console.log('done');
