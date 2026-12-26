// The intro on a slow phone: frame times for the whole drive at 360x740, CPU slowed 1x, 4x and 6x (CDP).
// Also the first-visit timeline on slow 4G, and one trace per rate to see where a frame's time goes.
// Run: node intro.mjs            -> raw/intro-frames.json, raw/intro-trace-<rate>x.json (summary), raw/intro-timeline.json
import { BASE, OBSERVE, SLOW_4G, launch, phone, save, stats, throttle } from './lib.mjs';

// Records every animation frame and when the intro's stages happen, without touching the page's code.
const FRAMES = () => {
  const m = (window.__m = { frames: [], marks: {} });
  let last;
  const mark = (k) => {
    if (m.marks[k] === undefined) {
      m.marks[k] = Math.round(performance.now());
      performance.mark('qa:' + k); // also lands in the trace, to cut it to the drive
    }
  };
  const loop = (t) => {
    if (last !== undefined) m.frames.push([Math.round(t * 10) / 10, Math.round((t - last) * 10) / 10]);
    last = t;
    const o = document.getElementById('ur-intro');
    if (o) {
      mark('overlayInDom');
      if (o.querySelector('#l6car')) mark('sceneStart'); // createScene ran: the app has hydrated and the drive begins (the Skip button has its own svg, so look for the car)
      if (o.style.transform) mark('slideStart'); // end(): the scene starts to drop away
    } else if (m.marks.overlayInDom) mark('overlayGone');
    if (document.querySelector('dialog[open]')) mark('dialogOpen');
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

const browser = await launch();

async function run({ cpu, net = null, trace = false, width = 360, height = 740 }) {
  const context = await browser.newContext(phone(width, height));
  const page = await context.newPage();
  await page.addInitScript(OBSERVE);
  await page.addInitScript(FRAMES);
  await throttle(page, { cpu, net });
  if (trace) await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'toplevel', '__metadata'] });
  await page.goto(BASE + '/', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__m?.marks.dialogOpen, null, { timeout: 90000, polling: 250 });
  await page.waitForTimeout(600);
  const buf = trace ? await browser.stopTracing() : null;
  const { m, obs, res } = await page.evaluate(() => ({
    m: window.__m, obs: window.__obs,
    res: [performance.getEntriesByType('navigation')[0], ...performance.getEntriesByType('resource')].map((e) => ({ url: e.name.split('/').pop().slice(0, 40), type: e.initiatorType, start: Math.round(e.startTime), end: Math.round(e.responseEnd), bytes: e.transferSize })),
  }));
  await context.close();

  const { sceneStart, slideStart, overlayGone } = m.marks;
  const win = (a, b) => m.frames.filter(([t]) => t > a && t <= b).map(([, d]) => d);
  const summarise = (ds, ms) => ({ frames: ds.length, seconds: +(ms / 1000).toFixed(2), fps: +(ds.length / (ms / 1000)).toFixed(1), worstMs: Math.max(...ds), over50: ds.filter((d) => d > 50).length, over33: ds.filter((d) => d > 33.4).length, over20: ds.filter((d) => d > 20).length, ...stats(ds) });
  const drive = win(sceneStart, slideStart);
  const slide = win(slideStart, overlayGone);
  const result = {
    cpu, net: net ? 'slow4g' : 'none', viewport: `${width}x${height}@2`, marks: m.marks, paints: obs.paints, lcp: obs.lcp,
    drive: summarise(drive, slideStart - sceneStart), slideOut: summarise(slide, overlayGone - slideStart),
    // By second of the drive, to show which part of the scene is the slow one.
    bySecond: [0, 1, 2, 3, 4].map((s) => { const ds = win(sceneStart + s * 1000, Math.min(sceneStart + (s + 1) * 1000, slideStart)); return { second: s, frames: ds.length, worstMs: ds.length ? Math.max(...ds) : null, over33: ds.filter((d) => d > 33.4).length }; }),
    longtasks: obs.longtasks.filter((t) => t.t >= sceneStart - 50 && t.t <= overlayGone), loaf: obs.loaf.filter((t) => t.t >= sceneStart - 50 && t.t <= overlayGone),
    longtasksBeforeScene: obs.longtasks.filter((t) => t.t < sceneStart - 50),
    shifts: obs.shifts, frameTimes: drive, resources: res,
  };
  if (buf) result.trace = traceSummary(JSON.parse(buf.toString()), cpu);
  return result;
}

