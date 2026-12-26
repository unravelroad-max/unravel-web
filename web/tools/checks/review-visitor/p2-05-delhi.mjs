// Person 2 is in Delhi: picks "Starting from: Delhi" on the Kashmir page. What changes?
import { open, BASE, visibleText } from './lib.mjs';
const { page, shot, close } = await open('p2');
try {
  await page.goto(BASE + '/trips/kashmir-couple/', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const before = await visibleText(page, 700);
  const b = await page.getByText('Delhi', { exact: true }).first().boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(1200);
  await shot('05-kashmir-delhi');
  const after = await visibleText(page, 700);
  console.log('URL', page.url());
  console.log('BEFORE:', before); console.log('AFTER :', after);
  await page.evaluate(() => window.scrollTo(0, 780)); await page.waitForTimeout(700);
  await shot('05-kashmir-delhi-facts');
  console.log('FACTS:', await visibleText(page, 700));
  await page.locator('a:visible', { hasText: 'Get my quote' }).first().click(); await page.waitForTimeout(800);
  console.log('FORM hub checked:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('dialog[open] input[name=hub], [role=dialog] input[name=hub]')].map(e => [e.value, e.checked]))));
} catch (e) { console.log('FAILED', e.message.split('\n')[0]); }
await close();
