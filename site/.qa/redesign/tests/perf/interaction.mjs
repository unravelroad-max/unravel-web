// Responsiveness at 390x844 with the CPU slowed (default 4x; also 1x and 6x for comparison):
// drag the hero budget slider across its range, then tap All / Solo / Couple / Corporate.
// For every input: time from the input to the next painted frame (Event Timing), plus long tasks and long frames.
// Run: node interaction.mjs   -> raw/interaction.json
import { BASE, OBSERVE, launch, phone, returning, save, stats, throttle } from './lib.mjs';

// Our own stopwatch next to Event Timing (which rounds to 8 ms and drops anything under 16 ms):
// from the input event's own timestamp to just after the next frame's rendering work has run.
const STOPWATCH = () => {
  const w = (window.__w = { inputs: [], frames: [] });
  const after = (fn) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = fn; c.port2.postMessage(0); });
  for (const type of ['input', 'change', 'click']) {
    addEventListener(type, (e) => {
      const rec = { type, target: e.target.id || e.target.name || e.target.tagName, value: e.target.value, at: Math.round(e.timeStamp), handlerDelay: +(performance.now() - e.timeStamp).toFixed(1) };
      w.inputs.push(rec);
      after(() => { rec.toFrame = +(performance.now() - e.timeStamp).toFixed(1); });
    }, true);
  }
  let last;
  const loop = (t) => { if (last !== undefined) w.frames.push([Math.round(t), +(t - last).toFixed(1)]); last = t; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};

const browser = await launch();

async function run(cpu, { scrollToTrips = false } = {}) {
  const context = await browser.newContext(phone(390, 844));
  const page = await context.newPage();
  await page.addInitScript(OBSERVE);
  await page.addInitScript(STOPWATCH);
  await page.addInitScript(...returning());
  await page.goto(BASE + '/');
  await page.waitForTimeout(1500);
  const cdp = await throttle(page, { cpu });
  const now = () => page.evaluate(() => performance.now());

  // ---- slider: one finger down on the thumb, dragged to the left end and back, a touch move every ~16 ms
  const box = await page.locator('#hero-budget').boundingBox();
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width - 16, x1 = box.x + 16; // thumb centre travels from 1rem to 100% - 1rem
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tSlider = await now();
  await touch('touchStart', x0);
  const STEPS = 96; // one per ₹1,000 step
  for (let i = 1; i <= STEPS; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / STEPS); await page.waitForTimeout(8); }
  for (let i = 1; i <= STEPS; i++) { await touch('touchMove', x1 + ((x0 - x1) * i) / STEPS); await page.waitForTimeout(8); }
  await touch('touchEnd');
  await page.waitForTimeout(1200);
  const tSliderEnd = await now();

  // ---- switch: tap each option, with the trips in view so the cards that change are on screen
  if (scrollToTrips) { await page.evaluate(() => document.getElementById('trips').scrollIntoView()); await page.waitForTimeout(500); }
  const taps = [];
  for (const label of ['Solo', 'Couple', 'Corporate', 'All']) {
    const b = await page.locator('[role=radiogroup] label', { hasText: new RegExp(`^${label}$`) }).boundingBox();
    const t = await now();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(1500);
    taps.push({ label, from: t, to: await now() });
  }

  const { obs, w, budget } = await page.evaluate(() => ({ obs: window.__obs, w: window.__w, budget: document.getElementById('hero-budget').value }));
  await context.close();

  const between = (xs, a, b, k = 't') => xs.filter((x) => x[k] >= a && x[k] <= b);
  const sliderInputs = between(w.inputs, tSlider, tSliderEnd, 'at').filter((i) => i.type === 'input');
  const sliderEvents = between(obs.events, tSlider, tSliderEnd).filter((e) => e.name === 'input');
  const sliderFrames = w.frames.filter(([t]) => t >= tSlider && t <= tSliderEnd - 1200).map(([, d]) => d);
  const result = {
    cpu, scrollToTrips, budgetAfterDrag: budget,
    slider: {
      inputEvents: sliderInputs.length, distinctValues: new Set(sliderInputs.map((i) => i.value)).size,
      inputToFrameMs: stats(sliderInputs.map((i) => i.toFrame).filter((x) => x != null)),
      handlerDelayMs: stats(sliderInputs.map((i) => i.handlerDelay)),
      eventTimingMs: { reported: sliderEvents.length, ...stats(sliderEvents.map((e) => e.dur)), over100: sliderEvents.filter((e) => e.dur > 100).length, over200: sliderEvents.filter((e) => e.dur > 200).length, processing: stats(sliderEvents.map((e) => e.proc)), inputDelay: stats(sliderEvents.map((e) => e.delay)) },
      frames: { ...stats(sliderFrames), over50: sliderFrames.filter((d) => d > 50).length, over33: sliderFrames.filter((d) => d > 33.4).length, fps: +(sliderFrames.length / ((tSliderEnd - 1200 - tSlider) / 1000)).toFixed(1) },
      longtasks: between(obs.longtasks, tSlider, tSliderEnd), loaf: between(obs.loaf, tSlider, tSliderEnd),
    },
    taps: taps.map(({ label, from, to }) => {
      const ev = between(obs.events, from, to);
      const frames = w.frames.filter(([t]) => t >= from && t <= from + 700).map(([, d]) => d);
      const mine = between(w.inputs, from, to, 'at');
      return {
        label,
        // The whole interaction, as INP would count it: the longest of pointerdown / pointerup / click.
        interactionMs: Math.max(0, ...ev.filter((e) => e.id).map((e) => e.dur)),
        events: ev.filter((e) => ['pointerdown', 'pointerup', 'click', 'change', 'input', 'touchstart', 'touchend'].includes(e.name)).map((e) => `${e.name} ${e.dur}ms (delay ${e.delay}, handlers ${e.proc})`),
        changeToFrameMs: mine.find((i) => i.type === 'change')?.toFrame ?? mine.find((i) => i.type === 'click')?.toFrame,
        next700ms: { ...stats(frames), over50: frames.filter((d) => d > 50).length, over33: frames.filter((d) => d > 33.4).length },
        longtasks: between(obs.longtasks, from, to), loaf: between(obs.loaf, from, to),
      };
    }),
  };
  return result;
}

