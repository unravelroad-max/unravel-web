// P1: the four steps on How it works are readable within 300 ms of coming on screen, in order 1 to 4,
// when the page is scrolled at a normal pace and when it is jumped to the middle of the steps.
// Also saves strips of frames about 100 ms apart into person/shots/ (steps-<width>-<case>.png): look at them.
// Run from web/: BASE=http://127.0.0.1:8044 node tools/checks/person/steps.mjs
// SLOW=4 slows the CPU four times (a mid-range phone).
import { launch, open, BASE, HERE } from '../lib.mjs';
import path from 'node:path';
const out = [];
const ok = (name, pass, note = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`);
const LIMIT = 300;

// Every frame: when did each step first touch the screen, and when was its title first at 50% opacity or more
// (the product of the opacity of the title and everything it sits in).
const spy = () => {
  window.__steps = null;
  const seen = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  const tick = (t) => {
    const steps = [...document.querySelectorAll('.ps-step')];
    if (steps.length) {
      const log = window.__steps || (window.__steps = steps.map(() => ({ in: null, vis: null })));
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        if (log[i].in === null && r.top < innerHeight && r.bottom > 0) log[i].in = t;
        // hidden again (the page's own script hid it to bring it in): the clock starts over
        if (seen(s.querySelector('.ps-step__title')) < 0.5) log[i].vis = null;
        else if (log[i].vis === null) log[i].vis = t;
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const read = (page) => page.evaluate(() => window.__steps);
const judge = (name, log) => {
  const waits = log.map((s) => (s.in === null ? null : Math.max(0, Math.round((s.vis ?? Infinity) - s.in))));
  ok(`${name}: every step that came on screen was readable within ${LIMIT} ms`, waits.every((w) => w === null || w < LIMIT), 'ms from on screen to 50% opacity, steps 1–4: ' + waits.map((w) => (w === null ? 'not on screen' : w)).join(', '));
  const vis = log.map((s) => s.vis);
  ok(`${name}: the steps became visible in order 1, 2, 3, 4`, vis.every((v, i) => v !== null && (i === 0 || v >= vis[i - 1])), 'at ms: ' + vis.map((v) => (v === null ? 'never' : Math.round(v))).join(', '));
};
/** Frames about 100 ms apart, joined side by side into one picture. */
async function strip(browser, page, n, file, each) {
  const shots = [];
  for (let i = 0; i < n; i++) {
    const t = Date.now();
    if (each) await each(i);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));
    await page.waitForTimeout(Math.max(0, 100 - (Date.now() - t)));
  }
  const sheet = await browser.newPage({ viewport: { width: 200 * n, height: 440 } });
  await sheet.setContent(`<body style="margin:0;display:flex;background:#888">${shots.map((s) => `<img src="data:image/jpeg;base64,${s}" style="width:196px;height:440px;object-fit:contain;margin:0 2px">`).join('')}`);
  await sheet.screenshot({ path: path.join(HERE, 'person/shots', file) });
  await sheet.close();
}

const browser = await launch();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  /* 1. Scrolled at a normal pace: 80 px every 80 ms, about 1000 px a second. */
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    if (process.env.SLOW) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
    await page.addInitScript(spy);
    await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const end = await page.evaluate(() => document.querySelector('.ps-steps').getBoundingClientRect().bottom + scrollY);
    let y = 0, framed = false;
    while (y < end) {
      await page.mouse.wheel(0, 80); y += 80;
      await page.waitForTimeout(80);
      // the strip starts when the second step is about to come on screen
      if (!framed && (await read(page))[0].in !== null && await page.evaluate(() => document.querySelectorAll('.ps-step')[1].getBoundingClientRect().top < innerHeight + 80)) {
        framed = true;
        await strip(browser, page, 10, `steps-${w}-scroll.png`, async () => { await page.mouse.wheel(0, 100); y += 100; });
      }
    }
    await page.waitForTimeout(1200);
    judge(`${w} scrolled`, await read(page));
    ok(`${w} scrolled: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  /* 2. Jumped straight to the middle of the steps, then scrolled back up to the first one. */
  {
    const { ctx, page, errors } = await open(browser, { viewport: { width: w, height: h } });
    if (process.env.SLOW) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
    await page.addInitScript(spy);
    await page.goto(BASE + '/how-it-works/', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const r = document.querySelector('.ps-steps').getBoundingClientRect(); scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2); });
    await strip(browser, page, 8, `steps-${w}-jump.png`);
    await page.waitForTimeout(800);
    const top = await page.evaluate(() => document.querySelector('.ps-steps').getBoundingClientRect().top + scrollY - 200);
    for (let y = await page.evaluate(() => scrollY); y > top; y -= 80) { await page.mouse.wheel(0, -80); await page.waitForTimeout(80); }
    await page.waitForTimeout(600);
    judge(`${w} jumped to the middle`, await read(page));
    ok(`${w} jumped: nothing left waiting`, await page.evaluate(() => document.querySelectorAll('.ps-step.ps-wait').length) === 0);
    ok(`${w} jumped: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
}
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
