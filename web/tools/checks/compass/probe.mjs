// Scratch probe: prints what a snippet evaluates to on a page. Usage: node probe.mjs <path> <width> <height> <js>
import { launch, open, BASE } from '../lib.mjs';
const [url = '/trips/', width = '390', height = '844', js = 'document.title', wait = '2600'] = process.argv.slice(2);
const browser = await launch();
const { page, errors } = await open(browser, { viewport: { width: +width, height: +height } });
await page.goto(BASE + url, { waitUntil: 'networkidle' });
await page.waitForTimeout(+wait);
console.log(JSON.stringify(await page.evaluate(js), null, 1));
console.log('errors:', errors.join(' | ') || 'none', '| chrome', browser.version());
await browser.close();