const out = { when: new Date().toISOString(), runs: [] };
for (const [cpu, opts] of [[1, {}], [4, {}], [4, {}], [4, {}], [4, { scrollToTrips: true }], [6, {}]]) {
  const r = await run(cpu, opts);
  out.runs.push(r);
  const s = r.slider;
  console.log(`\ncpu ${cpu}x${opts.scrollToTrips ? ' (taps with trips in view)' : ''}: slider ${s.inputEvents} input events, ${s.distinctValues} values, ended at ${r.budgetAfterDrag}`);
  console.log(`  input -> frame: avg ${s.inputToFrameMs.avg} p50 ${s.inputToFrameMs.p50} p95 ${s.inputToFrameMs.p95} max ${s.inputToFrameMs.max} ms | Event Timing: ${s.eventTimingMs.reported} over 16 ms, p50 ${s.eventTimingMs.p50} p95 ${s.eventTimingMs.p95} max ${s.eventTimingMs.max}, >100ms ${s.eventTimingMs.over100}, handlers p50 ${s.eventTimingMs.processing.p50} max ${s.eventTimingMs.processing.max}`);
  console.log(`  frames during drag: ${s.frames.fps} fps, p95 ${s.frames.p95} worst ${s.frames.max} ms, >50ms ${s.frames.over50}, >33ms ${s.frames.over33} | long tasks ${s.longtasks.length} (max ${Math.max(0, ...s.longtasks.map((t) => t.dur))} ms)`);
  for (const t of r.taps) console.log(`  tap ${t.label}: interaction ${t.interactionMs} ms, change->frame ${t.changeToFrameMs} ms | ${t.events.join('; ')} | next 700 ms: worst frame ${t.next700ms.max}, >50ms ${t.next700ms.over50}, >33ms ${t.next700ms.over33} | long tasks ${t.longtasks.map((x) => x.dur).join(',') || 'none'}`);
}
save('interaction.json', out);
await browser.close();
