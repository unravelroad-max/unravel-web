// Task 2: only the latin font files are preloaded, and every rupee sign is still drawn.
// Run from site/: node .qa/redesign/fixes/fonts.mjs   (QA_BASE=http://localhost:3240 for the build before the change)
import path from 'node:path';
import { BASE, OUT, finish, launch, note, phone, returning } from './lib.mjs';

const EXPECT = process.env.EXPECT_FONTS === undefined ? 4 : Number(process.env.EXPECT_FONTS);
const browser = await launch();
for (const [label, url, init] of [['first visit, intro played', '/', null], ['first visit, loader off', '/?loader=off', null], ['returning visitor', '/', returning()]]) {
  const context = await browser.newContext(phone());
  const page = await context.newPage();
  if (init) await page.addInitScript(...init);
  const fonts = [];
  const priority = {};
  const net = await context.newCDPSession(page);
  await net.send('Network.enable');
  net.on('Network.requestWillBeSent', (e) => e.request.url.endsWith('.woff2') && (priority[e.request.url.split('/').pop()] = e.request.initialPriority));
  page.on('requestfinished', async (r) => {
    if (r.resourceType() === 'font') fonts.push({ file: r.url().split('/').pop(), bytes: (await r.sizes()).responseBodySize });
  });
  await page.goto(BASE + url, { waitUntil: 'load' });
  await page.waitForSelector(init ? 'h1' : 'dialog[open]', { timeout: 20000 });
  await page.keyboard.press('Escape');
  // Scroll the whole page, so a font that is only fetched when a glyph is first drawn has had its chance.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForTimeout(800);
  const head = await page.evaluate(() => ({
    preloads: [...document.querySelectorAll('link[rel="preload"][as="font"]')].length,
    loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 18)}`),
  }));
  const kb = (list) => (list.reduce((s, f) => s + f.bytes, 0) / 1024).toFixed(1);
  // Preloaded files are asked for by a <link> in the HTML; the others only when the CSS meets a character in their range.
  const timing = await page.evaluate(() => ({
    paint: Math.round(performance.getEntriesByName('first-paint')[0]?.startTime ?? -1),
    files: Object.fromEntries(performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => [e.name.split('/').pop(), { by: e.initiatorType, start: Math.round(e.startTime) }])),
  }));
  const late = fonts.filter((f) => timing.files[f.file]?.by !== 'link');
  const early = fonts.filter((f) => timing.files[f.file]?.by === 'link');
  note(early.length === EXPECT && head.preloads === EXPECT, `${label}: ${head.preloads} preload links, ${early.length} font files fetched by them (${kb(early)} KB); expected ${EXPECT}`);
  console.log(`     ${fonts.length} font requests in all (${kb(fonts)} KB). Not preloaded, fetched from the CSS: ${late.length} (${kb(late)} KB)${late.length ? `, asked for at ${late.map((f) => timing.files[f.file]?.start).join(', ')} ms; first paint at ${timing.paint} ms; priority ${late.map((f) => priority[f.file]).join(', ')} (preloaded ones: ${[...new Set(early.map((f) => priority[f.file]))].join(', ')})` : ''}`);

  if (label === 'first visit, loader off') {
    // Which font drew each rupee sign: Chrome's own report (CDP CSS.getPlatformFontsForNode) for a text node that holds only the sign.
    const cdp = await context.newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const count = await page.evaluate(() => {
      // Split every text node at each rupee sign, so each sign is a node of its own, in place.
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const nodes = [];
      for (let n; (n = w.nextNode()); ) if (n.nodeValue.includes('₹')) nodes.push(n);
      window.__rupees = [];
      for (let n of nodes) {
        for (let i = n.nodeValue.indexOf('₹'); i !== -1; i = n.nodeValue.indexOf('₹')) {
          const sign = n.splitText(i);
          n = sign.splitText(1);
          window.__rupees.push(sign);
        }
      }
      return window.__rupees.length;
    });
    const drawnBy = {};
    let notDrawn = 0;
    let boxless = 0;
    await cdp.send('DOM.getDocument', { depth: 0 });
    for (let i = 0; i < count; i++) {
      const { result } = await cdp.send('Runtime.evaluate', { expression: `window.__rupees[${i}]` });
      const { nodeId } = await cdp.send('DOM.requestNode', { objectId: result.objectId });
      const { fonts: used } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      const visible = await page.evaluate((k) => {
        const r = document.createRange();
        r.selectNode(window.__rupees[k]);
        const b = r.getBoundingClientRect();
        return b.width > 0 && b.height > 0;
      }, i);
      if (!visible) { boxless++; continue; } // inside a closed dialog or a hidden card: nothing is drawn there
      if (used.length === 0 || used.some((f) => /LastResort|Tofu/i.test(f.familyName))) notDrawn++;
      for (const f of used) drawnBy[`${f.familyName}${f.isCustomFont ? ' (web font)' : ' (system font)'}`] = (drawnBy[`${f.familyName}${f.isCustomFont ? ' (web font)' : ' (system font)'}`] ?? 0) + f.glyphCount;
    }
    note(count > 0 && notDrawn === 0, `${count} rupee signs in the page, ${count - boxless} laid out: ${notDrawn} without a glyph; drawn by ${JSON.stringify(drawnBy)}`);
    await page.evaluate(() => document.querySelector('#trips article')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'fonts-390-rupee-card.png') });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'fonts-390-rupee-hero.png') });
  }
  await context.close();
}
await finish(browser);
