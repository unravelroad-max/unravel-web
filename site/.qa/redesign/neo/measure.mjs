import { chromium } from 'playwright-core';
import fs from 'fs';
const css = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const w of [1440, 390, 360]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.goto('http://localhost:3240/?loader=off', { waitUntil: 'networkidle' });
  if (css) await p.addStyleTag({ content: css });
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const a = document.querySelector('#trips article');
    const head = a.querySelector('div'); const cs = getComputedStyle(head);
    const price = a.querySelector('.price').parentElement;
    const kids = [...price.children].map(c => Math.round(c.getBoundingClientRect().width * 10) / 10);
    const h1 = document.querySelector('#hero-title'); const spans = [...h1.children].map(s => getComputedStyle(s).fontSize);
    const btn = document.querySelector('main a[href*="wa.me"]');
    return { card: a.getBoundingClientRect().width, content: head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), priceKids: kids, h1: getComputedStyle(h1).fontSize, spans, primaryH: btn.getBoundingClientRect().height };
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
