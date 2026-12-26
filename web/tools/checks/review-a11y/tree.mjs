// Chrome's accessibility tree for every page: landmarks, headings, links, buttons, form controls, images, tables.
import { launch, ctxPage, PAGES, BASE, save, settle } from './lib.mjs';
const browser = await launch();
const KEEP = new Set(['banner', 'navigation', 'main', 'contentinfo', 'complementary', 'region', 'form', 'search', 'article', 'heading', 'link', 'button', 'checkbox', 'radio', 'combobox', 'textbox', 'spinbutton', 'img', 'image', 'table', 'columnheader', 'rowheader', 'dialog', 'group', 'radiogroup', 'status', 'alert', 'list', 'Date', 'DisclosureTriangle', 'graphics-document', 'graphics-symbol', 'figure', 'term', 'definition']);
try {
  const { ctx, page } = await ctxPage(browser, 1440, { reducedMotion: 'reduce' });
  const cdp = await ctx.newCDPSession(page);
  for (const p of PAGES) {
    await page.goto(BASE + p, { waitUntil: 'load' });
    await settle(page);
    const meta = await page.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, h1: document.querySelectorAll('h1').length, skip: (() => { const a = document.querySelector('.ur-skip'); const t = a && document.querySelector(a.getAttribute('href')); return a ? a.textContent + ' -> ' + (t ? t.tagName + '#' + t.id + ' tabindex=' + t.getAttribute('tabindex') : 'MISSING') : 'NONE'; })(),
      svgs: [...document.querySelectorAll('svg')].filter((s) => !s.closest('[aria-hidden=true]') && !s.closest('[hidden]') && !s.hasAttribute('hidden')).map((s) => (s.getAttribute('class') || 'svg') + ' role=' + s.getAttribute('role') + ' label=' + s.getAttribute('aria-label')),
      imgs: [...document.querySelectorAll('img')].map((i) => i.getAttribute('src').split('/').pop() + ' alt="' + i.getAttribute('alt') + '"'),
      ids: (() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => (c[e.id] = (c[e.id] || 0) + 1)); return Object.keys(c).filter((k) => c[k] > 1); })() }));
    console.log(`\n==== ${p}\n lang=${meta.lang} | title="${meta.title}" | h1 count=${meta.h1} | skip: ${meta.skip}\n exposed svgs: ${meta.svgs.join(' ; ') || 'none'}\n imgs: ${meta.imgs.join(' ; ')}\n duplicate ids: ${meta.ids.join(',') || 'none'}`);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const byId = new Map(nodes.map((n) => [n.nodeId, n]));
    const depth = (n) => { let d = 0; while (n.parentId && byId.get(n.parentId)) { n = byId.get(n.parentId); if (!n.ignored && KEEP.has(n.role?.value)) d++; } return d; };
    const order = []; const walk = (n) => { order.push(n); (n.childIds || []).forEach((id) => byId.get(id) && walk(byId.get(id))); };
    walk(nodes[0]);
    const lines = []; const links = [];
    for (const n of order) {
      if (n.ignored) continue; const role = n.role?.value; if (!KEEP.has(role)) continue;
      const props = Object.fromEntries((n.properties || []).map((x) => [x.name, x.value.value]));
      if (role === 'group' && !n.name?.value) continue;
      if (role === 'list' && !n.name?.value) continue;
      const extra = [props.level ? 'h' + props.level : '', props.checked !== undefined ? 'checked=' + props.checked : '', props.expanded !== undefined ? 'expanded=' + props.expanded : '', props.required ? 'required' : '', props.url && role === 'link' ? '-> ' + String(props.url).replace(BASE, '').slice(0, 60) : '', n.description?.value ? 'desc="' + n.description.value.slice(0, 60) + '"' : ''].filter(Boolean).join(' ');
      lines.push(' '.repeat(depth(n) * 2) + role + ' "' + (n.name?.value ?? '') + '" ' + extra);
      if (role === 'link') links.push([n.name?.value ?? '', String(props.url || '')]);
      if (role === 'button') links.push(['[button] ' + (n.name?.value ?? ''), '']);
    }
    console.log(lines.join('\n'));
    const by = {}; links.forEach(([name, url]) => ((by[name] = by[name] || new Set()).add(url.replace(/\?text=.*/, '?text=…'))));
    const amb = Object.entries(by).filter(([, s]) => s.size > 1).map(([n, s]) => `"${n}" -> ${[...s].map((u) => u.replace(BASE, '')).join(' | ')}`);
    console.log(' SAME NAME, DIFFERENT TARGET: ' + (amb.join(' ;; ') || 'none'));
    console.log(' EMPTY NAMES: ' + links.filter(([n]) => !n || n === '[button] ').length);
  }
  await ctx.close();
} finally { await browser.close(); }
