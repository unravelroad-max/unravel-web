// node pages.mjs <width> <height> <name:path> ...   viewport shots at each scroll step + contact sheets
import { launch, BASE, S, sleep, sheet } from './lib.mjs';
const [w, h, ...targets] = process.argv.slice(2);
const W = +w, H = +h;
const browser = await launch();
const report = {};
for (const t of targets) {
  const [name, p] = t.split(/:(.*)/);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 800, hasTouch: W < 800, ...(process.env.RM ? { reducedMotion: 'reduce' } : {}) });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  await page.goto(BASE + p, { waitUntil: 'load' });
  await sleep(1800);
  const files = [];
  let i = 0;
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  for (let y = 0; ; y += Math.round(H * 0.9)) {
    await page.evaluate(yy => window.scrollTo({ top: yy, behavior: 'instant' }), y);
    await sleep(900);
    const f = S(`${process.env.RM ? 'rm-' : ''}${W}-${name}-${String(i).padStart(2, '0')}`);
    await page.screenshot({ path: f });
    files.push(f); i++;
    if (y + H >= total || i > 14) break;
  }
  report[name] = { total, overflow, shots: i, errs };
  await ctx.close();
  const cols = W < 500 ? 4 : W < 800 ? 3 : 2;
  const cell = W < 500 ? W : W < 800 ? 512 : 900;
  for (let k = 0, n = 0; k < files.length; k += cols * (W < 800 ? 1 : 2), n++)
    await sheet(browser, files.slice(k, k + cols * (W < 800 ? 1 : 2)), S(`sheet-${process.env.RM ? 'rm-' : ''}${W}-${name}-${n}`), cols, cell);
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
