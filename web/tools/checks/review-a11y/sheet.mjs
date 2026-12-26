// Keyboard: the header menu at phone width, the quote sheet (both steps, errors, Esc, focus return, trap), chips.
// The endpoint is mocked: nothing is sent.
import { launch, ctxPage, BASE } from './lib.mjs';
const browser = await launch();
const A = () => { const e = document.activeElement; if (!e) return 'null'; return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.name ? '[name=' + e.name + ']' : '') + (e.value && e.type === 'radio' ? '=' + e.value : '') + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"'; };
const log = (...a) => console.log(...a);
async function ax(page, sel) { // accessible name/role/description/state from Chrome's tree
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
  if (!nodeId) return sel + ' NOT FOUND';
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  const n = nodes[0]; await cdp.detach();
  const props = Object.fromEntries((n.properties || []).map((p) => [p.name, p.value.value ?? (p.value.relatedNodes || []).map((r) => r.text).join('|')]));
  return `${sel} => role=${n.role?.value} name="${n.name?.value}" desc="${n.description?.value || ''}" ignored=${n.ignored} ${JSON.stringify(props)}`;
}
try {
  for (const [width, motion] of [[390, 'no-preference'], [1440, 'no-preference'], [390, 'reduce']]) {
    log(`\n######## width ${width}, motion ${motion}`);
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: motion });
    await page.route('**/api/lead.php*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2612-TEST', wa_url: 'https://wa.me/919509155179?text=x' }) }));
    await page.goto(BASE + '/?loader=off', { waitUntil: 'load' });
    await page.waitForTimeout(1200);

    if (width === 390) {
      log('--- menu');
      await page.focus('[data-menu-toggle]');
      log(await ax(page, '[data-menu-toggle]'));
      log('nav links focusable while closed:', await page.evaluate(() => [...document.querySelectorAll('#ur-nav a')].filter((a) => a.offsetParent !== null).length));
      await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      log('after Enter:', await ax(page, '[data-menu-toggle]'));
      const order = [];
      for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(A)); }
      log('tab order after open:', order.join(' > '));
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      log('after Esc: focus', await page.evaluate(A), '| expanded', await page.getAttribute('[data-menu-toggle]', 'aria-expanded'));
      await page.focus('[data-menu-toggle]'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
      log('Space opens:', await page.getAttribute('[data-menu-toggle]', 'aria-expanded'));
      await page.keyboard.press('Space'); await page.waitForTimeout(300);
      log(await ax(page, '#ur-nav'));
    }

    log('--- sheet: open from the hero button with Enter');
    await page.focus('.rd-hero [data-quote-open]');
    await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    log('open?', await page.evaluate(() => document.querySelector('#quote').matches(':modal')), '| focus:', await page.evaluate(A));
    log(await ax(page, '#quote'));
    log(await ax(page, '#quote [data-sheet-close]'));
    log('background inert (elementsFromPoint outside dialog blocked)? header focusable:', await page.evaluate(() => { const a = document.querySelector('.ur-header a'); a.focus(); return document.activeElement === a; }));
    await page.evaluate(() => document.querySelector('[data-sheet-title]').focus());
    const stops = [];
    for (let i = 0; i < 22; i++) { await page.keyboard.press('Tab'); const s = await page.evaluate(A); stops.push(s); if (i > 3 && s === stops[0]) break; }
    log('step 1 tab cycle (' + stops.length + '):\n   ' + stops.join('\n   '));
    log('focus stayed inside dialog:', await page.evaluate(() => document.querySelector('#quote').contains(document.activeElement) || document.activeElement === document.body));

    log('--- step 1 errors');
    await page.focus('#quote-form [data-form-next]'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    log('focus after empty Next:', await page.evaluate(A));
    log('alert:', await page.evaluate(() => { const a = document.querySelector('#quote-form [data-form-alert]'); return { hidden: a.hidden, role: a.getAttribute('role'), text: a.innerText.replace(/\s+/g, ' ') }; }));
    log(await ax(page, '#quote-form-month'));
    log(await ax(page, '#quote-form [name=hub][value=jaipur]'));
    log(await ax(page, '#quote-form fieldset[data-field=hub]'));
    log(await ax(page, '#quote-form-pax'));
    log(await ax(page, '#quote-form [data-pax="-1"]'));
    log(await ax(page, '#quote-form [data-when-toggle]'));
    log(await ax(page, '#quote-form-trip'));
    // fix by keyboard only
    await page.focus('#quote-form-month'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
    log('month after ArrowDown:', await page.inputValue('#quote-form-month'), '| invalid cleared:', await page.getAttribute('#quote-form-month', 'aria-invalid'));
    await page.focus('#quote-form [name=hub][value=jaipur]');
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
    log('hub chips: ArrowRight from Jaipur (unchecked) ->', await page.evaluate(A), '| checked:', await page.evaluate(() => document.querySelector('#quote-form [name=hub]:checked')?.value));
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
    log('ArrowRight again ->', await page.evaluate(() => document.querySelector('#quote-form [name=hub]:checked')?.value));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150);
    log('ArrowLeft ->', await page.evaluate(() => document.querySelector('#quote-form [name=hub]:checked')?.value));
    // pax stepper
    await page.focus('#quote-form [data-pax="1"]');
    for (let i = 0; i < 9; i++) await page.keyboard.press('Enter');
    log('pax after 9x +:', await page.inputValue('#quote-form-pax'), '| note shown:', await page.evaluate(() => { const n = document.querySelector('#quote-form [data-pax-note]'); return getComputedStyle(n).display + ' live=' + n.getAttribute('aria-live'); }));
    await page.focus('#quote-form [data-when-toggle]'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    log('dates toggle:', await page.evaluate(() => document.querySelector('#quote-form [data-when-toggle]').textContent), '| focus:', await page.evaluate(A));
    log(await ax(page, '#quote-form-from'));
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    await page.focus('#quote-form [data-form-next]'); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    log('--- step 2: focus after Next:', await page.evaluate(A));
    log(await ax(page, '#quote-form fieldset[data-step="2"]'));
    const stops2 = [];
    for (let i = 0; i < 22; i++) { await page.keyboard.press('Tab'); const s = await page.evaluate(A); stops2.push(s); if (i > 3 && s === stops2[0]) break; }
    log('step 2 tab cycle (' + stops2.length + '):\n   ' + stops2.join('\n   '));
    await page.focus('#quote-form [data-form-send]'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    log('step 2 errors: focus', await page.evaluate(A));
    log('alert:', await page.evaluate(() => document.querySelector('#quote-form [data-form-alert]').innerText.replace(/\s+/g, ' ')));
    log(await ax(page, '#quote-form [name=budget_band][value=lt15]'));
    log(await ax(page, '#quote-form fieldset[data-field=budget_band]'));
    log(await ax(page, '#quote-form-name'));
    log(await ax(page, '#quote-form-wa'));
    log(await ax(page, '#quote-form [name=consent]'));
    log(await ax(page, '#quote-form [name=stay_category][value="3star"]'));
    log('--- Back');
    await page.focus('#quote-form [data-form-back]'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
    log('focus after Back:', await page.evaluate(A));
    log('--- Esc closes');
    await page.keyboard.press('Escape'); await page.waitForTimeout(900);
    log('open?', await page.evaluate(() => document.querySelector('#quote').open), '| focus returned to:', await page.evaluate(A));

    log('--- reopen, complete, send (mocked)');
    await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    log('answers kept: month', await page.inputValue('#quote-form-month'), 'pax', await page.inputValue('#quote-form-pax'));
    await page.focus('#quote-form [data-form-next]'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
    await page.focus('#quote-form [name=budget_band][value=lt15]'); await page.keyboard.press('Space');
    await page.fill('#quote-form-name', 'Test Person'); await page.fill('#quote-form-wa', '9000000001');
    await page.focus('#quote-form [name=consent]'); await page.keyboard.press('Space');
    await page.focus('#quote-form [data-form-send]'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    log('done: focus', await page.evaluate(A));
    log(await ax(page, '[data-form-done="quote-form"]'));
    log('title now:', await page.textContent('[data-sheet-title]'));
    const stops3 = [];
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); const s = await page.evaluate(A); stops3.push(s); if (i > 1 && s === stops3[0]) break; }
    log('done-state tab cycle:\n   ' + stops3.join('\n   '));
    await page.focus('[data-sheet-close]'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    log('closed by button: open?', await page.evaluate(() => document.querySelector('#quote').open), '| focus:', await page.evaluate(A));

    log('--- open from header CTA and (phone) the bottom bar');
    await page.focus('.ur-header__cta'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    log('header CTA opens:', await page.evaluate(() => document.querySelector('#quote').open), 'title:', await page.textContent('[data-sheet-title]'), '| focus', await page.evaluate(A));
    await page.keyboard.press('Escape'); await page.waitForTimeout(900);
    log('focus back:', await page.evaluate(A));

    log('--- failure states (mock 500 and 429)');
    await page.unroute('**/api/lead.php*');
    await page.route('**/api/lead.php*', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
    await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' }); await page.waitForTimeout(3200);
    await page.selectOption('#custom-month', { index: 1 }); await page.check('#custom [name=hub][value=delhi]', { force: true });
    await page.click('#custom [data-form-next]'); await page.waitForTimeout(500);
    await page.check('#custom [name=budget_band][value=lt15]', { force: true }); await page.fill('#custom-name', 'Test Person'); await page.fill('#custom-wa', '9000000001'); await page.check('#custom [name=consent]');
    await page.focus('#custom [data-form-send]'); await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
    log('after failed send: focus', await page.evaluate(A));
    log('alert:', await page.evaluate(() => { const a = document.querySelector('#custom [data-form-alert]'); return a.innerText.replace(/\s+/g, ' ') + ' | buttons: ' + [...a.querySelectorAll('a,button')].map((b) => b.tagName + ':' + b.textContent.trim()).join(', '); }));
    log(await ax(page, '#custom [data-form-alert]'));
    log(await ax(page, '#custom [data-form-send]'));
    await ctx.close();
  }
} finally { await browser.close(); }
