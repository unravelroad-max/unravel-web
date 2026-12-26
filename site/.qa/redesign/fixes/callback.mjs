// Tasks 3 and 4 and the audit's finding 3: the call-back form.
//   node .qa/redesign/fixes/callback.mjs            server without CALLBACK_WEBHOOK_URL: the real "not sent" path
//   STUB=3253 node .qa/redesign/fixes/callback.mjs  server started with CALLBACK_WEBHOOK_URL=http://127.0.0.1:3253/lead:
//                                                   this script is the stub webhook, started and stopped here
// The name and number typed are made up, and are masked wherever a body is printed.
import http from 'node:http';
import path from 'node:path';
import { BASE, DESKTOP, OUT, finish, launch, note, phone, returning } from './lib.mjs';

const NAME = 'Asha Rao';
const PHONE = '9876543210';
const QUERY = '/?loader=off&for=corporate&from=mumbai&budget=20000';
const mask = (body) => ({ ...body, name: typeof body.name === 'string' ? `(${body.name.length} letters)` : body.name, phone: typeof body.phone === 'string' ? body.phone.replace(/\d(?=\d{2})/g, 'x') : body.phone });

const browser = await launch();
async function open(view, url = '/?loader=off', theme) {
  const context = await browser.newContext(view);
  await context.addInitScript(...returning());
  if (theme) {
    await context.addInitScript((t) => {
      const set = () => document.documentElement && document.documentElement.getAttribute('data-theme') !== t && document.documentElement.setAttribute('data-theme', t);
      set();
      new MutationObserver(set).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-theme'] });
    }, theme);
  }
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.bodies = [];
  page.on('request', (r) => r.url().endsWith('/api/callback') && page.bodies.push(r.postDataJSON()));
  await page.goto(BASE + url);
  await page.waitForTimeout(500);
  return page;
}
const fromTopBar = async (page) => {
  await page.locator('header').getByRole('button', { name: 'Call me back', exact: true }).click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.waitForTimeout(350);
};
const form = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const f = (n) => d.querySelector(`input[name="${n}"]`);
    return {
      name: f('name')?.getAttribute('aria-invalid'),
      phone: f('phone')?.getAttribute('aria-invalid'),
      nameError: !!d.querySelector('[id$="-name-error"]'),
      phoneHelp: d.querySelector('[id$="-phone-help"]')?.textContent,
      submit: d.querySelector('button[type="submit"]')?.textContent.trim() ?? null,
      consent: /By sending this, you ask us to call you on this number\./.test(d.textContent),
      alert: d.querySelector('[role="alert"]')?.textContent.trim().slice(0, 60) ?? null,
      sent: /Request sent/.test(d.textContent),
      status: d.querySelector('form [role="status"]')?.textContent ?? null,
    };
  });
const shot = (page, name) => page.locator('dialog[open]').screenshot({ path: path.join(OUT, `${name}.png`) });

