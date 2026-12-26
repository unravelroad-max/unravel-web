// The intro, frame by frame (?loaderT= freezes it): flashes per second (WCAG 2.3.1 general flash threshold) and overall luminance.
import { launch, BASE } from './lib.mjs';
const browser = await launch();
try {
  for (const [w, h] of [[1024, 768], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const frames = [];
    for (let i = 0; i <= 120; i++) {
      const t = (i * 0.04).toFixed(2);
      await page.goto(`${BASE}/?loaderT=${t}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#ur-intro svg #l6car[transform]', { timeout: 8000 });
      frames.push((await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));
    }
    await page.goto('about:blank');
    const res = await page.evaluate(async ({ frames, w, h }) => {
      const GX = 8, GY = 6, sw = Math.round(w / 4), sh = Math.round(h / 4);
      const c = new OffscreenCanvas(sw, sh), g = c.getContext('2d', { willReadFrequently: true });
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const series = [];
      for (const f of frames) {
        const bmp = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + f)).blob(), { resizeWidth: sw, resizeHeight: sh, resizeQuality: 'high' });
        g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, sw, sh).data;
        const cells = new Float64Array(GX * GY), cnt = new Float64Array(GX * GY); let red = 0;
        for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4; const L = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); const k = Math.floor(y * GY / sh) * GX + Math.floor(x * GX / sw); cells[k] += L; cnt[k]++; if (d[i] / (d[i] + d[i + 1] + d[i + 2] + 1) >= 0.8) red++; }
        series.push({ cells: Array.from(cells, (v, k) => v / cnt[k]), mean: cells.reduce((a, b) => a + b, 0) / (sw * sh), red: red / (sw * sh) });
      }
      // a flash = a pair of opposing luminance changes of 0.1 or more where the darker state is below 0.8
      const flashes = (vals) => { const ev = []; let lo = vals[0], hi = vals[0], dir = 0;
        for (let i = 1; i < vals.length; i++) { const v = vals[i];
          if (dir <= 0 && v - lo >= 0.1 && lo < 0.8) { ev.push(i); dir = 1; hi = v; } else if (dir >= 0 && hi - v >= 0.1 && v < 0.8) { ev.push(i); dir = -1; lo = v; }
          if (dir >= 0) hi = Math.max(hi, v); if (dir <= 0) lo = Math.min(lo, v); if (dir === 1) lo = v < lo ? v : lo; if (dir === -1) hi = v > hi ? v : hi; }
        return ev; };
      const perCell = []; for (let k = 0; k < GX * GY; k++) perCell.push(flashes(series.map((s) => s.cells[k])));
      // worst 1-second window (25 frames): transitions per cell; a flash is two transitions
      let worst = { cells: 0, at: 0, max: 0 };
      for (let s = 0; s + 25 <= series.length; s++) {
        const tr = perCell.map((ev) => ev.filter((i) => i >= s && i < s + 25).length);
        const over = tr.filter((n) => n > 6).length, mx = Math.max(...tr);       // more than 3 flashes = more than 6 transitions
        if (over > worst.cells || (over === worst.cells && mx > worst.max)) worst = { cells: over, at: s * 0.04, max: mx };
      }
      const whole = flashes(series.map((s) => s.mean));
      return { mean: series.map((s) => +s.mean.toFixed(3)), wholeTransitions: whole.map((i) => (i * 0.04).toFixed(2)), worst, cellPx: Math.round(w / GX) * Math.round(h / GY), maxRed: Math.max(...series.map((s) => s.red)), maxCellTransitionsAnySecond: worst.max };
    }, { frames, w, h });
    console.log(`\n== intro at ${w}x${h}, 25 frames a second, 0 to 4.8 s`);
    console.log(' whole-screen mean relative luminance every 0.2 s: ' + res.mean.filter((_, i) => i % 5 === 0).join(' '));
    console.log(' whole-screen luminance transitions of 0.1 or more at t = ' + (res.wholeTransitions.join(', ') || 'none'));
    console.log(` worst one-second window: starts ${res.worst.at.toFixed(2)} s; most transitions in any one cell = ${res.worst.max} (a flash is 2; the limit is more than 3 flashes = more than 6 transitions); cells over the limit = ${res.worst.cells} of 48 (each cell ${res.cellPx} px; area limit at 1024x768 is 87,296 px)`);
    console.log(' largest share of saturated red in any frame: ' + (res.maxRed * 100).toFixed(1) + '%');
    await ctx.close();
  }
} finally { await browser.close(); }
