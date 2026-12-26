// Frame rate of the intro with the CPU slowed 4 times (Chrome DevTools "4x slowdown", main thread).
//   node tools/checks/intro/perf.mjs            new site only
//   OLD=http://127.0.0.1:3240 node tools/checks/intro/perf.mjs      the old site too, for comparison
// Two measures over the 4.8 s of the scene: requestAnimationFrame callbacks (frames the page asked for), and
// DrawFrame events in a Chrome trace (frames the compositor put on screen). Headless Chrome draws without a
// graphics card here, so a real phone's GPU is not what is measured.
import { launch } from '../lib.mjs';

const BASE = process.env.BASE || 'http://127.0.0.1:8024';
const sites = [['new', BASE], ...(process.env.OLD ? [['old', process.env.OLD]] : [])];
const recorder = () => {
  const ts = (window.__frames = []);
  let t0 = 0, done = false;
  const loop = (now) => {
    if (!t0 && document.querySelector('#ur-intro svg #l6car[transform]')) { t0 = now; console.timeStamp('intro-start'); }
    if (t0 && !done) { ts.push(now); if (now - t0 >= 4800) { done = true; window.__done = true; console.timeStamp('intro-stop'); } }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

const browser = await launch();
try {
  for (const [name, base] of sites) {
    for (const [label, opts] of [['phone 390x844 @2x', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['desktop 1440x900', { viewport: { width: 1440, height: 900 } }]]) {
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(recorder);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] });
      await page.goto(base + '/', { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__done, null, { timeout: 60000 });
      const trace = JSON.parse((await browser.stopTracing()).toString());
      const ts = await page.evaluate(() => window.__frames);
      const gaps = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
      const secs = (ts[ts.length - 1] - ts[0]) / 1000;
      const ev = trace.traceEvents || trace;
      const mark = (m) => (ev.find((e) => e.name === 'TimeStamp' && e.args && e.args.data && e.args.data.message === m) || {}).ts;
      const [a, b] = [mark('intro-start'), mark('intro-stop')];
      const drawn = a && b ? ev.filter((e) => e.name === 'DrawFrame' && e.ts >= a && e.ts <= b).length : null;
      console.log(`${name} ${label}: ${(gaps.length / secs).toFixed(1)} frames a second asked for (median gap ${gaps[gaps.length >> 1].toFixed(1)} ms, 95th percentile ${gaps[Math.floor(gaps.length * 0.95)].toFixed(1)} ms, longest ${gaps[gaps.length - 1].toFixed(1)} ms, ${gaps.filter((g) => g > 34).length} of ${gaps.length} gaps over 34 ms)` + (drawn === null ? '; drawn frames not found in the trace' : `; ${(drawn / ((b - a) / 1e6)).toFixed(1)} frames a second drawn`));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
