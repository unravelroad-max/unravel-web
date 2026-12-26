// Reflow and zoom: 320 px wide, 400% (320x256), 200% (720x450), text-spacing overrides (WCAG 1.4.12),
// and text enlarged to 200% by the browser's font-size setting (simulated: the site sets no root font size,
// so html{font-size:200%} is what Chrome's setting does to it).
// html and body use overflow-x: clip, so "no sideways scroll" proves nothing by itself: this looks for
// anything that sticks out of the viewport, text cut off inside a clipped box, labels that spill out of
// their control, and text that lands on other text.
import { launch, save, phone, desktop, SHOTS } from './lib.mjs';
import { STATES } from './states.mjs';
import path from 'node:path';
import { CHECK } from './layout-check.mjs';

const browser = await launch();
const SPACING = `*{line-height:1.5 !important;letter-spacing:0.12em !important;word-spacing:0.16em !important} p{margin-bottom:2em !important}`;
const CONFIGS = [
  { name: '320x568', view: phone(320, 568) },
  { name: '320x256 (400% of 1280x1024)', view: phone(320, 256) },
  { name: '720x450 (200% of 1440x900)', view: { viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 } },
  { name: '390 text-spacing', view: phone(390, 844), css: SPACING },
  { name: '320 text-spacing', view: phone(320, 568), css: SPACING },
  { name: '1440 text-spacing', view: desktop(), css: SPACING },
  { name: '390 text 200%', view: phone(390, 844), css: 'html{font-size:200% !important}' },
  { name: '360 text 150%', view: phone(360, 740), css: 'html{font-size:150% !important}' },
  { name: '1440 text 200%', view: desktop(), css: 'html{font-size:200% !important}' },
];
const NAMES = ['show-all', 'home', 'solo-5000-empty', 'corporate', 'popup-1-who', 'popup-2-city', 'popup-3-budget', 'callback-empty', 'callback-invalid', 'callback-not-sent', 'intro'];

const rows = [];
for (const cfg of CONFIGS)
  for (const name of NAMES) {
    const isPhone = cfg.view.viewport.width < 640;
    if (name === 'show-all' && !isPhone) continue;
    if (name === 'home' && isPhone) continue;
    const page = await STATES.find((s) => s.name === name).setup(browser, cfg.view, 'valley');
    if (cfg.css) {
      await page.addStyleTag({ content: cfg.css });
      await page.waitForTimeout(400);
    }
    const r = await page.evaluate(CHECK);
    r.collisions = r.collisions.filter((c) => !/^"(Unraveled Road|All|Solo|Couple|Corporate|Call me back|Personalise)" overlaps/.test(c)); // the opaque stuck bar over the page
    // how much of the screen the stuck bar takes once the page is scrolled
    if (r.headerHeight) {
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
      await page.waitForTimeout(150);
      r.stuckBar = await page.evaluate(() => {
        const h = document.querySelector('header').getBoundingClientRect();
        return { visiblePx: Math.round(Math.max(0, h.bottom)), ofViewport: Math.round((Math.max(0, h.bottom) / innerHeight) * 100) + '%' };
      });
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    }
    const tag = `${cfg.name.replace(/[^a-z0-9]+/gi, '-')}-${name}`;
    await page.screenshot({ path: path.join(SHOTS, `reflow-${tag}.png`), fullPage: !r.dialog && name !== 'intro' && cfg.view.viewport.width < 1000 });
    rows.push({ config: cfg.name, state: name, ...r });
    const bad = r.outside.length + r.clipped.length + r.spills.length + r.collisions.length;
    console.log(`${cfg.name.padEnd(30)} ${name.padEnd(18)} hscroll:${r.hscroll} outside:${r.outside.length} clipped:${r.clipped.length} spills:${r.spills.length} collisions:${r.collisions.length}${r.stuckBar ? ` stuckBar:${r.stuckBar.visiblePx}px=${r.stuckBar.ofViewport}` : ''}${r.dialog ? ` dialog fits:${r.dialog.fitsViewport} scrollsInside:${r.dialog.scrollsInside} innerHScroll:${r.dialog.innerHScroll}` : ''}`);
    if (bad) for (const k of ['outside', 'clipped', 'spills', 'collisions']) for (const line of r[k].slice(0, 6)) console.log(`      ${k}: ${line}`);
    await page.context().close();
  }
save('reflow.json', rows);
await browser.close();
