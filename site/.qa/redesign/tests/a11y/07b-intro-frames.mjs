// Contact sheets of the intro (whole run, and the last second = the slide-out), and where the luminance swings are.
import { launch, VIEWS, SHOTS, save } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
const browser = await launch();
const dctx = await browser.newContext({ viewport: { width: 1600, height: 1200 } });
const decoder = await dctx.newPage();
const out = {};
for (const w of ['390', '1440']) {
  const context = await browser.newContext({ ...VIEWS[w] });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, b64: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 480, maxHeight: 480, everyNthFrame: 1 });
  await page.goto('http://localhost:3240/', { waitUntil: 'commit' });
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  await page.waitForTimeout(300);
  await cdp.send('Page.stopScreencast');
  await context.close();
  const t0 = frames[0].t;
  for (const f of frames) f.t = Math.round((f.t - t0) * 1000) / 1000;
  const sheet = async (pick, name) => {
    const b64 = await decoder.evaluate(async (fr) => {
      const imgs = [];
      for (const f of fr) { const i = new Image(); i.src = 'data:image/jpeg;base64,' + f.b64; await i.decode(); imgs.push(i); }
      const W = imgs[0].width, H = imgs[0].height, cols = Math.min(fr.length, W > H ? 4 : 8), rows = Math.ceil(fr.length / cols);
      const c = document.createElement('canvas'); c.width = cols * (W + 6); c.height = rows * (H + 22);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; g.font = '14px sans-serif';
      imgs.forEach((im, k) => { const x = (k % cols) * (W + 6), y = Math.floor(k / cols) * (H + 22); g.drawImage(im, x, y + 18); g.fillText(fr[k].t.toFixed(2) + ' s', x + 2, y + 14); });
      return c.toDataURL('image/png').split(',')[1];
    }, pick);
    fs.writeFileSync(path.join(SHOTS, name), Buffer.from(b64, 'base64'));
  };
  const every = (from, to, n) => { const sel = frames.filter((f) => f.t >= from && f.t <= to); const step = Math.max(1, Math.floor(sel.length / n)); return sel.filter((_, i) => i % step === 0).slice(0, n); };
  await sheet(every(0, 99, 16), `intro-frames-whole-${w}.png`);
  await sheet(every(2.5, 3.5, 16), `intro-frames-flash-${w}.png`);
  await sheet(every(4.8, 5.9, 16), `intro-frames-slide-out-${w}.png`);
  // swings per cell, by 250 ms bucket, with the size of each swing
  const stats = await decoder.evaluate(async (fr) => {
    const COLS = 16; const lum = (r, g, b) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const series = []; let rows;
    for (const f of fr) { const i = new Image(); i.src = 'data:image/jpeg;base64,' + f.b64; await i.decode(); rows = Math.round((COLS * i.height) / i.width); const c = document.createElement('canvas'); c.width = COLS; c.height = rows; const g = c.getContext('2d'); g.drawImage(i, 0, 0, COLS, rows); const d = g.getImageData(0, 0, COLS, rows).data; const cells = []; for (let k = 0; k < d.length; k += 4) cells.push(lum(d[k], d[k + 1], d[k + 2])); series.push({ t: f.t, cells }); }
    const n = series[0].cells.length; const ev = [];
    for (let c = 0; c < n; c++) { let lo = series[0].cells[c], hi = lo, dir = 0; for (const s of series) { const v = s.cells[c]; if (dir <= 0) { lo = Math.min(lo, v); if (v - lo >= 0.1 && lo < 0.8) { ev.push({ t: s.t, c, d: 1, size: v - lo }); dir = 1; hi = v; continue; } } if (dir >= 0) { hi = Math.max(hi, v); if (hi - v >= 0.1 && v < 0.8) { ev.push({ t: s.t, c, d: -1, size: hi - v }); dir = -1; lo = v; } } } }
    const buckets = {}; for (const e of ev) { const b = (Math.floor(e.t * 4) / 4).toFixed(2); (buckets[b] ??= { swings: 0, cells: new Set() }).swings++; buckets[b].cells.add(e.c); }
    const perBucket = Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, `${v.swings} swings in ${Math.round((v.cells.size / n) * 100)}% of cells`]));
    // the slide-out second: swings per cell as a grid (rows of digits)
    const last = series.at(-1).t; const grid = [];
    for (let r = 0; r < rows; r++) grid.push(Array.from({ length: COLS }, (_, x) => { const k = ev.filter((e) => e.c === r * COLS + x && e.t >= last - 1.1).length; return k > 9 ? '+' : String(k); }).join(''));
    // whole-screen flash 2.5-3.5 s: swings per cell
    const grid2 = []; for (let r = 0; r < rows; r++) grid2.push(Array.from({ length: COLS }, (_, x) => String(Math.min(9, ev.filter((e) => e.c === r * COLS + x && e.t >= 2.4 && e.t < 3.6).length))).join(''));
    return { perBucket, slideOutSwingsPerCell: grid, flashSwingsPerCell: grid2 };
  }, frames);
  out[w] = stats;
  console.log(w, JSON.stringify(stats.perBucket, null, 0));
  console.log('slide-out swings per cell (last 1.1 s):\n' + stats.slideOutSwingsPerCell.join('\n'));
  console.log('2.4-3.6 s swings per cell:\n' + stats.flashSwingsPerCell.join('\n'));
}
save('motion-intro-swings.json', out);
await browser.close();
