// Names, roles and states, read from Chrome's accessibility tree (CDP). No screen reader was used.
// Also: headings, landmarks, language, link purpose, live-region announcement counts, form attributes.
import { VIEWS, launch, save, open, DATA } from './lib.mjs';
import { STATES } from './states.mjs';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const browser = await launch();
const out = {};

// ---- a compact accessibility tree ----
async function axTree(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const lines = [];
  const flat = [];
  const prop = (n, k) => n.properties?.find((p) => p.name === k)?.value?.value;
  const visit = (id, depth) => {
    const n = byId.get(id);
    if (!n) return;
    const role = n.role?.value;
    const name = n.name?.value ?? '';
    const skip = n.ignored || ['none', 'generic', 'InlineTextBox', 'LineBreak'].includes(role) || (role === 'StaticText' && depth > 0);
    let d = depth;
    if (!skip || role === 'StaticText') {
      const st = [];
      for (const k of ['checked', 'pressed', 'selected', 'expanded', 'invalid', 'disabled', 'required', 'focused', 'modal', 'level', 'live', 'haspopup', 'valuetext', 'describedby']) {
        const v = prop(n, k);
        if (v !== undefined && v !== false && v !== 'false' && v !== '') st.push(`${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`);
      }
      const val = n.value?.value;
      const desc = n.description?.value;
      if (!(role === 'StaticText' && skip && false)) {
        lines.push(`${'  '.repeat(depth)}${role}${name ? ` "${name}"` : ''}${val !== undefined && val !== '' ? ` value="${val}"` : ''}${desc ? ` description="${desc}"` : ''}${st.length ? ` [${st.join(' ')}]` : ''}`);
        flat.push({ role, name, value: val, description: desc, backendDOMNodeId: n.backendDOMNodeId, props: Object.fromEntries((n.properties ?? []).map((p) => [p.name, p.value?.value])) });
      }
      d = depth + 1;
    }
    for (const c of n.childIds ?? []) visit(c, d);
  };
  visit(nodes[0].nodeId, 0);
  return { text: lines.join('\n'), flat, cdp };
}

// The text a sighted person reads on a control (visually hidden parts left out).
async function visibleLabel(cdp, backendNodeId) {
  try {
    const { object } = await cdp.send('DOM.resolveNode', { backendNodeId });
    const { result } = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      returnByValue: true,
      functionDeclaration: `function () {
        const el = this.nodeType === 1 ? this : this.parentElement;
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
        let t = '';
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n; (n = tw.nextNode()); ) if (n.parentElement && vis(n.parentElement) && !n.parentElement.closest('[aria-hidden="true"]')) t += n.nodeValue + ' ';
        const lab = el.labels && el.labels[0] ? [...el.labels].map((l) => l.innerText).join(' ') : '';
        return { text: t.replace(/\\s+/g, ' ').trim(), label: lab.replace(/\\s+/g, ' ').trim(), tag: el.tagName.toLowerCase(), href: el.getAttribute('href') };
      }`,
    });
    return result.value;
  } catch {
    return null;
  }
}

const norm = (s) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}₹]+/gu, ' ').trim();
const INTERACTIVE = ['button', 'link', 'radio', 'slider', 'combobox', 'textbox', 'checkbox', 'menuitem', 'tab'];

for (const name of ['home', 'solo-5000-empty', 'corporate', 'popup-1-who', 'popup-2-city', 'popup-3-budget', 'callback-empty', 'callback-invalid', 'callback-sending', 'callback-not-sent', 'callback-from-trip', 'intro']) {
  const page = await STATES.find((s) => s.name === name).setup(browser, VIEWS[390], 'valley');
  const { text, flat, cdp } = await axTree(page);
  writeFileSync(path.join(DATA, `ax-${name}-390.txt`), text);
  const controls = [];
  for (const n of flat.filter((n) => INTERACTIVE.includes(n.role))) {
    const v = n.backendDOMNodeId ? await visibleLabel(cdp, n.backendDOMNodeId) : null;
    const shown = v?.text || '';
    controls.push({ role: n.role, name: n.name, visible: shown, label: v?.label, value: n.value, description: n.description, href: v?.href?.slice(0, 40), props: n.props, nameMissing: !n.name, labelInName: !shown || norm(n.name).includes(norm(shown)) });
  }
  out[name] = {
    controls: controls.length,
    unnamed: controls.filter((c) => c.nameMissing).map((c) => c.role),
    visibleTextNotInName: controls.filter((c) => !c.labelInName).map((c) => `${c.role} name="${c.name}" visible="${c.visible}"`),
    headings: flat.filter((n) => n.role === 'heading').map((n) => `h${n.props.level} ${n.name}`),
    landmarks: flat.filter((n) => ['banner', 'main', 'contentinfo', 'navigation', 'region', 'complementary', 'search', 'form', 'dialog', 'alert', 'status', 'radiogroup', 'group'].includes(n.role)).map((n) => `${n.role}${n.name ? ` "${n.name}"` : ''}`),
    list: controls.map((c) => `${c.role} "${c.name}"${c.value !== undefined && c.value !== '' ? ` value=${c.value}` : ''}${c.description ? ` desc="${c.description}"` : ''} ${['checked', 'pressed', 'invalid', 'disabled', 'required', 'valuetext', 'haspopup'].filter((k) => c.props[k] !== undefined && c.props[k] !== false && c.props[k] !== 'false').map((k) => `${k}=${c.props[k]}`).join(' ')}`),
  };
  await page.context().close();
}

