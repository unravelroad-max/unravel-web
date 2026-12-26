// Person 1: first landing on the phone, slow 4G. Timeline of the first ~14 seconds.
import { open, BASE, visibleText } from './lib.mjs';
const { page, shot, close } = await open('p1', { fresh: true });

const t0 = Date.now();
const el = () => Date.now() - t0;
const marks = [];
page.on('domcontentloaded', () => marks.push(['domcontentloaded', el()]));
page.on('load', () => marks.push(['load', el()]));

const nav = page.goto(BASE + '/', { waitUntil: 'commit' }).then(() => marks.push(['first byte (commit)', el()]));

// Is a "Get my quote" control visible AND the top element at its own centre (i.e. a finger would hit it)?
const probe = () => page.evaluate(() => {
  const c = [...document.querySelectorAll('a,button')].filter(e => /get my quote/i.test(e.textContent || ''));
  const res = c.map(e => {
    const r = e.getBoundingClientRect();
    const inView = r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    let hit = false, top = null;
    if (inView) {
      const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      hit = !!t && (t === e || e.contains(t));
      top = t ? (t.tagName + '.' + String(t.className).slice(0, 40)) : null;
    }
    return { inView, hit, top, y: Math.round(r.top) };
  });
  return { n: c.length, tappable: res.some(r => r.hit), res, bodyChars: (document.body?.innerText || '').length };
}).catch(() => null);

let firstTappable = null, lastState = '';
const samples = [0.3, 0.8, 1.3, 1.8, 2.5, 3.2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14];
for (const s of samples) {
  while (el() < s * 1000) {
    const p = await probe();
    if (p && p.tappable && firstTappable === null) { firstTappable = el(); marks.push(['"Get my quote" first tappable', firstTappable]); }
    await page.waitForTimeout(100);
  }
  const at = el();
  await shot(`01-land-t${String(s).replace('.', '_')}s`).catch(() => {});
  const p = await probe();
  const state = JSON.stringify(p);
  if (state !== lastState) { console.log(`t=${at}ms probe`, state); lastState = state; }
}
await nav;
const paint = await page.evaluate(() => performance.getEntriesByType('paint').map(e => [e.name, Math.round(e.startTime)]));
const lcp = await page.evaluate(() => new Promise(r => { new PerformanceObserver(l => { const e = l.getEntries().pop(); r(Math.round(e.startTime)); }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => r(null), 1000); }));
console.log('MARKS', JSON.stringify(marks));
console.log('PAINT', JSON.stringify(paint), 'LCP', lcp);
console.log('VISIBLE NOW:', await visibleText(page));
await close();