// Where the time goes: total duration of each kind of work, per thread, between the first and last scene frame.
function traceSummary(trace, cpu) {
  const events = trace.traceEvents ?? trace;
  const threads = {};
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads[`${e.pid}:${e.tid}`] = e.args.name;
  // The drive only: from the first scene frame to the moment the scene starts to drop away.
  const at = (k) => events.find((e) => e.name === 'qa:' + k)?.ts;
  const start = at('sceneStart'), end = at('slideStart');
  const NAMES = ['FireAnimationFrame', 'FunctionCall', 'ParseHTML', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit', 'UpdateLayer', 'RasterTask', 'ImageDecodeTask', 'GPUTask', 'CompositeLayers', 'DrawFrame', 'MinorGC', 'MajorGC', 'RunTask'];
  const sum = {};
  for (const e of events) {
    if (e.ph !== 'X' || e.ts < start || e.ts > end || !NAMES.includes(e.name)) continue;
    const key = `${threads[`${e.pid}:${e.tid}`] ?? 'thread'} | ${e.name}`;
    const s = (sum[key] ??= { ms: 0, n: 0, max: 0 });
    s.ms += e.dur / 1000; s.n++; s.max = Math.max(s.max, e.dur / 1000);
  }
  const frames = events.filter((e) => e.name === 'Commit' && e.ph === 'X' && e.ts >= start && e.ts <= end && threads[`${e.pid}:${e.tid}`] === 'CrRendererMain').length;
  return {
    cpu, frames, seconds: +((end - start) / 1e6).toFixed(2),
    note: 'CDP CPU throttling slows the renderer main thread only; raster and GPU threads run at this machine\'s full speed',
    perFrameMs: Object.fromEntries(Object.entries(sum).filter(([, s]) => s.ms > 5).sort((a, b) => b[1].ms - a[1].ms).map(([k, s]) => [k, { total: Math.round(s.ms), perFrame: +(s.ms / frames).toFixed(2), max: +s.max.toFixed(1), n: s.n }])),
  };
}

const out = { when: new Date().toISOString(), runs: [] };
for (const cpu of [1, 4, 6]) {
  for (let i = 0; i < 3; i++) {
    const r = await run({ cpu });
    out.runs.push(r);
    console.log(`cpu ${cpu}x run ${i + 1}: drive ${r.drive.fps} fps, worst ${r.drive.worstMs} ms, >50ms ${r.drive.over50}, >33ms ${r.drive.over33}, of ${r.drive.frames} frames in ${r.drive.seconds}s | slide-out ${r.slideOut.fps} fps worst ${r.slideOut.worstMs} | scene started at ${r.marks.sceneStart} ms, page shown at ${r.marks.overlayGone} ms`);
  }
}
save('intro-frames.json', out);

for (const cpu of [1, 4, 6]) {
  const r = await run({ cpu, trace: true });
  save(`intro-trace-${cpu}x.json`, r.trace);
  console.log(`trace ${cpu}x: ${r.trace.frames} frames in ${r.trace.seconds}s`);
  console.table(r.trace.perFrameMs);
}

// First visit on slow 4G: how long the visitor looks at a dark screen, and when the page itself can be seen.
const timeline = [];
for (const cpu of [4, 6]) {
  const r = await run({ cpu, net: SLOW_4G });
  timeline.push({ cpu, net: 'slow4g', marks: r.marks, paints: r.paints, lcp: r.lcp, drive: r.drive, longtasksBeforeScene: r.longtasksBeforeScene, resources: r.resources });
  console.log(`slow 4G, cpu ${cpu}x:`, JSON.stringify(r.marks), JSON.stringify(r.paints), `drive ${r.drive.fps} fps worst ${r.drive.worstMs}`);
}
save('intro-timeline.json', timeline);
await browser.close();
