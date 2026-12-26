// Motion: reduced motion (nothing animates, nothing hidden), nothing still moving after 5 s, letter-by-letter text in the
// accessibility tree, and the intro (states, inert page, focus, Skip, Escape, timing).
import { launch, ctxPage, PAGES, BASE, settle } from './lib.mjs';
const browser = await launch();
const log = (...a) => console.log(...a);
const HIDDEN = () => {
  const bad = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let t; (t = walker.nextNode());) {
    if (!t.nodeValue.trim()) continue; const el = t.parentElement;
    if (seen.has(el) || el.closest('script,style,[hidden],.ur-vh,.ur-hp,dialog:not([open]),svg defs,.ur-skip')) continue; seen.add(el);
    let op = 1, vis = getComputedStyle(el).visibility, none = false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); op *= +s.opacity; if (s.display === 'none') none = true; }
    if (none) continue;
    if (op < 0.99 || vis !== 'visible') bad.push((el.className.baseVal ?? el.className) + ':"' + t.nodeValue.trim().slice(0, 25) + '" op=' + op.toFixed(2) + ' vis=' + vis);
  }
  return bad;
};
try {
  log('######## 1. prefers-reduced-motion: reduce');
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: 'reduce' });
    for (const p of ['/', ...PAGES.slice(1)]) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await page.waitForTimeout(700);
      const top = await page.evaluate(() => ({ motion: document.documentElement.className, intro: document.documentElement.getAttribute('data-intro'), overlay: (() => { const o = document.getElementById('ur-intro'); return o ? getComputedStyle(o).display : 'absent'; })() }));
      const a = await page.screenshot({ fullPage: true }); await page.waitForTimeout(700); const b = await page.screenshot({ fullPage: true });
      const hidden = await page.evaluate(HIDDEN);
      const anims = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').length);
      // scroll through: anything appear late or move?
      await settle(page);
      const c = await page.screenshot({ fullPage: true });
      const hidden2 = await page.evaluate(HIDDEN);
      log(`${width} ${p.padEnd(28)} html.class="${top.motion}" data-intro=${top.intro} overlay=${top.overlay} | still 0.7s apart=${a.equals(b)} | same after scrolling all=${a.equals(c)} | running animations=${anims} | hidden text: ${hidden.concat(hidden2).filter((v, i, l) => l.indexOf(v) === i).join(' ; ') || 'none'}`);
    }
    // interactions under reduced motion: sheet open/close and menu are instant
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(50);
    log(`${width} sheet open after 50 ms: transform="${await page.evaluate(() => getComputedStyle(document.querySelector('#quote')).transform)}" running=${await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').length)}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(50);
    log(`${width} sheet closed 50 ms after Esc: ${!(await page.evaluate(() => document.querySelector('#quote').open))}`);
    await page.focus('[data-cp-hubpick][value=jaipur]'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60);
    log(`${width} hub switch after 60 ms: needle="${await page.evaluate(() => document.querySelector('[data-cp-needle]').style.transform)}" km="${await page.evaluate(() => document.querySelector('[data-cp-km="goa-couple-getaway"]').textContent)}"`);
    await ctx.close();
  }

  log('\n######## 2. motion on: is anything still moving 5 s after it started?');
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width);
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await settle(page);            // every reveal triggered, then 2.5 s
      await page.waitForTimeout(3500); // 6 s after the last trigger
      const hidden = await page.evaluate(HIDDEN);
      const a = await page.screenshot({ fullPage: true }); await page.waitForTimeout(1200); const b = await page.screenshot({ fullPage: true });
      const css = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').map((x) => (x.animationName || x.transitionProperty || 'waapi') + ' on ' + (x.effect?.target?.className?.baseVal ?? x.effect?.target?.className)).slice(0, 5));
      log(`${width} ${p.padEnd(28)} frame identical 6 s after last trigger=${a.equals(b)} | running=${JSON.stringify(css)} | still hidden: ${hidden.slice(0, 6).join(' ; ') || 'none'}`);
    }
    await ctx.close();
  }

  log('\n######## 3. letter-by-letter and word-by-word text in the accessibility tree while it animates');
  {
    const { ctx, page } = await ctxPage(browser, 1440);
    const cdp = await ctx.newCDPSession(page);
    for (const [p, sel] of [['/trips/goa-couple-getaway/', 'h1'], ['/trips/', 'h1'], ['/trips/', '#trip-goa-couple-getaway h2'], ['/how-it-works/', 'h1']]) {
      await page.goto(BASE + p, { waitUntil: 'commit' });
      let caught = null;
      for (let i = 0; i < 40 && !caught; i++) {
        await page.waitForTimeout(60);
        caught = await page.evaluate((s) => { const h = document.querySelector(s); if (!h) return null; const sp = h.querySelectorAll('.cp-char,.ur-word'); return sp.length ? { html: h.innerHTML.slice(0, 420), n: sp.length } : null; }, sel).catch(() => null);
      }
      if (!caught) { log(`${p} ${sel}: no split seen in 2.4 s`); continue; }
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      const full = await cdp.send('Accessibility.getFullAXTree');
      const byId = new Map(full.nodes.map((n) => [n.nodeId, n]));
      const h = full.nodes.find((n) => n.role?.value === 'heading' && n.backendDOMNodeId === nodes[0].backendDOMNodeId);
      const leaves = []; const walk = (n) => { if (!n) return; if (!n.ignored && (n.role?.value === 'StaticText')) leaves.push(n.name?.value); (n.childIds || []).forEach((id) => walk(byId.get(id))); };
      walk(h);
      log(`${p} ${sel}: ${caught.n} split spans; heading name="${nodes[0].name?.value}"; text nodes exposed: ${JSON.stringify(leaves)}\n   html: ${caught.html}`);
      await page.waitForTimeout(2500);
      log(`   after 2.5 s: ${await page.evaluate((s) => document.querySelector(s).innerHTML.slice(0, 160), sel)}`);
    }
    await ctx.close();
  }

  log('\n######## 4. the intro');
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width);
    const cdp = await ctx.newCDPSession(page);
    const t0 = Date.now();
    await page.goto(BASE + '/', { waitUntil: 'commit' });
    const seen = [];
    let last = '';
    const poll = async () => page.evaluate(() => ({ s: document.documentElement.getAttribute('data-intro'), inert: [...document.body.children].filter((e) => e.hasAttribute('inert')).map((e) => e.tagName.toLowerCase() + (e.className ? '.' + e.className.split(' ')[0] : '')), notInert: [...document.body.children].filter((e) => !e.hasAttribute('inert') && e.id !== 'ur-intro' && !/SCRIPT|svg/i.test(e.tagName) && !e.hidden).map((e) => e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : '')), active: document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : '' })).catch(() => null);
    let playAt = 0, shot = false;
    while (Date.now() - t0 < 9000) {
      const s = await poll(); if (!s) { await page.waitForTimeout(30); continue; }
      const key = s.s + '|' + s.inert.length + '|' + s.notInert.join(',');
      if (key !== last) { seen.push(`${Date.now() - t0}ms state=${s.s} inert=[${s.inert.join(',')}] notInert=[${s.notInert.join(',')}] active=${s.active}`); last = key; }
      if (s.s === 'play' && !playAt) playAt = Date.now();
      if (s.s === 'play' && !shot && Date.now() - playAt > 600) {
        shot = true;
        await page.keyboard.press('Tab');
        const f1 = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return e.tagName + '.' + e.className + ' "' + (e.getAttribute('aria-label') || e.textContent) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' outline ' + cs.outlineWidth + ' ' + cs.outlineColor; });
        await page.keyboard.press('Tab'); const f2 = await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className);
        await page.keyboard.press('Shift+Tab'); const f3 = await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className);
        seen.push(`   Tab -> ${f1}; Tab again -> ${f2}; Shift+Tab -> ${f3}`);
        const { nodes } = await cdp.send('Accessibility.getFullAXTree');
        const exposed = nodes.filter((n) => !n.ignored && !['RootWebArea', 'generic', 'none', 'InlineTextBox'].includes(n.role?.value)).map((n) => n.role.value + ':"' + (n.name?.value || '').slice(0, 30) + '"');
        seen.push(`   accessibility tree during play (${exposed.length} nodes): ${exposed.slice(0, 12).join(', ')}`);
        await page.screenshot({ path: new URL(`./out/intro-play-${width}.png`, import.meta.url).pathname.replace(/%20/g, ' ') });
      }
      if (s.s === null && playAt) break;
      await page.waitForTimeout(40);
    }
    log(`-- ${width}: natural play\n` + seen.join('\n'));
    log(`   after: focus=${await page.evaluate(() => document.activeElement.tagName)} overlay in DOM=${await page.evaluate(() => !!document.getElementById('ur-intro'))} any inert left=${await page.evaluate(() => document.querySelectorAll('[inert]').length)} (bar inert is expected) html overflow=${await page.evaluate(() => getComputedStyle(document.documentElement).overflow)}`);
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(400);
    log(`   second visit in the session: data-intro=${await page.evaluate(() => document.documentElement.getAttribute('data-intro'))}`);
    await ctx.close();
    // Escape and Skip
    for (const how of ['Escape', 'Skip (Enter)', 'Escape at once']) {
      const c2 = await ctxPage(browser, width);
      await c2.page.goto(BASE + '/', { waitUntil: how === 'Escape at once' ? 'commit' : 'load' });
      if (how !== 'Escape at once') await c2.page.waitForFunction(() => document.documentElement.getAttribute('data-intro') === 'play', null, { timeout: 5000 }).catch(() => {});
      const t = Date.now();
      if (how === 'Skip (Enter)') { await c2.page.keyboard.press('Tab'); await c2.page.keyboard.press('Enter'); } else await c2.page.keyboard.press('Escape');
      await c2.page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 6000 }).catch(() => {});
      log(`-- ${width}: ${how}: page back after ${Date.now() - t} ms; data-intro=${await c2.page.evaluate(() => document.documentElement.getAttribute('data-intro'))}; focus=${await c2.page.evaluate(() => document.activeElement.tagName)}; inert left=${await c2.page.evaluate(() => [...document.querySelectorAll('[inert]')].map((e) => e.className).join(','))}`);
      await c2.page.keyboard.press('Tab');
      log(`   first Tab after: ${await c2.page.evaluate(() => document.activeElement.textContent.trim().slice(0, 30))}`);
      await c2.ctx.close();
    }
  }
} finally { await browser.close(); }
