// Person 2: laptop 1440x900, fresh session, lands on home, watches, then scrolls.
import { open, BASE } from './lib.mjs';
const { page, shot, close } = await open('p2', { fresh: true });
const t0 = Date.now();
await page.goto(BASE + '/', { waitUntil: 'commit' });
let gone = null;
for (const s of [0.5, 1.5, 3, 5, 6.5, 8]) {
  while (Date.now() - t0 < s * 1000) {
    if (gone === null && Date.now() - t0 > 400) {
      const v = await page.getByText('SKIP').first().isVisible().catch(() => false);
      const hit = await page.evaluate(() => { const e = [...document.querySelectorAll('a,button')].find(e => /get my quote/i.test(e.textContent)); if (!e) return false; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); }).catch(() => false);
      if (hit) { gone = Date.now() - t0; console.log('quote clickable at', gone, 'ms; skip visible:', v); }
    }
    await page.waitForTimeout(100);
  }
  await shot(`01-land-t${String(s).replace('.', '_')}s`);
}
const h = await page.evaluate(() => document.documentElement.scrollHeight);
console.log('PAGE HEIGHT', h);
let n = 1;
for (let y = 780; y < h && n < 12; y += 780, n++) {
  await page.evaluate(yy => window.scrollTo(0, yy), y);
  await page.waitForTimeout(800);
  await shot(`01-home-f${String(n + 1).padStart(2, '0')}`);
}
console.log('NAV LINKS:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('header a[href], footer a[href]')].map(a => [a.innerText.replace(/\s+/g, ' ').trim().slice(0, 40), a.getAttribute('href').slice(0, 80)]))));
await close();
