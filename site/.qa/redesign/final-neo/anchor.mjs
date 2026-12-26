import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--headless=new'] });
for (const [w, h] of [[390, 844], [360, 740], [1440, 900]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500 })).newPage();
  await p.goto('http://localhost:3240/?loader=off', { waitUntil: 'networkidle' });
  await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('link', { name: /See them/ }).click(); await p.waitForTimeout(700);
  console.log(w, await p.evaluate(() => {
    const bar = document.querySelector('header').getBoundingClientRect().bottom;
    const h2 = document.querySelector('#trips h2').getBoundingClientRect().top;
    return { barBottom: Math.round(bar), tripsHeadingTop: Math.round(h2), clear: h2 >= bar };
  }));
}
await b.close();
