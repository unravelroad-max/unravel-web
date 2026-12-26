// Keyboard on the compass pages, the home filter chips, the skip link and the in-page forms. Nothing is sent.
import { launch, ctxPage, BASE } from './lib.mjs';
const browser = await launch();
const A = () => { const e = document.activeElement; if (!e) return 'null'; return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.name ? '[name=' + e.name + ']' : '') + (e.value && /radio|checkbox/.test(e.type) ? '=' + e.value : '') + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"'; };
const log = (...a) => console.log(...a);
async function axAll(page, sel) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: sel });
  const out = [];
  for (const nodeId of nodeIds) {
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const n = nodes[0]; const props = Object.fromEntries((n.properties || []).map((p) => [p.name, p.value.value]));
    out.push(`role=${n.role?.value} name="${n.name?.value}" ignored=${n.ignored} focusable=${props.focusable} ${props.live ? 'live=' + props.live : ''}`);
  }
  await cdp.detach(); return out;
}
try {
  for (const width of [1440, 390]) {
    log(`\n######## ${width}`);
    const { ctx, page } = await ctxPage(browser, width);
    let sent = 0; await page.route('**/api/lead.php*', (r) => { sent++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lead_ref: 'UR-2612-TEST' }) }); });

    log('--- skip link');
    await page.goto(BASE + '/trips/', { waitUntil: 'load' }); await page.waitForTimeout(2500);
    await page.keyboard.press('Tab');
    log('first Tab:', await page.evaluate(A), '| visible:', await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.left >= 0; }));
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    log('after Enter: focus', await page.evaluate(A), '| scrollY', await page.evaluate(() => scrollY));
    await page.keyboard.press('Tab');
    log('next Tab:', await page.evaluate(A));

    log('--- starting city (radios)');
    await page.focus('[data-cp-hubpick][value=jaipur]');
    const before = await page.evaluate(() => document.querySelector('#trip-goa-couple-getaway .cp-row__facts').innerText.replace(/\s+/g, ' '));
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600);
    log('ArrowRight -> focus', await page.evaluate(A), '| url', page.url().replace(BASE, ''));
    log('  Goa facts before:', before, '| after:', await page.evaluate(() => document.querySelector('#trip-goa-couple-getaway .cp-row__facts').innerText.replace(/\s+/g, ' ')));
    log('  live regions on page:', await page.evaluate(() => [...document.querySelectorAll('[role=status],[role=alert],[aria-live]')].filter((e) => !e.closest('dialog')).map((e) => (e.getAttribute('role') || 'aria-live=' + e.getAttribute('aria-live')) + ':"' + e.textContent.trim().slice(0, 40) + '"').join(' ; ')));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(800);

    log('--- dial links');
    log((await axAll(page, '.cp-dial a')).join('\n'));
    await page.focus('.cp-dial a[data-cp-aim=kashmir-couple]'); await page.waitForTimeout(900);
    log('focus Kashmir: aimed row', await page.evaluate(() => document.querySelector('.cp-row.is-aim')?.id), '| halo', await page.evaluate(() => { const h = getComputedStyle(document.querySelector('[data-cp-mark=kashmir-couple] .cp-mark__halo')); return h.opacity + ' ' + h.stroke + ' ' + h.strokeWidth; }));
    await page.keyboard.press('Enter'); await page.waitForTimeout(600);
    log('Enter -> hash', await page.evaluate(() => location.hash), '| focus', await page.evaluate(A), '| row top', await page.evaluate(() => Math.round(document.querySelector('#trip-kashmir-couple').getBoundingClientRect().top)));
    await page.keyboard.press('Tab');
    log('next Tab lands on:', await page.evaluate(A));

    log('--- who filter');
    await page.focus('[data-cp-who=group]'); await page.keyboard.press('Space'); await page.waitForTimeout(800);
    log('status:', await page.evaluate(() => document.querySelector('[data-cp-status]').textContent), '| rows hidden:', await page.evaluate(() => [...document.querySelectorAll('.cp-row')].filter((r) => r.hidden).map((r) => r.id).join(',')));
    log('dial after filter:\n' + (await axAll(page, '.cp-dial a')).join('\n'));
    log('dial link tabindex:', await page.evaluate(() => [...document.querySelectorAll('.cp-dial a')].map((a) => a.dataset.cpAim + ':' + a.getAttribute('tabindex')).join(' ')));
    await page.keyboard.press('Space'); await page.waitForTimeout(500);
    log('--- women-first');
    await page.focus('[data-cp-wf]'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    log('expanded', await page.getAttribute('[data-cp-wf]', 'aria-expanded'), '| note hidden', await page.evaluate(() => document.querySelector('#cp-wf-note').hidden));
    await page.keyboard.press('Tab'); log('next Tab:', await page.evaluate(A));

    log('--- trip page: starting city');
    await page.goto(BASE + '/trips/goa-couple-getaway/', { waitUntil: 'load' }); await page.waitForTimeout(2500);
    await page.focus('[data-cp-hubpick][value=jaipur]'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500);
    log('read:', await page.evaluate(() => document.querySelector('.cp-read').innerText.replace(/\s+/g, ' ')), '| url', page.url().replace(BASE, ''));
    log('dial exposed?', (await axAll(page, '.cp-dial__svg')).join(' '));

    log('--- home filter chips (checkboxes)');
    await page.goto(BASE + '/?loader=off', { waitUntil: 'load' }); await page.waitForTimeout(2500);
    await page.focus('#who-group'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
    log('Small groups ticked: visible trips', await page.evaluate(() => [...document.querySelectorAll('.rd-stops .rd-trip')].filter((e) => e.offsetParent).map((e) => e.querySelector('h3').textContent).join(', ')));
    log('  any status/live text on the page:', await page.evaluate(() => [...document.querySelectorAll('main [role=status],main [aria-live]')].length));
    await page.focus('#who-women'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
    log('Women-first ticked: note visible', await page.evaluate(() => !!document.querySelector('#who-note').offsetParent), '|', (await axAll(page, '#who-women')).join(''));

    log('--- /trips/meghalaya/ waitlist form');
    await page.goto(BASE + '/trips/meghalaya/', { waitUntil: 'load' }); await page.waitForTimeout(3200);
    await page.focus('.rd-wl__hero .ur-btn'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    log('hero link -> hash', await page.evaluate(() => location.hash), 'focus', await page.evaluate(A));
    const st = []; for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); st.push(await page.evaluate(A)); }
    log('tab order from there:\n   ' + st.join('\n   '));
    await page.focus('#waitlist-form [data-form-send]'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    log('empty send: focus', await page.evaluate(A), '| alert:', await page.evaluate(() => document.querySelector('#waitlist-form [data-form-alert]').innerText.replace(/\s+/g, ' ')));
    log('  errors:', await page.evaluate(() => [...document.querySelectorAll('#waitlist-form .ur-error:not([hidden])')].map((e) => e.id + '="' + e.textContent + '"').join(' ; ')));
    log('  ring on focused chip:', await page.evaluate(() => { const s = getComputedStyle(document.activeElement.nextElementSibling); return s.outlineWidth + ' ' + s.outlineColor + ' on panel ' + getComputedStyle(document.querySelector('.rd-wl .ur-panel')).backgroundColor; }));
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
    log('  Space then ArrowRight -> checked', await page.evaluate(() => document.querySelector('#waitlist-form [name=preferred_month]:checked')?.value), '| error cleared', await page.evaluate(() => document.querySelector('#waitlist-form-preferred_month-err').hidden));
    await page.focus('#waitlist-form [name=party][value=couple]'); await page.keyboard.press('Space');
    await page.fill('#waitlist-form-name', 'Test Person'); await page.focus('#waitlist-form-wa'); await page.keyboard.type('+91 90000 00001');
    log('  phone typed "+91 90000 00001" ->', await page.inputValue('#waitlist-form-wa'));
    await page.focus('#waitlist-form [name=consent]'); await page.keyboard.press('Space');
    await page.focus('#waitlist-form [data-form-send]'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    log('sent (mock ' + sent + '): focus', await page.evaluate(A), '| done text:', await page.evaluate(() => document.querySelector('[data-form-done="waitlist-form"]').innerText.replace(/\s+/g, ' ').slice(0, 160)));

    log('--- /custom-trip/ form');
    await page.goto(BASE + '/custom-trip/', { waitUntil: 'load' }); await page.waitForTimeout(3200);
    await page.focus('#custom [data-form-next]'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    log('empty Next: focus', await page.evaluate(A), '| errors:', await page.evaluate(() => [...document.querySelectorAll('#custom .ur-error:not([hidden])')].map((e) => e.textContent).join(' ; ')));
    log('  focused field in view:', await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
    await page.focus('#custom [name=vibe][value=snow]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
    log('  vibe via arrows:', await page.evaluate(() => document.querySelector('#custom [name=vibe]:checked')?.value));
    await ctx.close();
  }
} finally { await browser.close(); }
