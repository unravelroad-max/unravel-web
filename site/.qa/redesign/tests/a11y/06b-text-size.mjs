// Larger text, three real mechanisms, plus text spacing at 360:
//  1. desktop Chrome's font-size setting, through CDP Page.setFontSizes (not a CSS stand-in);
//  2. Android Chrome's text scaling, through Blink's accessibilityFontScaleFactor (--blink-settings), an emulation of the phone setting;
//  3. WCAG 1.4.12 text spacing at 360 wide.
import { chromium } from 'playwright-core';
import { launch, save, phone, desktop, SHOTS, open } from './lib.mjs';
import { STATES } from './states.mjs';
import { CHECK } from './layout-check.mjs';
import path from 'node:path';

const rows = [];
const report = (cfg, name, r) => {
  r.collisions = r.collisions.filter((c) => !/^"(Unraveled Road|All|Solo|Couple|Corporate|Call me back|Personalise)" overlaps/.test(c));
  rows.push({ config: cfg, state: name, ...r });
  console.log(`${cfg.padEnd(34)} ${name.padEnd(18)} outside:${r.outside.length} clipped:${r.clipped.length} spills:${r.spills.length} collisions:${r.collisions.length}${r.dialog ? ` dialog fits:${r.dialog.fitsViewport} innerHScroll:${r.dialog.innerHScroll}` : ''}${r.fonts ? ' fonts ' + JSON.stringify(r.fonts) : ''}`);
  for (const k of ['outside', 'clipped', 'spills', 'collisions']) for (const line of r[k].slice(0, 7)) console.log(`      ${k}: ${line}`);
};
const FONTS = () => {
  const px = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const b = [...r.getClientRects()][0]; return b ? Math.round(b.height) : null; };
  return { rootPx: getComputedStyle(document.documentElement).fontSize, leadLineBoxPx: px('#hero-title + p'), switchLabelBoxPx: px('[role=radiogroup] label span'), bodyComputed: getComputedStyle(document.querySelector('#hero-title + p') ?? document.body).fontSize };
};
const NAMES = ['home', 'solo-5000-empty', 'popup-1-who', 'popup-3-budget', 'callback-not-sent'];

// 1. desktop font-size setting
{
  const browser = await launch();
  for (const [label, view, size] of [['1440 Chrome font size 32px', desktop(), 32], ['1440 Chrome font size 24px (Very large)', desktop(), 24], ['390 Chrome font size 32px', phone(390, 844), 32]]) {
    for (const name of NAMES) {
      const page = await STATES.find((s) => s.name === name).setup(browser, view, 'valley');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8) } });
      await page.waitForTimeout(500);
      const r = await page.evaluate(CHECK);
      r.fonts = await page.evaluate(FONTS);
      await page.screenshot({ path: path.join(SHOTS, `textsize-${label.replace(/[^a-z0-9]+/gi, '-')}-${name}.png`) });
      report(label, name, r);
      await page.context().close();
    }
  }
  // 3. text spacing at 360
  const SPACING = `*{line-height:1.5 !important;letter-spacing:0.12em !important;word-spacing:0.16em !important} p{margin-bottom:2em !important}`;
  for (const w of [360, 375]) for (const name of ['home', 'solo-5000-empty', 'popup-1-who', 'popup-3-budget', 'callback-not-sent']) {
    const page = await STATES.find((s) => s.name === name).setup(browser, phone(w, 740), 'valley');
    await page.addStyleTag({ content: SPACING });
    await page.waitForTimeout(400);
    const r = await page.evaluate(CHECK);
    await page.screenshot({ path: path.join(SHOTS, `reflow-${w}-text-spacing-${name}.png`) });
    report(`${w} text-spacing`, name, r);
    await page.context().close();
  }
  await browser.close();
}

// 2. Android text scaling (emulated)
for (const scale of [1, 1.3, 2]) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: [`--blink-settings=accessibilityFontScaleFactor=${scale},textAutosizingEnabled=true`] });
  for (const w of [360, 390]) for (const name of NAMES) {
    const page = await STATES.find((s) => s.name === name).setup(browser, phone(w, w === 360 ? 740 : 844), 'valley');
    const r = await page.evaluate(CHECK);
    r.fonts = await page.evaluate(FONTS);
    await page.screenshot({ path: path.join(SHOTS, `textsize-android-scale-${scale}-${w}-${name}.png`) });
    report(`${w} Android text scale ${scale} (emulated)`, name, r);
    await page.context().close();
  }
  await browser.close();
}
save('text-size.json', rows);
