// Touch: target sizes and spacing at 360, 390 and 412, and what the floating WhatsApp button covers.
import { launch, save, open, phone, SHOTS } from './lib.mjs';
import { STATES } from './states.mjs';
import path from 'node:path';

const browser = await launch();
const out = { targets: [], float: [], floatBottom: [], floatHeights: [] };

// Every control with the box a finger can hit (a visually hidden radio is hit through its label).
const TARGETS = () => {
  const dlg = document.querySelector('dialog[open]');
  const root = dlg ?? document.body;
  const list = [];
  for (const el of root.querySelectorAll('a[href], button, input, select, textarea, [role="button"], summary')) {
    if (!dlg && el.closest('dialog')) continue;
    if (el.closest('[inert]') || !el.checkVisibility()) continue;
    const own = el.getBoundingClientRect();
    const hit = own.width <= 2 && el.closest('label') ? el.closest('label') : el;
    const r = hit.getBoundingClientRect();
    if (r.width <= 2 && r.height <= 2) continue; // skip link until focused
    list.push({ name: (el.getAttribute('aria-label') || hit.innerText || el.id || el.value || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 44), tag: el.tagName.toLowerCase(), fixed: getComputedStyle(el).position === 'fixed', x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
  }
  return list;
};

for (const width of [360, 390, 412]) {
  const view = phone(width, width === 360 ? 740 : width === 390 ? 844 : 915);
  for (const name of ['show-all', 'solo-5000-empty', 'corporate', 'popup-1-who', 'popup-2-city', 'popup-3-budget', 'callback-empty', 'callback-invalid', 'callback-not-sent', 'intro']) {
    const page = await STATES.find((s) => s.name === name).setup(browser, view, 'valley');
    const t = await page.evaluate(TARGETS);
    const small = t.filter((c) => c.w < 43.5 || c.h < 43.5);
    const under24 = t.filter((c) => c.w < 24 || c.h < 24);
    // neighbours: overlapping or closer than 8 px (the fixed button is handled separately)
    const close = [];
    const flow = t.filter((c) => !c.fixed);
    for (let i = 0; i < flow.length; i++)
      for (let j = i + 1; j < flow.length; j++) {
        const a = flow[i], b = flow[j];
        const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
        const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > 0.5 && oy > 0.5) close.push({ kind: 'OVERLAP', a: a.name, b: b.name, by: `${Math.round(ox)}x${Math.round(oy)}` });
        else if (Math.max(dx, dy) < 8 && Math.max(dx, dy) > 0.5) close.push({ kind: 'gap', a: a.name, b: b.name, gap: Math.round(Math.max(dx, dy) * 10) / 10 });
      }
    out.targets.push({ width, state: name, count: t.length, small: small.map((c) => `${c.tag} "${c.name}" ${Math.round(c.w)}x${Math.round(c.h)}`), under24: under24.length, overlaps: close.filter((c) => c.kind === 'OVERLAP'), minGap: close.filter((c) => c.kind === 'gap').sort((a, b) => a.gap - b.gap).slice(0, 3), smallest: t.slice().sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h)).slice(0, 3).map((c) => `"${c.name}" ${Math.round(c.w)}x${Math.round(c.h)}`) });
    console.log(`${width} ${name.padEnd(18)} targets:${t.length} under44:${small.length} under24:${under24.length} overlaps:${close.filter((c) => c.kind === 'OVERLAP').length} smallest:${out.targets.at(-1).smallest.join(', ')}${small.length ? '\n    ' + out.targets.at(-1).small.join('; ') : ''}`);
    await page.context().close();
  }
}

