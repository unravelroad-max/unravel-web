import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
export const { chromium } = require('playwright-core');
export const BASE = 'http://127.0.0.1:8031';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const S = (n) => path.join(HERE, 'shots', n + '.png');
export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// tile PNG files into one contact sheet using the browser itself
export async function sheet(browser, files, out, cols, cellW) {
  const ctx = await browser.newContext({ viewport: { width: cols * (cellW + 8) + 8, height: 600 } });
  const p = await ctx.newPage();
  const html = `<body style="margin:8px;background:#444;display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:8px">` +
    files.map(f => `<img src="file://${encodeURI(f)}" style="width:${cellW}px;display:block">`).join('') + '</body>';
  const tmp = path.join(HERE, 'shots', '_sheet.html');
  (await import('node:fs')).writeFileSync(tmp, html);
  await p.goto('file://' + encodeURI(tmp));
  await p.waitForLoadState('load'); await sleep(300);
  await p.screenshot({ path: out, fullPage: true });
  await ctx.close();
}
