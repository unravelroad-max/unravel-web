// Weight of the first load: every request with its transferred and decoded size, headers for compression and
// caching, which fonts the page really uses, and how much of the JavaScript and CSS runs.
// Run: node weight.mjs   -> raw/weight.json
import { BASE, launch, phone, returning, save } from './lib.mjs';

const browser = await launch();
const out = {};

async function load(url, { init = null, interact = false } = {}) {
  const context = await browser.newContext(phone(390, 844));
  const page = await context.newPage();
  if (init) await page.addInitScript(...init);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  const reqs = new Map();
  cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url.replace(BASE, ''), type: e.type, priority: e.request.initialPriority, initiator: e.initiator.type }));
  cdp.on('Network.responseReceived', (e) => {
    const r = reqs.get(e.requestId); if (!r) return;
    const h = Object.fromEntries(Object.entries(e.response.headers).map(([k, v]) => [k.toLowerCase(), v]));
    Object.assign(r, { status: e.response.status, protocol: e.response.protocol, encoding: h['content-encoding'] ?? 'none', cache: h['cache-control'] ?? 'none', etag: !!h.etag, mime: e.response.mimeType });
  });
  cdp.on('Network.dataReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.decoded = (r.decoded ?? 0) + e.dataLength; });
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) r.transferred = e.encodedDataLength; });
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.coverage.startCSSCoverage({ resetOnNavigation: false });
  await page.goto(BASE + url);
  await page.waitForSelector(init ? '#hero-budget' : 'dialog[open]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  if (interact) {
    // A full ordinary visit: answer the pop-up, move the slider, switch type, show all, open and close the call-back form.
    await page.locator('dialog[open] button', { hasText: 'Solo' }).tap();
    await page.locator('dialog[open] button', { hasText: 'Next' }).tap();
    await page.locator('dialog[open] button', { hasText: 'Show my trips' }).tap();
    await page.waitForTimeout(800);
    await page.locator('#hero-budget').evaluate((el) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '30000'); el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(600);
    for (const l of ['Couple', 'Corporate', 'All']) { await page.locator('[role=radiogroup] label', { hasText: new RegExp(`^${l}$`) }).tap(); await page.waitForTimeout(500); }
    await page.locator('#hero-budget').evaluate((el) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '100000'); el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(600);
    const all = page.locator('button', { hasText: /^Show all/ });
    if (await all.count()) { await all.tap(); await page.waitForTimeout(600); }
    await page.locator('header button', { hasText: 'Call me back' }).tap();
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  const fonts = await page.evaluate(() => [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, status: f.status, range: f.unicodeRange.slice(0, 24) })));
  const dom = await page.evaluate(() => ({ elements: document.querySelectorAll('*').length, htmlChars: document.documentElement.outerHTML.length, inlineScriptChars: [...document.scripts].filter((s) => !s.src).reduce((n, s) => n + s.textContent.length, 0) }));
  const used = (entries, text = (e) => e.source ?? e.text) => entries.filter((e) => e.url.includes('/_next/')).map((e) => {
    const total = (text(e) ?? '').length;
    const ranges = e.functions ? e.functions.flatMap((f) => f.ranges) : e.ranges;
    // JS coverage is nested ranges with counts; the bytes that ran are the characters whose innermost range has count > 0.
    let usedBytes;
    if (e.functions) {
      const flags = new Uint8Array(total);
      for (const r of [...ranges].sort((a, b) => (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset))) flags.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
      usedBytes = flags.reduce((n, x) => n + x, 0);
    } else usedBytes = ranges.reduce((n, r) => n + (r.end - r.start), 0);
    return { file: e.url.split('/').pop(), bytes: total, used: usedBytes, unused: total - usedBytes, unusedPct: Math.round((100 * (total - usedBytes)) / total) };
  });
  const js = used(await page.coverage.stopJSCoverage());
  const css = used(await page.coverage.stopCSSCoverage());
  await context.close();
  const list = [...reqs.values()];
  const by = (pred) => { const xs = list.filter(pred); return { requests: xs.length, transferred: xs.reduce((n, r) => n + (r.transferred ?? 0), 0), decoded: xs.reduce((n, r) => n + (r.decoded ?? 0), 0) }; };
  return {
    url, requests: list,
    totals: { all: by(() => true), html: by((r) => r.type === 'Document'), css: by((r) => r.type === 'Stylesheet'), js: by((r) => r.type === 'Script'), fonts: by((r) => r.type === 'Font'), other: by((r) => !['Document', 'Stylesheet', 'Script', 'Font'].includes(r.type)) },
    fonts, dom, js, css,
  };
}

out.firstVisit = await load('/');
out.loaderOff = await load('/?loader=off');
out.returning = await load('/', { init: returning() });
out.fullVisit = await load('/?loader=off', { interact: true });
for (const k of ['firstVisit', 'loaderOff', 'returning']) { console.log(`\n${k} ${out[k].url}`); console.table(out[k].totals); }
console.log('\nrequests on a first visit:');
console.table(out.firstVisit.requests.map((r) => ({ url: r.url.slice(-44), type: r.type, prio: r.priority, kB: +((r.transferred ?? 0) / 1024).toFixed(1), decodedKB: +((r.decoded ?? 0) / 1024).toFixed(1), enc: r.encoding, cache: r.cache, proto: r.protocol })));
console.log('JS that ran by the time the pop-up is open (first load) and after a full visit (characters of uncompressed source):');
console.table(out.loaderOff.js.map((j) => ({ ...j, unusedAfterFullVisit: out.fullVisit.js.find((x) => x.file === j.file)?.unused, unusedPctAfterFullVisit: out.fullVisit.js.find((x) => x.file === j.file)?.unusedPct })));
console.log('JS on a first visit with the intro:'); console.table(out.firstVisit.js);
console.log('CSS:'); console.table(out.loaderOff.css);
console.log('fonts:'); console.table(out.returning.fonts);
console.log('DOM:', JSON.stringify(out.firstVisit.dom));
save('weight.json', out);
await browser.close();