// ---- the floating button: what is under it ----
const UNDER = () => {
  const fab = document.querySelector('a.fixed.bottom-4');
  const f = fab.getBoundingClientRect();
  const hits = [];
  const inter = (r) => {
    const w = Math.min(r.right, f.right) - Math.max(r.left, f.left), h = Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top);
    return w > 0.5 && h > 0.5 ? { w, h } : null;
  };
  for (const el of document.querySelectorAll('a[href], button, input, select, label')) {
    if (el === fab || el.closest('dialog') || !el.checkVisibility()) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 2) continue;
    const i = inter(r);
    if (i) hits.push({ kind: 'control', name: (el.getAttribute('aria-label') || el.innerText || el.id).trim().replace(/\s+/g, ' ').slice(0, 40), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], coveredPx: `${Math.round(i.w)}x${Math.round(i.h)}`, coveredPct: Math.round(((i.w * i.h) / (r.width * r.height)) * 100), widthLostPct: Math.round((i.w / r.width) * 100), centreCovered: r.left + r.width / 2 > f.left && r.left + r.width / 2 < f.right && r.top + r.height / 2 > f.top && r.top + r.height / 2 < f.bottom });
  }
  // text: any rendered word whose box is under the button
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) {
    const el = n.parentElement;
    if (!n.nodeValue.trim() || !el || el.closest('dialog, script, style, #ur-intro') || fab.contains(el) || !el.checkVisibility()) continue;
    if (el.getBoundingClientRect().width <= 2) continue;
    const words = [...n.nodeValue.matchAll(/\S+/g)];
    const hidden = [];
    for (const m of words) {
      const range = document.createRange();
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      for (const r of range.getClientRects()) if (inter(r)) { hidden.push(m[0]); break; }
    }
    if (hidden.length) hits.push({ kind: 'text', name: hidden.join(' '), from: n.nodeValue.trim().slice(0, 60) });
  }
  return { fab: [Math.round(f.left), Math.round(f.top), Math.round(f.width), Math.round(f.height)], scrollY: Math.round(scrollY), maxScroll: document.documentElement.scrollHeight - innerHeight, hits };
};

for (const [width, height] of [[360, 740], [390, 844], [412, 915]]) {
  for (const url of ['/?loader=off', '/?loader=off&for=solo&budget=5000', '/?loader=off&for=corporate']) {
    const page = await open(browser, { view: phone(width, height), url });
    const top = await page.evaluate(UNDER);
    out.float.push({ width, height, url, at: 'first screen (scrollY 0)', ...top });
    if (url === '/?loader=off') await page.screenshot({ path: path.join(SHOTS, `float-first-screen-${width}x${height}.png`) });
    // the very bottom: nothing can be scrolled out from under the button here
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const bottom = await page.evaluate(UNDER);
    out.floatBottom.push({ width, height, url, at: 'end of page', ...bottom });
    if (url === '/?loader=off') await page.screenshot({ path: path.join(SHOTS, `float-end-of-page-${width}x${height}.png`) });
    console.log(`${width}x${height} ${url}\n   first screen: ${top.hits.map((h) => `${h.kind} "${h.name}"${h.coveredPx ? ` covered ${h.coveredPx}px (${h.coveredPct}% of it, ${h.widthLostPct}% of its width${h.centreCovered ? ', CENTRE COVERED' : ''})` : ''}`).join(' | ') || 'nothing under the button'}\n   end of page:  ${bottom.hits.map((h) => `${h.kind} "${h.name}"${h.coveredPx ? ` covered ${h.coveredPx}px (${h.coveredPct}%)` : ''}`).join(' | ') || 'nothing under the button'}`);
    await page.context().close();
  }
}

// ---- the same first screen across the heights a phone browser really has (toolbars in and out) ----
for (const width of [360, 390, 412]) {
  const rows = [];
  for (let height = 560; height <= 920; height += 20) {
    const page = await open(browser, { view: phone(width, height), wait: 300 });
    const r = await page.evaluate(UNDER);
    rows.push({ height, controls: r.hits.filter((h) => h.kind === 'control').map((h) => `${h.name} ${h.coveredPx}${h.centreCovered ? ' CENTRE' : ''}`), text: r.hits.filter((h) => h.kind === 'text').map((h) => h.name) });
    await page.context().close();
  }
  out.floatHeights.push({ width, rows });
  console.log(`\n${width} wide, first screen, by viewport height:`);
  for (const r of rows) console.log(`   ${r.height}: ${r.controls.join(' | ') || '-'}${r.text.length ? '   text: ' + r.text.join(' / ') : ''}`);
}

save('touch.json', out);
await browser.close();
