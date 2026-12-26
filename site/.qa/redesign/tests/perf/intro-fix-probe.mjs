// Checks the proposed fix for the intro's main-thread cost without editing the site: in the test browser only,
// the trees and props groups keep their <use> elements and get new transform/opacity values each frame, instead of
// having their innerHTML replaced each frame (which is what scene.ts lines 203 and 249 do).
// Compares the real drive, 4x and 6x CPU, with and without that patch.
// Run: node intro-fix-probe.mjs   -> raw/intro-fix-probe.json
import { BASE, launch, phone, save, throttle } from './lib.mjs';

const PATCH = () => {
  const NS = 'http://www.w3.org/2000/svg';
  const reuse = (el) => {
    Object.defineProperty(el, 'innerHTML', {
      configurable: true,
      get: () => '',
      set(html) {
        const re = /href="([^"]*)" transform="([^"]*)" opacity="([^"]*)"/g;
        let m, i = 0;
        while ((m = re.exec(html))) {
          let u = this.children[i];
          if (!u) { u = document.createElementNS(NS, 'use'); this.appendChild(u); }
          if (u.getAttribute('href') !== m[1]) u.setAttribute('href', m[1]);
          u.setAttribute('transform', m[2]);
          u.setAttribute('opacity', m[3]);
          i++;
        }
        while (this.children.length > i) this.lastChild.remove();
      },
    });
  };
  new MutationObserver((_, mo) => {
    const t = document.getElementById('l6trees'), p = document.getElementById('l6props');
    if (t && p) { reuse(t); reuse(p); mo.disconnect(); window.__patched = true; }
  }).observe(document, { childList: true, subtree: true });
};
const MARK = () => {
  const seen = {}, w = (window.__f = { frames: [], marks: {} });
  let last;
  const loop = (t) => {
    const o = document.getElementById('ur-intro');
    const mark = (k) => { if (!seen[k]) { seen[k] = 1; w.marks[k] = t; performance.mark('qa:' + k); } };
    if (o?.querySelector('#l6car')) mark('sceneStart');
    if (o?.style.transform) mark('slideStart');
    if (!o && seen.sceneStart) mark('gone');
    if (last !== undefined) w.frames.push([t, t - last]);
    last = t;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

const browser = await launch();
async function run(cpu, patched) {
  const context = await browser.newContext(phone(360, 740));
  const page = await context.newPage();
  await page.addInitScript(MARK);
  if (patched) await page.addInitScript(PATCH);
  await throttle(page, { cpu });
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing', '__metadata'] });
  await page.goto(BASE + '/');
  await page.waitForFunction(() => window.__f.marks.gone, null, { timeout: 60000 });
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  const { f, ok, trees } = await page.evaluate(() => ({ f: window.__f, ok: !!window.__patched, trees: 0 }));
  await context.close();
  const threads = {};
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads[`${e.pid}:${e.tid}`] = e.args.name;
  const at = (k) => events.find((e) => e.name === 'qa:' + k)?.ts;
  const a = at('sceneStart'), b = at('slideStart');
  const main = events.filter((e) => e.ph === 'X' && e.ts >= a && e.ts <= b && threads[`${e.pid}:${e.tid}`] === 'CrRendererMain');
  const frames = main.filter((e) => e.name === 'Commit').length;
  const per = (name) => +(main.filter((e) => e.name === name).reduce((s, e) => s + e.dur / 1000, 0) / frames).toFixed(2);
  const ds = f.frames.filter(([t]) => t > f.marks.sceneStart && t <= f.marks.slideStart).map(([, d]) => d);
  return { cpu, patched: patched && ok, fps: +(ds.length / ((f.marks.slideStart - f.marks.sceneStart) / 1000)).toFixed(1), worstMs: Math.round(Math.max(...ds)), over50: ds.filter((d) => d > 50).length, over33: ds.filter((d) => d > 33.4).length, over20: ds.filter((d) => d > 20).length, mainMsPerFrame: per('RunTask'), script: per('FunctionCall'), style: per('UpdateLayoutTree'), layout: per('Layout'), parseHTML: per('ParseHTML'), paint: per('Paint'), raster: +(events.filter((e) => e.ph === 'X' && e.name === 'RasterTask' && e.ts >= a && e.ts <= b).reduce((s, e) => s + e.dur / 1000, 0) / frames).toFixed(2) };
}
const rows = [];
for (const cpu of [4, 6]) for (const patched of [false, true]) for (let i = 0; i < 3; i++) rows.push(await run(cpu, patched));
console.table(rows);
save('intro-fix-probe.json', rows);
await browser.close();
