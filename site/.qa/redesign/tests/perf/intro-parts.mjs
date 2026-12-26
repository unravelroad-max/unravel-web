// What a frame of the intro spends its time on. Three experiments, none of which edits the site's source:
//  1. On a frozen frame (?loaderT=), re-apply each part of the scene's DOM the way scene.draw() does and force
//     style + layout, 4x CPU: main-thread cost of each part.
//  2. The real intro with the filters switched off from outside (injected CSS / removed attributes): what the
//     blurs and the car's brightness filter cost to rasterise each frame.
//  3. The longest single frame of a 6x run, and what sits inside it.
// Run: node intro-parts.mjs   -> raw/intro-parts.json
import { BASE, launch, phone, save, throttle } from './lib.mjs';

const browser = await launch();
const out = {};

// ---- 1. per-part main-thread cost on a frozen frame
async function parts(t) {
  const context = await browser.newContext(phone(360, 740));
  const page = await context.newPage();
  await page.goto(`${BASE}/?loaderT=${t}`);
  await page.waitForSelector('#l6car');
  await throttle(page, { cpu: 4 });
  const res = await page.evaluate(() => {
    const svg = document.querySelector('#ur-intro svg');
    const $ = (id) => svg.querySelector('#l6' + id);
    const N = 60;
    const time = (fn) => {
      svg.getBBox();
      const t0 = performance.now();
      for (let i = 0; i < N; i++) { fn(i); svg.getBBox(); } // getBBox forces style and layout, as the next frame would
      return +((performance.now() - t0) / N).toFixed(3);
    };
    const html = (id) => { const el = $(id), h = el.innerHTML; return { ms: time(() => { el.innerHTML = h; }), uses: el.children.length, chars: h.length }; };
    const d = (id) => { const el = $(id), v = el.getAttribute('d') || ''; return { ms: time((i) => el.setAttribute('d', i % 2 ? v : v + ' ')), chars: v.length }; };
    const car = $('car'), tr = car.getAttribute('transform');
    return {
      'trees.innerHTML': html('trees'), 'props.innerHTML': html('props'),
      'led d': d('led'), 'ledGlow d': d('ledg'), 'ribs d': d('ribs'), 'dash d': d('dash'), 'wall d': d('wall'), 'floor d': d('floor'), 'edge d': d('edge'), 'strip d': d('strip'), 'wash d': d('wash'),
      'car transform': { ms: time((i) => car.setAttribute('transform', i % 2 ? tr : tr + ' translate(0.01 0)')), descendants: car.querySelectorAll('*').length },
      'car filter': { ms: time((i) => { car.style.filter = `brightness(${i % 2 ? 0.9 : 0.91})`; }) },
      'nothing (getBBox only)': { ms: time(() => {}) },
      elementsInSvg: svg.querySelectorAll('*').length,
    };
  });
  await context.close();
  return res;
}
out.partsAt = {};
for (const t of [0.5, 1.6, 2.6, 3.3]) {
  out.partsAt[t] = await parts(t);
  console.log(`frozen at ${t}s, 4x CPU, ms per re-apply + forced style/layout:`);
  console.table(out.partsAt[t]);
}

// ---- 2. raster cost of the filters, on the real drive (no CPU throttle: raster threads are not throttled anyway)
const VARIANTS = {
  baseline: () => {},
  'no car brightness filter': () => { const s = document.createElement('style'); s.textContent = '#l6car{filter:none !important}'; document.documentElement.append(s); },
  'no svg blurs': () => { new MutationObserver(() => document.querySelectorAll('#ur-intro svg [filter]').forEach((e) => e.removeAttribute('filter'))).observe(document, { childList: true, subtree: true }); },
  'no filters at all': () => {
    const s = document.createElement('style'); s.textContent = '#l6car{filter:none !important}'; document.documentElement.append(s);
    new MutationObserver(() => document.querySelectorAll('#ur-intro svg [filter]').forEach((e) => e.removeAttribute('filter'))).observe(document, { childList: true, subtree: true });
  },
};
const MARK = () => {
  const seen = {};
  const loop = () => {
    const o = document.getElementById('ur-intro');
    const mark = (k) => { if (!seen[k]) { seen[k] = 1; performance.mark('qa:' + k); } };
    if (o?.querySelector('#l6car')) mark('sceneStart');
    if (o?.style.transform) mark('slideStart');
    if (!o && seen.sceneStart) mark('gone');
    window.__gone = !!seen.gone;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
async function traced(variant, cpu) {
  const context = await browser.newContext(phone(360, 740));
  const page = await context.newPage();
  await page.addInitScript(MARK);
  await page.addInitScript(VARIANTS[variant]);
  await throttle(page, { cpu });
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'v8', '__metadata'] });
  await page.goto(BASE + '/');
  await page.waitForFunction(() => window.__gone, null, { timeout: 60000 });
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  await context.close();
  const threads = {};
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads[`${e.pid}:${e.tid}`] = e.args.name;
  const th = (e) => threads[`${e.pid}:${e.tid}`];
  const at = (k) => events.find((e) => e.name === 'qa:' + k)?.ts;
  const a = at('sceneStart'), b = at('slideStart');
  const inWin = events.filter((e) => e.ph === 'X' && e.ts >= a && e.ts <= b);
  const total = (name, thread) => inWin.filter((e) => e.name === name && (!thread || th(e)?.startsWith(thread))).reduce((s, e) => s + e.dur / 1000, 0);
  const frames = inWin.filter((e) => e.name === 'Commit' && th(e) === 'CrRendererMain').length;
  const per = (ms) => +(ms / frames).toFixed(2);
  return {
    events, a, b, th,
    summary: { variant, cpu, frames, rasterMsPerFrame: per(total('RasterTask')), mainMsPerFrame: per(total('RunTask', 'CrRendererMain')), paintMsPerFrame: per(total('Paint', 'CrRendererMain')), styleMsPerFrame: per(total('UpdateLayoutTree', 'CrRendererMain')), layoutMsPerFrame: per(total('Layout', 'CrRendererMain')), scriptMsPerFrame: per(total('FunctionCall', 'CrRendererMain')), layerizeMsPerFrame: per(total('Layerize', 'CrRendererMain')) },
  };
}
out.raster = [];
for (const v of Object.keys(VARIANTS)) for (let i = 0; i < 2; i++) out.raster.push((await traced(v, 1)).summary);
console.table(out.raster);

// ---- 3. the longest frames of a 6x run and what is inside them
const { events, a, b, th } = await traced('baseline', 6);
const main = events.filter((e) => e.ph === 'X' && e.ts >= a && e.ts <= b && th(e) === 'CrRendererMain');
const tasks = main.filter((e) => e.name === 'RunTask').sort((x, y) => y.dur - x.dur).slice(0, 6);
out.longestTasks6x = tasks.map((t) => ({
  atSecond: +((t.ts - a) / 1e6).toFixed(2), ms: +(t.dur / 1000).toFixed(1),
  inside: main.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e.dur > 3000 && e.name !== 'RunTask')
    .map((e) => `${e.name}${e.args?.data?.url ? ' ' + String(e.args.data.url).split('/').pop() : ''}${e.args?.data?.functionName ? ':' + e.args.data.functionName : ''} ${(e.dur / 1000).toFixed(1)}ms`),
}));
console.log(JSON.stringify(out.longestTasks6x, null, 1));
save('intro-parts.json', out);
await browser.close();
