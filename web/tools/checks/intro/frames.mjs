// Frozen frames of the old intro (the Next.js site, OLD) and the new one (BASE), side by side, and a check
// that the two scenes are the same drawing: every SVG element and attribute is compared.
//   node tools/checks/intro/frames.mjs        (old site on :3240, new on :8024; one browser, closed at the end)
// Writes shots/old-<size>-<t>.png, shots/new-<size>-<t>.png and shots/sheet-<size>.png (old left, new right).
import fs from 'node:fs';
import path from 'node:path';
import { launch, HERE } from '../lib.mjs';

const OLD = process.env.OLD || 'http://127.0.0.1:3240';
const BASE = process.env.BASE || 'http://127.0.0.1:8024';
const TIMES = ['0.6', '1.6', '2.6', '3.1', '4.2'];
const SIZES = [['390x844', 390, 844], ['1440x900', 1440, 900]];
const out = (name) => path.join(HERE, 'intro', 'shots', name + '.png');

// Every element of the scene as [tag, sorted attributes]. The old SVG carried two inline styles that are
// now in intro.css; those are left out. Numbers are compared as written.
const dump = () => [...document.querySelectorAll('#ur-intro > div:first-child svg, #ur-intro > div:first-child svg *')].map((el) => [
  el.tagName,
  [...el.attributes].filter((a) => !(a.name === 'style' && (el.tagName === 'svg' || el.tagName === 'text'))).map((a) => a.name + '=' + a.value).sort().join(' '),
]);

const browser = await launch();
let bad = 0;
try {
  for (const [size, width, height] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    const pairs = [];
    for (const t of TIMES) {
      const got = {};
      for (const [which, base] of [['old', OLD], ['new', BASE]]) {
        await page.goto(`${base}/?loaderT=${t}`, { waitUntil: 'load' });
        await page.waitForSelector('#ur-intro svg #l6car[transform]');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        got[which] = await page.evaluate(dump);
        await page.screenshot({ path: out(`${which}-${size}-${t}`) });
      }
      const a = JSON.stringify(got.old), b = JSON.stringify(got.new);
      if (a !== b) {
        bad++;
        const i = got.old.findIndex((e, k) => JSON.stringify(e) !== JSON.stringify(got.new[k]));
        console.log(`FAIL scene differs at ${size} t=${t}: ${got.old.length} vs ${got.new.length} elements, first at #${i}`, got.old[i], got.new[i]);
      } else console.log(`ok   scene identical at ${size} t=${t} (${got.old.length} elements)`);
      pairs.push(t);
    }
    // the sheet, and how many pixels differ in each pair
    const data = (n) => 'data:image/png;base64,' + fs.readFileSync(out(n)).toString('base64');
    await page.goto('about:blank');
    await page.setViewportSize({ width: Math.min(width, 520) * 2 + 60, height: 800 });
    const diffs = await page.evaluate(async ({ items, w, h, cw }) => {
      document.body.style.cssText = 'margin:0;background:#fff;font:14px sans-serif';
      const res = [];
      for (const it of items) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:10px;padding:10px;align-items:flex-start';
        const imgs = [];
        for (const src of [it.old, it.new]) {
          const im = new Image(); im.src = src; await im.decode(); im.style.width = cw + 'px'; row.append(im); imgs.push(im);
        }
        const lab = document.createElement('div'); lab.textContent = 't=' + it.t; row.append(lab);
        document.body.append(row);
        const px = imgs.map((im) => { const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(im, 0, 0); return c.getImageData(0, 0, w, h).data; });
        let n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (let i = 0; i < px[0].length; i += 4) {
          if (Math.abs(px[0][i] - px[1][i]) + Math.abs(px[0][i + 1] - px[1][i + 1]) + Math.abs(px[0][i + 2] - px[1][i + 2]) > 24) {
            n++; const x = (i / 4) % w, y = Math.floor(i / 4 / w);
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
        }
        res.push({ t: it.t, percent: +(100 * n / (w * h)).toFixed(3), box: n ? [x0, y0, x1, y1] : null });
      }
      return res;
    }, { items: pairs.map((t) => ({ t, old: data(`old-${size}-${t}`), new: data(`new-${size}-${t}`) })), w: width, h: height, cw: Math.min(width, 520) });
    await page.screenshot({ path: out(`sheet-${size}`), fullPage: true });
    for (const d of diffs) console.log(`     pixels that differ at ${size} t=${d.t}: ${d.percent}%`, d.box ? 'inside x,y ' + d.box.join(',') : '');
    await ctx.close();
  }
} finally {
  await browser.close();
}
process.exit(bad ? 1 : 0);
