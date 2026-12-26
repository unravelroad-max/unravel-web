// Accessibility finding 5: what the empty part of the budget slider's track paints, read from pixels.
import { chromium } from 'playwright-core';
import { PNG } from '/home/recruitkr-server/unraveled road/site/node_modules/playwright-core/lib/utilsBundle.js';
const BASE = process.env.QA_BASE ?? 'http://localhost:3251';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await page.addInitScript(() => { localStorage.setItem('ur:prefs', JSON.stringify({ hasOnboarded: true, budget: 20000 })); sessionStorage.setItem('ur:intro', '1'); });
await page.goto(BASE + '/?loader=off&budget=20000', { waitUntil: 'networkidle' });
const b = await page.locator('#hero-budget').boundingBox();
const x = Math.round(b.x + b.width * 0.7), y0 = Math.round(b.y + b.height / 2 - 10);
const png = PNG.sync.read(await page.screenshot({ clip: { x, y: y0, width: 1, height: 20 } }));
const lum = ([r, g, bl]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
const ratio = (a, c) => { const [p, q] = [lum(a), lum(c)].sort((m, n) => n - m); return Math.round(((p + 0.05) / (q + 0.05)) * 100) / 100; };
const px = []; for (let i = 0; i < 20; i++) px.push([png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]]);
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
console.log('down through the empty track at 70% (budget 20,000):', px.map(hex).join(' '));
const panel = px[0], line = px.reduce((m, c) => (lum(c) < lum(m) ? c : m));
console.log(`outline ${hex(line)} vs panel ${hex(panel)}: ${ratio(line, panel)}:1; outline rows: ${px.filter((c) => hex(c) === hex(line)).length}px (top and bottom); inside the outline: ${hex(px[10])} (${ratio(px[10], panel)}:1 vs panel)`);
await browser.close();
