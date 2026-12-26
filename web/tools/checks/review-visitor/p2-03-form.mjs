// Person 2 (laptop): glances at Trips, opens Kashmir, fills the quote form, does NOT send.
import { open, BASE, visibleText } from './lib.mjs';
const { page, shot, close } = await open('p2');
let posts = 0;
page.on('request', r => { if (r.method() === 'POST') { posts++; console.log('UNEXPECTED POST', r.url()); } });
try {
  await page.goto(BASE + '/about/', { waitUntil: 'load' });
  await page.getByRole('link', { name: 'Trips', exact: true }).first().click();
  await page.waitForLoadState('load'); await page.waitForTimeout(1200);
  await shot('03-trips-index');
  console.log('TRIPS TEXT:', (await page.evaluate(() => document.querySelector('main').innerText)).replace(/\n{2,}/g, '\n').slice(0, 1800));
  await page.getByRole('link', { name: /See this trip.*Kashmir Couple/ }).first().click();
  await page.waitForLoadState('load'); await page.waitForTimeout(1200);
  await page.locator('a:visible', { hasText: 'Get my quote' }).first().click();
  await page.waitForTimeout(1000);
  await shot('03-form-step1');
  await page.getByRole('button', { name: 'Use exact dates instead' }).click();
  await page.waitForTimeout(500);
  await shot('03-form-exact-dates');
  console.log('EXACT DATES VISIBLE:', (await page.evaluate(() => (document.querySelector('dialog[open], [role=dialog]') || document.body).innerText)).replace(/\n{2,}/g, '\n').slice(0, 900));
  console.log('DATE INPUTS:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('input[type=date]')].map(e => ({ name: e.name, min: e.min, max: e.max, label: e.labels?.[0]?.innerText })))));
  const d = await page.locator('input[type=date]').all();
  if (d[0]) await d[0].fill('2027-04-10');
  if (d[1]) await d[1].fill('2027-04-15');
  await page.locator('dialog[open] label, [role=dialog] label').filter({ hasText: /^Delhi$/ }).first().click();
  await shot('03-form-step1-filled');
  await page.getByRole('button', { name: /Next: budget and contact/ }).click();
  await page.waitForTimeout(800);
  await page.locator('dialog[open] label, [role=dialog] label').filter({ hasText: '₹25–40k' }).first().click();
  await page.locator('dialog[open] label, [role=dialog] label').filter({ hasText: /^Boutique$/ }).first().click();
  await page.locator('input[name=name]').fill('Test Couple Reader');
  await page.locator('input[name=whatsapp]').fill('9000000202');
  await page.locator('textarea[name=note]').fill('First trip as a couple. Want houseboat one night. What is the total with flights?');
  await page.locator('input[name=consent]').check({ force: true });
  await page.waitForTimeout(400);
  await shot('03-form-step2-filled');
  console.log('STEP2 VISIBLE:', (await page.evaluate(() => (document.querySelector('dialog[open], [role=dialog]') || document.body).innerText)).replace(/\n{2,}/g, '\n').slice(0, 1200));
  // decides not to send: closes the form
  await page.getByRole('button', { name: 'Close the form' }).click();
  await page.waitForTimeout(600);
  await shot('03-form-closed');
  // reopens: is what she typed still there?
  await page.locator('a:visible', { hasText: 'Get my quote' }).first().click();
  await page.waitForTimeout(800);
  await shot('03-form-reopened');
  console.log('REOPENED:', (await page.evaluate(() => (document.querySelector('dialog[open], [role=dialog]') || document.body).innerText)).replace(/\n{2,}/g, '\n').slice(0, 400), '| name value:', await page.locator('input[name=name]').inputValue().catch(() => 'n/a'));
  console.log('POST requests made:', posts);
} catch (e) { console.log('FAILED:', e.message.split('\n').slice(0, 5).join(' / ')); await shot('03-fail').catch(() => {}); }
await close();