// ---- document-level facts ----
{
  const page = await open(browser, {});
  out.document = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    viewport: document.querySelector('meta[name=viewport]')?.content,
    skipLinkTarget: !!document.querySelector(document.querySelector('a[href^="#main"]').getAttribute('href')),
    links: [...document.querySelectorAll('a[href]')].map((a) => ({ name: (a.getAttribute('aria-label') || a.innerText).replace(/\s+/g, ' ').trim(), href: a.getAttribute('href').slice(0, 60), blank: a.target === '_blank' })),
    form: null,
  }));
  const links = out.document.links;
  const byName = new Map();
  for (const l of links) byName.set(l.name, [...(byName.get(l.name) ?? []), l.href]);
  out.document.sameNameDifferentTarget = [...byName].filter(([, h]) => new Set(h).size > 1).map(([n, h]) => `${n} x${h.length}`);
  out.document.linkNames = links.map((l) => l.name);
  delete out.document.links;
  // form attributes
  await page.locator('header button', { hasText: 'Call me back' }).click();
  await page.waitForSelector('dialog[open] input[name=name]');
  out.document.form = await page.evaluate(() =>
    [...document.querySelectorAll('dialog[open] input, dialog[open] select, dialog[open] textarea')].map((el) => ({ name: el.name, type: el.type, autocomplete: el.autocomplete, inputmode: el.inputMode, required: el.required, maxLength: el.maxLength, label: el.labels?.[0]?.innerText, placeholder: el.placeholder, fontSize: getComputedStyle(el).fontSize, pattern: el.pattern })),
  );
  await page.context().close();
}

// ---- live region: how often does #trips-count change while the slider moves? ----
{
  const page = await open(browser, {});
  await page.evaluate(() => {
    window.__ann = [];
    const el = document.getElementById('trips-count');
    new MutationObserver(() => {
      const t = el.innerText.replace(/\s+/g, ' ');
      if (window.__ann.at(-1)?.text !== t) window.__ann.push({ t: Math.round(performance.now()), text: t });
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const L = (out.live = { region: await page.evaluate(() => { const e = document.getElementById('trips-count'); return { role: e.getAttribute('role'), ariaLive: e.getAttribute('aria-live'), ariaAtomic: e.getAttribute('aria-atomic'), tabindex: e.getAttribute('tabindex') }; }) });
  const take = async () => page.evaluate(() => window.__ann.splice(0));
  // a touch-style drag of the thumb from the right end to the left end in about one second
  const box = await page.locator('#hero-budget').boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 16, y);
  await page.mouse.down();
  for (let i = 0; i <= 40; i++) {
    await page.mouse.move(box.x + box.width - 16 - ((box.width - 32) * i) / 40, y);
    await page.waitForTimeout(25);
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
  const drag = await take();
  L.dragFullRange = { announcements: drag.length, withinMs: drag.length ? drag.at(-1).t - drag[0].t : 0, texts: drag.map((d) => d.text) };
  // keyboard: End, then 20 presses of ArrowLeft
  await page.locator('#hero-budget').focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(300);
  await take();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(300);
  const keys = await take();
  L.keyboard20Steps = { announcements: keys.length, texts: keys.map((d) => d.text) };
  // the switch
  await page.keyboard.press('End');
  await page.waitForTimeout(300);
  await take();
  const sw = [];
  for (const v of ['solo', 'couple', 'corporate', 'all']) {
    await page.locator(`input[name="traveller-type"][value="${v}"]`).check({ force: true });
    await page.waitForTimeout(500);
    sw.push(`${v}: ${(await take()).map((d) => d.text).join(' / ') || '(no change in the status text, so nothing is announced)'}`);
  }
  L.switch = sw;
  // the city
  await page.selectOption('#hero-city', 'jaipur');
  await page.waitForTimeout(400);
  L.city = (await take()).map((d) => d.text);
  await page.context().close();
}

save('names.json', out);
console.log(JSON.stringify(out, null, 1));
await browser.close();
