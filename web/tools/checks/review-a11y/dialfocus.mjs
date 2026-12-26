import { launch, BASE, OUT } from './lib.mjs';
import path from 'node:path';
const browser = await launch();
try {
  for (const [label, opts] of [['normal-motion', {}], ['normal-reduced', { reducedMotion: 'reduce' }], ['forced-reduced', { forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' }]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
    const page = await ctx.newPage();
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(2500);
    for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(150); }
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ focus: document.activeElement.dataset.cpAim, fv: document.activeElement.matches(':focus-visible'), marks: [...document.querySelectorAll('.cp-dial [data-cp-mark]')].map((m) => { const h = getComputedStyle(m.querySelector('.cp-mark__halo')); return m.dataset.cpMark.slice(0, 5) + ' class="' + m.getAttribute('class') + '" halo op=' + h.opacity + ' stroke=' + h.stroke + ' w=' + h.strokeWidth; }), scrollY, read: document.querySelector('.cp-read__n').textContent, aim: document.querySelector('.cp-row.is-aim')?.id }));
    console.log(label, JSON.stringify(st, null, 1));
    await page.locator('.cp-dial').screenshot({ path: path.join(OUT, `dialfocus-${label}.png`) });
    await ctx.close();
  }
} finally { await browser.close(); }
