// Person 1: opens the form, presses the phone's Back. Also: 11 travellers.
import { open, BASE, visibleText } from './lib.mjs';
const { page, shot, close } = await open('p1');
try {
  await page.goto(BASE + '/trips/', { waitUntil: 'load' });
  await page.goto(BASE + '/trips/jaisalmer-desert-camp/', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await page.getByRole('link', { name: 'Get my quote' }).first().tap();
  await page.waitForTimeout(1000);
  const pax = page.locator('input[name=pax]');
  await pax.fill('11'); await pax.blur(); await page.waitForTimeout(500);
  await shot('07-pax-11');
  console.log('PAX 11 note:', (await page.evaluate(() => (document.querySelector('dialog[open], [role=dialog]')).innerText)).replace(/\n+/g, ' | ').slice(250, 700));
  await page.goBack(); await page.waitForTimeout(900);
  const open1 = await page.evaluate(() => !!document.querySelector('dialog[open]'));
  console.log('after Back: url', page.url(), 'form still open:', open1);
  await shot('07-after-back');
} catch (e) { console.log('FAILED', e.message.split('\n')[0]); }
await close();
