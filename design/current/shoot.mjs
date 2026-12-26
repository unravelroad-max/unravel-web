// Screenshots of the live Coming Soon page, for the redesign record.
// Run: node design/current/shoot.mjs   (from the project root)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');
const out = decodeURIComponent(new URL('./', import.meta.url).pathname);

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const facts = {};
for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('https://unraveledroad.com/', { waitUntil: 'networkidle', timeout: 45000 });
  await page.screenshot({ path: `${out}live-${name}.png`, fullPage: true });
  facts[name] = await page.evaluate(() => ({
    title: document.title,
    h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim()),
    h1Font: document.querySelector('h1') ? getComputedStyle(document.querySelector('h1')).fontFamily : null,
    bodyFont: getComputedStyle(document.body).fontFamily,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    links: [...document.querySelectorAll('a[href]')].map((a) => [a.textContent.trim().slice(0, 60), a.getAttribute('href')]),
    forms: [...document.querySelectorAll('form')].map((f) => ({
      action: f.getAttribute('action'),
      method: f.getAttribute('method'),
      fields: [...f.querySelectorAll('input,select,textarea,button')].map((i) => `${i.tagName.toLowerCase()}:${i.type || ''}:${i.name || ''}`),
    })),
    text: document.body.innerText.slice(0, 3000),
    sidewaysScroll: document.documentElement.scrollWidth - window.innerWidth,
  }));
  facts[name].consoleErrors = errors;
  await page.close();
}
await browser.close();
writeFileSync(`${out}live-facts.json`, JSON.stringify(facts, null, 2));
console.log(JSON.stringify(facts.phone, null, 2));
console.log('desktop sidewaysScroll:', facts.desktop.sidewaysScroll, 'errors:', facts.desktop.consoleErrors.length);
