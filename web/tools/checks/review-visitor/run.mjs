// Generic step runner: node run.mjs <p1|p2> <prefix> '<json steps>'
// steps: {goto:url} {scroll:px} {scrollTo:y} {tapText:"..", nth?:0, role?:"link|button"} {tapSel:".."}
//        {fill:[sel,value]} {select:[sel,value]} {wait:ms} {shot:"name"} {full:"name"} {text:true} {links:true}
//        {folds:"name"}  -> scroll the whole page taking a viewport shot per fold
import { open, BASE, visibleText } from './lib.mjs';
const [who, prefix, json] = process.argv.slice(2);
const steps = JSON.parse(json);
const { page, shot, close } = await open(who);
let i = 0;
try {
  for (const s of steps) {
    i++;
    if (s.goto) { const t = Date.now(); await page.goto(BASE + s.goto, { waitUntil: 'load' }); console.log('GOTO', s.goto, (Date.now() - t) + 'ms', '->', page.url()); }
    if (s.scroll) { await page.evaluate(y => window.scrollBy({ top: y, behavior: 'instant' }), s.scroll); await page.waitForTimeout(700); }
    if (s.scrollTo !== undefined) { await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), s.scrollTo); await page.waitForTimeout(700); }
    if (s.tapText) {
      const loc = (s.role ? page.getByRole(s.role, { name: s.tapText, exact: !!s.exact }) : page.getByText(s.tapText, { exact: !!s.exact })).nth(s.nth || 0);
      await loc.scrollIntoViewIfNeeded();
      const href = await loc.evaluate(e => (e.closest('a') || {}).href || null).catch(() => null);
      console.log('TAP', JSON.stringify(s.tapText), 'href=', href);
      const t = Date.now();
      if (who === 'p1') await loc.tap({ timeout: 8000 }); else await loc.click({ timeout: 8000 });
      await page.waitForLoadState('load').catch(() => {});
      await page.waitForTimeout(s.after ?? 900);
      console.log('  now at', page.url(), (Date.now() - t) + 'ms');
    }
    if (s.tapSel) {
      const loc = page.locator(s.tapSel).nth(s.nth || 0);
      await loc.scrollIntoViewIfNeeded();
      if (who === 'p1') await loc.tap({ timeout: 8000 }); else await loc.click({ timeout: 8000 });
      await page.waitForLoadState('load').catch(() => {});
      await page.waitForTimeout(s.after ?? 900);
      console.log('TAPSEL', s.tapSel, 'now at', page.url());
    }
    if (s.fill) { await page.locator(s.fill[0]).first().fill(s.fill[1]); }
    if (s.type) { await page.locator(s.type[0]).first().pressSequentially(s.type[1], { delay: 40 }); }
    if (s.select) { await page.locator(s.select[0]).first().selectOption(s.select[1]); }
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.shot) await shot(`${prefix}-${s.shot}`);
    if (s.full) await shot(`${prefix}-${s.full}`, { fullPage: true });
    if (s.text) console.log('VISIBLE:', await visibleText(page, s.max || 1500));
    if (s.alltext) console.log('PAGE TEXT:', (await page.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, '\n').slice(0, s.max || 6000));
    if (s.links) console.log('LINKS:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }).map(a => [a.innerText.replace(/\s+/g, ' ').trim().slice(0, 50), a.getAttribute('href')]))));
    if (s.fields) console.log('FIELDS:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('input,select,textarea,button')].filter(e => e.type !== 'hidden' && e.getBoundingClientRect().width > 0).map(e => ({ tag: e.tagName, type: e.type, name: e.name, id: e.id, label: (e.labels && e.labels[0] ? e.labels[0].innerText : e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').slice(0, 60), req: e.required, ph: e.placeholder || undefined, opts: e.tagName === 'SELECT' ? [...e.options].map(o => o.text) : undefined })))));
    if (s.folds) {
      const step = s.step || 720;
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      console.log('PAGE HEIGHT', h, 'folds', Math.ceil(h / step));
      let n = 0;
      for (let y = 0; y < h && n < (s.maxFolds || 30); y += step, n++) {
        await page.evaluate(yy => window.scrollTo({ top: yy, behavior: 'instant' }), y);
        await page.waitForTimeout(s.pause || 800);
        await shot(`${prefix}-${s.folds}-f${String(n + 1).padStart(2, '0')}`);
      }
    }
  }
} catch (e) { console.log('STEP', i, 'FAILED:', e.message.split('\n')[0]); await shot(`${prefix}-fail-step${i}`).catch(() => {}); }
await close();
