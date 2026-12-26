// The intro while it plays: what is inert, where Tab goes, what a screen reader is given; then viewport-only stillness re-checks.
import { launch, ctxPage, BASE, OUT } from './lib.mjs';
import path from 'node:path';
const browser = await launch();
const log = (...a) => console.log(...a);
try {
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width);
    const cdp = await ctx.newCDPSession(page);
    const t0 = Date.now();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-intro') === 'play', null, { timeout: 5000, polling: 50 });
    const tPlay = Date.now() - t0;
    const st = await page.evaluate(() => ({ kids: [...document.body.children].map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + (e.hasAttribute('inert') ? '[inert]' : '') + (e.hidden ? '[hidden]' : '')), active: document.activeElement.tagName, scroll: getComputedStyle(document.documentElement).overflow }));
    log(`-- ${width}: playing after ${tPlay} ms. body children: ${st.kids.join(' ')} | focus on ${st.active} | html overflow ${st.scroll}`);
    await page.keyboard.press('Tab');
    const f1 = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return e.tagName + '.' + e.className + ' "' + (e.getAttribute('aria-label') || e.textContent) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' outline ' + cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor + ' bg ' + cs.backgroundColor + ' color ' + cs.color + ' font ' + cs.fontSize; });
    await page.keyboard.press('Tab'); const f2 = await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className);
    await page.keyboard.press('Shift+Tab'); const f3 = await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className);
    log(`   Tab -> ${f1}\n   Tab again -> ${f2}; Shift+Tab -> ${f3}`);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const exposed = nodes.filter((n) => !n.ignored && !['RootWebArea', 'generic', 'none', 'InlineTextBox'].includes(n.role?.value)).map((n) => n.role.value + ':"' + (n.name?.value || '').slice(0, 30) + '"');
    log(`   accessibility tree while playing (${exposed.length} nodes): ${exposed.slice(0, 14).join(', ')}`);
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'), null, { timeout: 9000, polling: 50 });
    log(`   ended by itself ${Date.now() - t0} ms after navigation (${Date.now() - t0 - tPlay} ms after it began to play); focus now ${await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className)}; inert left: ${await page.evaluate(() => [...document.querySelectorAll('[inert]')].map((e) => e.className).join(',') || 'none')}`);
    await ctx.close();
    // pointer: a click anywhere ends it; reduced motion and ?loader=off never show it
    const c2 = await ctxPage(browser, width, { reducedMotion: 'reduce' });
    await c2.page.goto(BASE + '/', { waitUntil: 'load' });
    log(`   reduced motion: data-intro=${await c2.page.evaluate(() => document.documentElement.getAttribute('data-intro'))}, overlay display=${await c2.page.evaluate(() => getComputedStyle(document.getElementById('ur-intro')).display)}, intro.js fetched=${await c2.page.evaluate(() => !!document.querySelector('script[src*="intro.js"]'))}`);
    await c2.ctx.close();
  }
  log('\n-- viewport-only stillness (no full-page capture): two frames 1.2 s apart, 6 s after load');
  for (const [width, p, motion] of [[1440, '/trips/', 'reduce'], [1440, '/trips/', 'no-preference'], [390, '/trips/goa-couple-getaway/', 'reduce'], [390, '/trips/goa-couple-getaway/', 'no-preference'], [1440, '/how-it-works/', 'reduce'], [1440, '/?loader=off', 'no-preference'], [390, '/about/', 'no-preference']]) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: motion });
    await page.goto(BASE + p, { waitUntil: 'load' }); await page.waitForTimeout(6000);
    const a = await page.screenshot(); await page.waitForTimeout(1200); const b = await page.screenshot();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.45)); await page.waitForTimeout(6000);
    const c = await page.screenshot(); await page.waitForTimeout(1200); const d = await page.screenshot();
    log(`${width} ${p} ${motion}: top still=${a.equals(b)}, mid-page still=${c.equals(d)}`);
    await ctx.close();
  }
} finally { await browser.close(); }
