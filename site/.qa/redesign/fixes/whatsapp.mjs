// Task 5: the href of every WhatsApp link on the page.
//   node .qa/redesign/fixes/whatsapp.mjs                    build without NEXT_PUBLIC_WHATSAPP_NUMBER: no link may carry a number
//   NUMBER=915550000000 QA_BASE=... node .qa/redesign/fixes/whatsapp.mjs   a server built or run with that test value
import path from 'node:path';
import { BASE, DESKTOP, OUT, finish, launch, note, phone, returning } from './lib.mjs';

const NUMBER = process.env.NUMBER ?? '';
const browser = await launch();
const want = `https://wa.me/${NUMBER}?text=`;
const links = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp"]')].map((a) => ({
      where: a.closest('dialog') ? 'call-back dialog' : a.closest('article') ? `card: ${a.closest('article').querySelector('h3')?.textContent.trim()}` : a.closest('section')?.id || a.closest('section')?.getAttribute('aria-labelledby') || (a.closest('footer') ? 'footer' : a.className.includes('fixed') ? 'floating button' : 'page'),
      name: (a.getAttribute('aria-label') || a.textContent).replace(/\s+/g, ' ').trim(),
      href: a.href,
    })),
  );
const check = (tag, where, list) => {
  const wrong = list.filter((l) => !l.href.startsWith(want) || l.href.includes('910000000000') || !new URL(l.href).searchParams.get('text')?.startsWith('Hi Unraveled Road'));
  note(list.length > 0 && wrong.length === 0, `${tag} ${where}: ${list.length} WhatsApp links, ${wrong.length} not starting "${want}" with the prefilled text${wrong.length ? `: ${wrong.map((l) => l.href.slice(0, 40)).join(', ')}` : ''}`);
  return list;
};

for (const [tag, view] of [['390', phone()], ['1440', DESKTOP]]) {
  const context = await browser.newContext(view);
  await context.addInitScript(...returning());
  const page = await context.newPage();
  await page.goto(`${BASE}/?loader=off`);
  await page.waitForTimeout(500);
  if (tag === '390') await page.getByRole('button', { name: /Show all/ }).click().catch(() => {});
  const all = check(tag, 'page, all 12 trips', await links(page));
  if (tag === '390') {
    const by = {};
    for (const l of all) by[l.where.replace(/^card: .*/, 'trip cards')] = (by[l.where.replace(/^card: .*/, 'trip cards')] ?? 0) + 1;
    console.log(`     where they are: ${JSON.stringify(by)}`);
    console.log(`     first href: ${all[0].href.slice(0, 110)}…`);
    console.log(`     its text: ${JSON.stringify(new URL(all[0].href).searchParams.get('text'))}`);
  }
  // The empty state whose button is a WhatsApp link (a budget the slider cannot raise far enough is not reachable with
  // today's data, so this is the ordinary empty state), and the call-back dialog's link after a request was not sent.
  await page.goto(`${BASE}/?loader=off&for=corporate&from=mumbai&budget=20000`);
  await page.waitForTimeout(500);
  check(tag, 'corporate from Mumbai at 20000', await links(page));
  await page.locator('header').getByRole('button', { name: 'Call me back', exact: true }).click();
  await page.fill('dialog[open] input[name="name"]', 'Asha Rao');
  await page.fill('dialog[open] input[name="phone"]', '9876543210');
  await page.route('**/api/callback', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"error":"not_configured"}' }));
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.waitForSelector('dialog[open] [role="alert"] a');
  const inDialog = (await links(page)).filter((l) => l.where === 'call-back dialog');
  check(tag, 'call-back dialog, not sent', inDialog);
  await page.keyboard.press('Escape');

  const marker = await page.evaluate(() => ({
    floating: document.querySelector('a.fixed[href*="wa.me"]')?.getAttribute('aria-label'),
    ring: !!document.querySelector('a.fixed[href*="wa.me"] span[aria-hidden="true"]'),
    hero: [...document.querySelectorAll('main p')].find((p) => /WhatsApp number/i.test(p.textContent))?.textContent ?? null,
  }));
  note(NUMBER ? !marker.ring && marker.hero === null && marker.floating === 'Plan on WhatsApp' : marker.ring && !!marker.hero, `${tag} placeholder marker: floating button "${marker.floating}", dashed ring ${marker.ring ? 'shown' : 'not shown'}, hero note ${marker.hero ? `"${marker.hero}"` : 'not shown'}`);
  if (tag === '390') await page.screenshot({ path: path.join(OUT, `whatsapp-390-${NUMBER ? 'number-set' : 'no-number'}.png`) });
  await context.close();
}
await finish(browser);