if (!process.env.STUB) {
  // ---- task 3: a field's error clears as soon as that field is corrected ----
  for (const [tag, view] of [['390', phone()], ['1440', DESKTOP]]) {
    const page = await open(view);
    await fromTopBar(page);
    const empty = await form(page);
    note(empty.consent && empty.submit === 'Call me back', `${tag}: empty form shows the send button and the "By sending this" line`);
    await page.fill('input[name="name"]', 'A1');
    await page.fill('input[name="phone"]', '12345');
    await page.locator('dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(200);
    const bad = await form(page);
    note(bad.name === 'true' && bad.phone === 'true' && bad.nameError && /Enter a 10-digit/.test(bad.phoneHelp), `${tag}: a bad name and number, submitted: both fields are marked wrong`);
    if (tag === '390') await shot(page, 'callback-390-1-both-wrong');
    note(page.bodies.length === 0, `${tag}: nothing was sent for a form with errors (${page.bodies.length} requests)`);

    await page.fill('input[name="name"]', 'A');
    const still = await form(page);
    note(still.name === 'true' && still.nameError, `${tag}: a name that is still wrong keeps its error while it is typed`);
    await page.fill('input[name="name"]', NAME);
    const nameOk = await form(page);
    note(nameOk.name === 'false' && !nameOk.nameError && nameOk.phone === 'true' && /Enter a 10-digit/.test(nameOk.phoneHelp), `${tag}: name corrected: its error is gone, the number keeps its own`);
    if (tag === '390') await shot(page, 'callback-390-2-name-corrected');
    await page.fill('input[name="phone"]', PHONE);
    const bothOk = await form(page);
    note(bothOk.phone === 'false' && /Indian mobile, 10 digits\./.test(bothOk.phoneHelp), `${tag}: number corrected: its error is gone and the hint is back ("${bothOk.phoneHelp}")`);
    if (tag === '390') await shot(page, 'callback-390-3-both-corrected');

    // the chip's keyboard focus ring (spec 15.4)
    await page.locator('dialog[open] input[name="phone"]').focus();
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const radio = document.activeElement;
      const chip = radio.nextElementSibling;
      const root = getComputedStyle(document.documentElement);
      const cs = getComputedStyle(chip);
      return { on: radio.type === 'radio', width: cs.outlineWidth, offset: cs.outlineOffset, style: cs.outlineStyle, tokenWidth: root.getPropertyValue('--ring-width').trim(), tokenOffset: root.getPropertyValue('--ring-offset').trim() };
    });
    note(ring.on && ring.style === 'solid' && ring.width === ring.tokenWidth && ring.offset === ring.tokenOffset, `${tag}: chip focus ring is ${ring.width} at ${ring.offset} offset (tokens --ring-width ${ring.tokenWidth || 'not set'}, --ring-offset ${ring.tokenOffset || 'not set'})`);
    if (tag === '390') await shot(page, 'callback-390-4-chip-focus');

    // ---- the real "not sent" path: no webhook on this machine, the API answers 503 ----
    const [response] = await Promise.all([page.waitForResponse('**/api/callback'), page.locator('dialog[open] button[type="submit"]').click()]);
    await page.waitForSelector('dialog[open] [role="alert"]');
    const notSent = await form(page);
    note(response.status() === 503 && /not sent/.test(notSent.alert) && !notSent.sent, `${tag}: the API answered ${response.status()} and the form says "${notSent.alert}"; it does not say sent`);
    note(notSent.submit === null && !notSent.consent, `${tag}: with no send button, the "By sending this" line is gone too (button ${notSent.submit === null ? 'absent' : 'present'}, line ${notSent.consent ? 'present' : 'absent'})`);
    if (tag === '390') await shot(page, 'callback-390-5-not-sent');
    note(page.errors.length === 0, `${tag}: ${page.errors.length} page errors`);
    await page.context().close();
  }

  // ---- task 4: what the form sends, from the top bar and from a trip card ----
  {
    const page = await open(phone(), QUERY);
    await fromTopBar(page);
    await page.fill('input[name="name"]', NAME);
    await page.fill('input[name="phone"]', PHONE);
    await page.locator('dialog[open] input[name="time"][value="evening"]').check({ force: true });
    await Promise.all([page.waitForResponse('**/api/callback'), page.locator('dialog[open] button[type="submit"]').click()]);
    const top = page.bodies.at(-1);
    console.log('     body sent from the top bar:', JSON.stringify(mask(top)));
    note(top.name === NAME && top.phone === PHONE && top.time === 'evening' && !('tripId' in top) && JSON.stringify(top.context) === JSON.stringify({ travellerType: 'corporate', cityId: 'mumbai', budget: 20000 }), 'top bar: the body carries name, phone, time and context { corporate, mumbai, 20000 }, and no trip');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    const card = page.locator('#trips article').first();
    const title = (await card.locator('h3').textContent()).trim();
    await card.getByRole('button', { name: /Call me back/ }).click();
    await page.waitForSelector('dialog[open] input[name="name"]');
    await page.fill('input[name="name"]', NAME);
    await page.fill('input[name="phone"]', PHONE);
    await Promise.all([page.waitForResponse('**/api/callback'), page.locator('dialog[open] button[type="submit"]').click()]);
    const fromCard = page.bodies.at(-1);
    console.log(`     body sent from the card "${title}":`, JSON.stringify(mask(fromCard)));
    note(typeof fromCard.tripId === 'string' && fromCard.time === 'anytime' && JSON.stringify(fromCard.context) === JSON.stringify({ travellerType: 'corporate', cityId: 'mumbai', budget: 20000 }), `trip card: the body carries tripId "${fromCard.tripId}" and the same context`);
    await page.context().close();
  }

  // ---- audit finding 3: "Sending…" is readable and announced. The request is held for 4 s. ----
  const contrast = async (page, opacity) => {
    const button = page.locator('dialog[open] button[type="submit"]');
    if (opacity) await button.evaluate((el, o) => el.style.setProperty('opacity', o, 'important'), opacity);
    await page.mouse.move(5, 5); // off the button: no hover colour
    await page.waitForTimeout(250);
    const png = await button.screenshot();
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // Inside the 2 px outline (the picture is at 2x): the fill is the commonest colour, the label and icon the darkest.
      const inset = 12;
      const { data } = ctx.getImageData(inset, inset, img.width - 2 * inset, img.height - 2 * inset);
      const lum = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const count = new Map();
      for (let i = 0; i < data.length; i += 4) count.set(`${data[i]},${data[i + 1]},${data[i + 2]}`, (count.get(`${data[i]},${data[i + 1]},${data[i + 2]}`) ?? 0) + 1);
      const colours = [...count].map(([k, n]) => ({ rgb: k.split(',').map(Number), n }));
      const fill = colours.reduce((a, b) => (b.n > a.n ? b : a));
      // The glyphs' solid core: the darkest colour that covers at least 40 pixels, so one stray edge pixel is not it.
      const ink = colours.filter((x) => x.n >= 40).reduce((a, b) => (lum(...b.rgb) < lum(...a.rgb) ? b : a));
      const [l1, l2] = [lum(...fill.rgb), lum(...ink.rgb)].sort((a, b) => b - a);
      const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
      return { ink: hex(ink.rgb), fill: hex(fill.rgb), ratio: Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100 };
    }, png.toString('base64'));
  };
  for (const [tag, view] of [['390', phone()], ['1440', DESKTOP]]) {
    for (const theme of ['valley', 'mist', 'dusk']) {
      const page = await open(view, '/?loader=off', theme === 'valley' ? undefined : theme);
      await page.route('**/api/callback', async (route) => {
        await new Promise((r) => setTimeout(r, 4000));
        await route.continue().catch(() => {});
      });
      await fromTopBar(page);
      await page.fill('input[name="name"]', NAME);
      await page.fill('input[name="phone"]', PHONE);
      const idle = await form(page);
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForTimeout(300);
      const sending = await form(page);
      const now = await contrast(page);
      if (tag === '390') await shot(page, `callback-390-sending-${theme}`);
      const old = await contrast(page, '0.55');
      note(now.ratio >= 3, `${tag} ${theme}: "Sending…" label and icon ${now.ink} on ${now.fill} = ${now.ratio}:1 (the same pixels at the old 55%: ${old.ink} on ${old.fill} = ${old.ratio}:1)`);
      if (theme === 'valley') {
        const live = await page.evaluate(() => {
          const el = document.querySelector('dialog[open] form [role="status"]');
          const r = el.getBoundingClientRect();
          return { size: `${Math.round(r.width)}x${Math.round(r.height)}`, button: document.querySelector('dialog[open] button[type="submit"]').getAttribute('aria-disabled') };
        });
        note(idle.status === '' && sending.status === 'Sending your request' && sending.submit === 'Sending…', `${tag}: the status element holds "${idle.status}" before and "${sending.status}" while sending (drawn ${live.size}, button aria-disabled=${live.button})`);
        await page.waitForSelector('dialog[open] [role="alert"]', { timeout: 10000 });
        const after = await form(page);
        note(after.status === '', `${tag}: the status element is empty again when the answer has come ("${after.status}")`);
      }
      await page.context().close();
    }
  }
} else {
  // ---- the success path, through a stub webhook that this script starts and stops ----
  const got = [];
  let answer = 200;
  const stub = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      got.push({ method: req.method, type: req.headers['content-type'], body: JSON.parse(raw || 'null') });
      res.writeHead(answer).end();
    });
  });
  await new Promise((r) => stub.listen(Number(process.env.STUB), '127.0.0.1', r));

  const page = await open(phone(), QUERY);
  const send = async (openIt) => {
    await openIt();
    await page.fill('input[name="name"]', `  ${NAME} `);
    await page.fill('input[name="phone"]', `+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`);
    const [response] = await Promise.all([page.waitForResponse('**/api/callback'), page.locator('dialog[open] button[type="submit"]').click()]);
    await page.waitForTimeout(300);
    return response;
  };

  let response = await send(() => fromTopBar(page));
  let state = await form(page);
  let p = got.at(-1).body;
  console.log('     webhook received (top bar):', JSON.stringify(mask(p)));
  note(response.status() === 200 && state.sent, `top bar: the stub accepted, the API answered ${response.status()}, the form says "Request sent"`);
  note(p.name === NAME && p.phone === `+91${PHONE}` && p.travellerType === 'corporate' && p.cityId === 'mumbai' && p.budget === 20000 && p.tripId === null && p.tripTitle === null, 'top bar: the webhook payload carries the cleaned lead, travellerType corporate, cityId mumbai, budget 20000, and no trip');
  await shot(page, 'callback-390-sent');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  const card = page.locator('#trips article').first();
  response = await send(async () => {
    await card.getByRole('button', { name: /Call me back/ }).click();
    await page.waitForSelector('dialog[open] input[name="name"]');
  });
  p = got.at(-1).body;
  console.log('     webhook received (trip card):', JSON.stringify(mask(p)));
  note(response.status() === 200 && typeof p.tripId === 'string' && typeof p.tripTitle === 'string' && p.travellerType === 'corporate' && p.cityId === 'mumbai' && p.budget === 20000, `trip card: the payload carries tripId "${p.tripId}", its title, and the same three choices`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // A choice that is not ours, posted by hand: the lead still arrives, the value does not.
  const byHand = await page.evaluate(async ([name, phone]) => {
    const r = await fetch('/api/callback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone, time: 'morning', context: { travellerType: 'family of five', cityId: '=HYPERLINK("http://x.in")', budget: '20000' } }) });
    return r.status;
  }, [NAME, PHONE]);
  p = got.at(-1).body;
  console.log('     webhook received (posted by hand, unknown choices):', JSON.stringify(mask(p)));
  note(byHand === 200 && p.travellerType === null && p.cityId === null && p.budget === null && !JSON.stringify(p).includes('HYPERLINK'), 'posted by hand with unknown choices: delivered, with travellerType, cityId and budget all null');

  // The webhook refuses: the form must not say sent.
  answer = 500;
  response = await send(() => fromTopBar(page));
  state = await form(page);
  note(response.status() === 502 && !state.sent && /not sent/.test(state.alert) && state.submit === 'Try again' && state.consent, `webhook answers 500: the API answered ${response.status()}, the form says "${state.alert}", offers "${state.submit}" and keeps the "By sending this" line`);
  await shot(page, 'callback-390-failed');
  note(page.errors.length === 0, `${page.errors.length} page errors`);
  await page.context().close();
  await new Promise((r) => stub.close(r));
}

await finish(browser);
