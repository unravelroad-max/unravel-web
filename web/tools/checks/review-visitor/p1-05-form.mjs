// Person 1 fills the quote form on the Jaisalmer page. `node p1-05-form.mjs` looks only; `... send` submits ONCE.
import { open, BASE, visibleText } from './lib.mjs';
const SEND = process.argv[2] === 'send';
const { page, shot, close } = await open('p1');
const fields = () => page.evaluate(() => [...document.querySelectorAll('dialog[open] input, dialog[open] select, dialog[open] textarea, dialog[open] button, [role=dialog] input, [role=dialog] select, [role=dialog] textarea, [role=dialog] button')].filter(e => e.type !== 'hidden' && e.getBoundingClientRect().width > 1).map(e => ({ tag: e.tagName, type: e.type, name: e.name, label: (e.labels && e.labels[0] ? e.labels[0].innerText : e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').slice(0, 70), req: e.required || undefined, ph: e.placeholder || undefined, val: e.type === 'checkbox' || e.type === 'radio' ? e.checked : (e.value || undefined), opts: e.tagName === 'SELECT' ? [...e.options].map(o => o.text) : undefined })));
const fingerTap = async loc => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(350); };
try {
  const tLoad = Date.now();
  await page.goto(BASE + '/trips/jaisalmer-desert-camp/', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.getByRole('link', { name: 'Get my quote' }).first().tap();
  await page.waitForTimeout(1200);

  // impatient first try: Next with nothing chosen
  const next = page.getByRole('button', { name: /Next: budget and contact/ });
  await next.tap(); await page.waitForTimeout(700);
  await shot('05-step1-empty-next');
  console.log('AFTER EMPTY NEXT:', await visibleText(page, 900));

  await page.locator('select[name=travel_month]').selectOption({ label: 'March 2027' });
  await fingerTap(page.getByRole('button', { name: 'One more traveller' }));
  await fingerTap(page.getByRole('button', { name: 'One more traveller' }));
  await fingerTap(page.locator('dialog[open] label, [role=dialog] label').filter({ hasText: /^Jaipur$/ }).first());
  await shot('05-step1-filled');
  await next.tap(); await page.waitForTimeout(1000);
  await shot('05-step2-top');
  console.log('STEP2 FIELDS:', JSON.stringify(await fields()));
  console.log('STEP2 VISIBLE:', await visibleText(page, 2500));
  // scroll the sheet to see the rest of step 2
  await page.mouse.move(195, 500);
  await page.evaluate(() => { const d = document.querySelector('dialog[open], [role=dialog]'); const sc = [d, ...d.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) sc.scrollTop = sc.scrollHeight; });
  await page.waitForTimeout(600);
  await shot('05-step2-bottom');
  console.log('STEP2 VISIBLE (bottom):', await visibleText(page, 2500));

  if (SEND) {
    await page.evaluate(() => { const d = document.querySelector('dialog[open], [role=dialog]'); const sc = [d, ...d.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) sc.scrollTop = 0; });
    await fingerTap(page.locator('dialog[open] label, [role=dialog] label').filter({ hasText: 'Under ₹15k' }).first());
    await page.locator('dialog[open] input[name=name], [role=dialog] input[name=name]').first().fill('Test Visitor Walk');
    await page.locator('dialog[open] input[type=tel], [role=dialog] input[type=tel]').first().fill('9000000201');
    await fingerTap(page.locator('dialog[open] input[name=consent], [role=dialog] input[name=consent]').first());
    await shot('05-step2-filled');
    console.log('FILLED FIELDS:', JSON.stringify(await fields()));
    const waited = Date.now() - tLoad;
    if (waited < 4000) await page.waitForTimeout(4000 - waited);
    console.log('ms since page load at send:', Date.now() - tLoad);
    const submit = page.locator('dialog[open] button[type=submit], [role=dialog] button[type=submit]').first();
    console.log('submit label:', await submit.innerText());
    const t = Date.now();
    page.on('response', r => { if (r.request().method() === 'POST') console.log('POST', r.url(), r.status(), (Date.now() - t) + 'ms'); });
    await submit.scrollIntoViewIfNeeded();
    await submit.tap();
    await page.waitForTimeout(400);
    await shot('05-sending-0_4s');
    await page.waitForLoadState('load').catch(() => {});
    await page.waitForTimeout(3500);
    console.log('AFTER SEND url:', page.url(), (Date.now() - t) + 'ms');
    await shot('05-confirm-top');
    console.log('CONFIRM TEXT:', (await page.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, '\n').slice(0, 3500));
    console.log('CONFIRM LINKS:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('main a[href], dialog[open] a[href]')].map(a => [a.innerText.replace(/\s+/g, ' ').trim().slice(0, 50), a.getAttribute('href').slice(0, 300)]))));
    await shot('05-confirm-full', { fullPage: true });
  }
} catch (e) { console.log('FAILED:', e.message.split('\n').slice(0, 6).join(' / ')); await shot('05-fail').catch(() => {}); }
await close();
