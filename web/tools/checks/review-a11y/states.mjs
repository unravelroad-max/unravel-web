// axe on the states the first pass did not open (menu, sheet steps, errors, sent, failed, intro), then forced colours.
import { launch, ctxPage, BASE, AXE, OUT } from './lib.mjs';
import path from 'node:path';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const browser = await launch();
async function run(page, label) {
  await page.evaluate(AXE);
  const r = await page.evaluate(async (tags) => {
    const r = await axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] });
    const slim = (l) => l.map((v) => `${v.id}[${v.impact}] x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(-70) + ' — ' + (n.any.concat(n.all, n.none)[0]?.message || '').slice(0, 110)).join(' ;; ')}`);
    return { v: slim(r.violations), i: slim(r.incomplete.filter((x) => x.id !== 'color-contrast')), ic: r.incomplete.filter((x) => x.id === 'color-contrast').reduce((a, x) => a + x.nodes.length, 0) };
  }, TAGS);
  console.log(`${label.padEnd(44)} violations: ${r.v.join(' | ') || 'none'}${r.i.length ? '  || needs review: ' + r.i.join(' | ') : ''}${r.ic ? `  (contrast undetermined on ${r.ic} nodes)` : ''}`);
}
try {
  for (const width of [390, 1440]) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: 'reduce' });
    let mode = 'ok';
    await page.route('**/api/lead.php*', (r) => mode === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2612-TEST' }) }) : r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(600);
    if (width === 390) { await page.click('[data-menu-toggle]'); await page.waitForTimeout(200); await run(page, `${width} /trips/ menu open`); await page.click('[data-menu-toggle]'); }
    await page.check('[data-cp-who=group]', { force: true }); await page.click('[data-cp-wf]'); await page.waitForTimeout(300);
    await run(page, `${width} /trips/ filtered + women-first note`);
    await page.evaluate(() => UR.openQuote({})); await page.waitForTimeout(300);
    await run(page, `${width} sheet step 1`);
    await page.click('#quote-form [data-when-toggle]'); await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
    await run(page, `${width} sheet step 1, dates, errors`);
    await page.click('#quote-form [data-when-toggle]'); await page.selectOption('#quote-form-month', { index: 1 }); await page.check('#quote-form [name=hub][value=delhi]', { force: true });
    await page.click('#quote-form [data-form-next]'); await page.waitForTimeout(300);
    await run(page, `${width} sheet step 2`);
    await page.click('#quote-form [data-form-send]'); await page.waitForTimeout(300);
    await run(page, `${width} sheet step 2 errors`);
    await page.check('#quote-form [name=budget_band][value=lt15]', { force: true }); await page.fill('#quote-form-name', 'Test Person'); await page.fill('#quote-form-wa', '9000000001'); await page.check('#quote-form [name=consent]');
    mode = 'fail'; await page.click('#quote-form [data-form-send]'); await page.waitForTimeout(800);
    await run(page, `${width} sheet send failed`);
    mode = 'ok'; await page.click('#quote-form [data-form-alert] button'); await page.waitForTimeout(800);
    await run(page, `${width} sheet sent`);
    await page.goto(BASE + '/trips/meghalaya/', { waitUntil: 'load' }); await page.waitForTimeout(3200);
    await page.click('#waitlist-form [data-form-send]'); await page.waitForTimeout(300);
    await run(page, `${width} /trips/meghalaya/ form errors`);
    await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' }); await page.waitForTimeout(600);
    await page.click('#custom [data-form-next]'); await page.waitForTimeout(300);
    await run(page, `${width} /custom-trip/ step 1 errors`);
    await ctx.close();
    const c2 = await ctxPage(browser, width);
    await c2.page.goto(BASE + '/?loaderT=2.1', { waitUntil: 'load' }); await c2.page.waitForSelector('#ur-intro svg #l6car[transform]'); await c2.page.waitForTimeout(300);
    await run(c2.page, `${width} / intro held at 2.1 s`);
    await c2.ctx.close();
    // no JavaScript: the page must still be whole
    const c3 = await browser.newContext({ viewport: { width, height: 844 }, javaScriptEnabled: false });
    const p3 = await c3.newPage(); await p3.goto(BASE + '/trips/', { waitUntil: 'load' });
    console.log(`${width} no JavaScript /trips/: dialog open attr=${await p3.getAttribute('#quote', 'open') !== null}, nav links visible=${await p3.isVisible('#ur-nav a')}, Update button visible=${await p3.isVisible('.cp-nojs')}`);
    await c3.close();
  }
  console.log('\n######## forced colours (Windows High Contrast emulation)');
  for (const scheme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, forcedColors: 'active', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    await page.check('#custom [name=vibe][value=desert]', { force: true }); await page.check('#custom [name=hub][value=delhi]', { force: true });
    const st = await page.evaluate(() => { const g = (sel) => { const s = getComputedStyle(document.querySelector(sel)); return `bg ${s.backgroundColor} text ${s.color} border ${s.borderTopColor} ${s.borderTopWidth}`; };
      return { checked: g('#custom [name=vibe][value=desert] + span'), unchecked: g('#custom [name=vibe][value=snow] + span'), primary: g('#custom [data-form-next]'), input: g('#custom-month') }; });
    console.log(scheme, JSON.stringify(st));
    await page.focus('#custom [name=vibe][value=desert]');
    await page.locator('#custom fieldset[data-step="1"]').screenshot({ path: path.join(OUT, `forced-${scheme}-chips.png`) });
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    await page.screenshot({ fullPage: true, path: path.join(OUT, `forced-${scheme}-trips.png`) });
    await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await page.waitForTimeout(500);
    await page.screenshot({ fullPage: true, path: path.join(OUT, `forced-${scheme}-home.png`) });
    await ctx.close();
  }
} finally { await browser.close(); }
