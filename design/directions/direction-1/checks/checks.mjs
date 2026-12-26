import { createRequire } from 'module';
const require = createRequire('/home/recruitkr-server/unraveled road/site/');
const { chromium } = require('playwright-core');
const DIR = '/home/recruitkr-server/unraveled road/design/directions/direction-1/';
const URL = 'file://' + encodeURI(DIR) + 'index.html';
const log = (...a) => console.log(...a);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const act = p => p.evaluate(() => { const e = document.activeElement; return e ? (e.id ? '#' + e.id : e.tagName + '.' + e.className + ':' + (e.textContent || e.value || '').trim().slice(0, 24)) : null; });
try {
  // 1. sideways scroll
  for (const w of [360, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 844 } });
    await p.goto(URL); await p.waitForTimeout(300);
    const a = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.click('#hero-actions [data-quote]');
    const c = await p.evaluate(() => { const d = document.querySelector('#quote'); return [document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth]; });
    await p.keyboard.press('Escape');
    await p.click('.women summary'); await p.click('.menu summary');
    const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    log(`overflow @${w}: page ${a}px; form open page/sheet ${c}; menu+women open ${d}px`);
    await p.close();
  }

  // 2. keyboard only + focus return + back button (both sizes)
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(URL); await p.waitForTimeout(300);
    const K = k => p.keyboard.press(k);
    let tabs = 0; while (tabs < 20) { await K('Tab'); tabs++; if (await p.evaluate(() => document.activeElement.matches('#hero-actions [data-quote]'))) break; }
    await K('Enter'); await p.waitForTimeout(100);
    const s1 = [await p.evaluate(() => document.querySelector('#quote').matches(':modal')), await act(p)];
    await K('Tab'); await K('ArrowDown'); await K('ArrowDown');               // month -> March 2027
    await K('Tab'); /* exact dates summary */ await K('Tab'); /* minus */ await K('Tab'); // pax
    await p.keyboard.type('1');                                                // value "21"? field holds 2 -> select all first
    await p.evaluate(() => { }); 
    await K('Tab'); /* plus */ await K('Enter');                               // + via keyboard
    await K('Tab'); await K('Space');                                          // start: Jaipur
    await K('Tab'); const onNext = await act(p); await K('Enter'); await p.waitForTimeout(80);
    const step1err = await p.evaluate(() => [...document.querySelectorAll('#step-1 .e')].map(e => e.textContent).filter(Boolean));
    let s2 = null;
    if (step1err.length) { // fix pax by keyboard: focus is on the field in error
      await K('Control+a'); await p.keyboard.type('4'); await K('Tab'); await K('Tab'); await K('Tab'); await K('Enter'); await p.waitForTimeout(80);
    }
    s2 = [await p.evaluate(() => !document.querySelector('#step-2').hidden), await act(p)];
    await K('Space'); await K('ArrowRight'); await K('ArrowRight');           // budget: third band
    await K('Tab'); await K('Space');                                          // stay: Homestay
    await K('Tab'); await p.keyboard.type('Meera');
    await K('Tab'); await p.keyboard.type('98765 43210');
    await K('Tab'); await p.keyboard.type('Window seat please');
    await K('Tab'); await K('Space');                                          // consent
    await K('Tab'); /* privacy link */ await K('Tab'); /* back */ await K('Tab'); const onSend = await act(p); await K('Enter'); await p.waitForTimeout(100);
    const fd = await p.evaluate(() => Object.fromEntries(new FormData(document.querySelector('#quote-form'))));
    const doneOk = await p.evaluate(() => [!document.querySelector('#done').hidden, document.querySelector('#done-h').textContent, document.activeElement.id]);
    let trapped = []; for (let i = 0; i < 8; i++) { await K('Tab'); trapped.push(await p.evaluate(() => { const e = document.activeElement; return document.querySelector('#quote').contains(e) ? 'in' : e === document.body ? 'body' : 'OUTSIDE:' + e.tagName; })); } trapped = trapped.join(',');
    await K('Escape'); await p.waitForTimeout(100);
    const afterEsc = [await p.evaluate(() => document.querySelector('#quote').open), await act(p), await p.evaluate(() => history.state)];
    // back button
    await K('Enter'); await p.waitForTimeout(100);
    const reopened = await p.evaluate(() => [document.querySelector('#quote').open, !document.querySelector('#quote-form').hidden, document.querySelector('#q-name').value]);
    const len1 = await p.evaluate(() => history.length);
    await p.goBack(); await p.waitForTimeout(150);
    const afterBack = [await p.evaluate(() => document.querySelector('#quote').open), await act(p), p.url().endsWith('index.html'), len1];
    log(`\nkeyboard @${w}: tabs to hero button ${tabs}; opened modal/focus ${JSON.stringify(s1)}; on "Next": ${onNext}; step-1 errors met: ${JSON.stringify(step1err)}; step 2 shown/focus ${JSON.stringify(s2)}; on send: ${onSend}`);
    log(` data: ${JSON.stringify(fd)}`);
    log(` thank-you shown/heading/focus ${JSON.stringify(doneOk)}; focus stayed in sheet: ${trapped}`);
    log(` after Esc: open/focus/history.state ${JSON.stringify(afterEsc)}; reopened fresh (open, form shown, name empty) ${JSON.stringify(reopened)}; after Back: open/focus/same page ${JSON.stringify(afterBack)}; page errors ${JSON.stringify(errors)}`);
    await p.close();
  }

  // 3. reduced motion vs motion, and frame rate while scrolling
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    for (const rm of ['reduce', 'no-preference']) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: rm });
      const p = await ctx.newPage(); await p.goto(URL); await p.waitForTimeout(300);
      const info = await p.evaluate(() => ({ anims: document.getAnimations().length, supports: CSS.supports('animation-timeline:view()'), clipAtTop: getComputedStyle(document.querySelector('.stop .road')).clipPath }));
      let fps = '';
      if (rm === 'no-preference') {
        await p.evaluate(() => { window.__t = []; const f = t => { window.__t.push(t); window.__raf = requestAnimationFrame(f); }; requestAnimationFrame(f); });
        await p.mouse.move(w / 2, h / 2);
        for (let i = 0; i < 90; i++) { await p.mouse.wheel(0, 30); await p.waitForTimeout(16); }
        const r = await p.evaluate(() => { cancelAnimationFrame(window.__raf); const t = window.__t, d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b); const sum = d.reduce((a, b) => a + b, 0); return { frames: d.length, avgFps: +(1000 * d.length / sum).toFixed(1), p95ms: +d[Math.floor(d.length * .95)].toFixed(1), worstMs: +d[d.length - 1].toFixed(1), over33ms: d.filter(x => x > 33.4).length, scrollY: scrollY, clipMid: getComputedStyle(document.querySelector('.stop .road')).clipPath }; });
        fps = ' scroll: ' + JSON.stringify(r);
      }
      log(`\nmotion @${w} ${rm}: ${JSON.stringify(info)}${fps}`);
      await ctx.close();
    }
  }

  // 4. targets, small text, contrast @390
  {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(URL); await p.waitForTimeout(300);
    await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(200); await p.evaluate(() => scrollTo(0, 0));
    await p.click('#hero-actions [data-quote]');
    const res = await p.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const small = [...document.querySelectorAll('a,button,select,summary,input:not([type=radio]):not([type=checkbox]),.chip,.tick')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), (e.textContent || e.name || e.className).trim().slice(0, 28)]; }).filter(x => x[0] < 44 || x[1] < 44);
      const tiny = new Map(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const e = n.parentElement; if (!vis(e) || e.closest('.vh')) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 16) tiny.set(n.textContent.trim().slice(0, 40), fs); }
      return { small, tiny: [...tiny] };
    });
    log('\ntargets under 44px @390 (w,h,label):', JSON.stringify(res.small));
    log('text under 16px @390:', JSON.stringify(res.tiny));
    await p.close();
  }
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return ((x + .05) / (y + .05)).toFixed(2); };
  log('\ncontrast: error on paper', cr('#A3402A', '#FFFCF7'), '| error on cream', cr('#A3402A', '#F8EFE2'), '| focus ring road-deep on cream', cr('#1F64A3', '#F8EFE2'), '| on paper', cr('#1F64A3', '#FFFCF7'), '| on sand', cr('#1F64A3', '#F3E6D3'), '| cream ring on navy', cr('#F8EFE2', '#1A2D4E'), '| muted on paper', cr('#5B6B82', '#FFFCF7'), '| muted on cream', cr('#5B6B82', '#F8EFE2'), '| navy on sun', cr('#1A2D4E', '#E89D24'), '| navy on yellow', cr('#1A2D4E', '#EBCC28'), '| navy on sand', cr('#1A2D4E', '#F3E6D3'));

  // 5. no JavaScript
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage(); await p.goto(URL); await p.waitForTimeout(300);
    await p.click('#hero-actions [data-quote]'); await p.waitForTimeout(200);
    await p.screenshot({ path: DIR + 'screens/390x844-6-no-javascript-form.png' });
    await p.screenshot({ path: DIR + 'screens/390x844-6b-no-javascript-full-page.png', fullPage: true });
    log('\nno-JS:', await p.$$eval('#quote, #step-1, #step-2, #to-2, .pm, #dock, #quote-close', els => els.map(e => (e.id || e.className) + ':' + (e.getBoundingClientRect().height > 0 ? 'shown' : 'hidden')).join(' ')), '| url', p.url().split('/').pop(), '| scrollY', await p.evaluate(() => scrollY), '| form action', await p.getAttribute('#quote-form', 'action'));
    await ctx.close();
  }
} finally { await b.close(); }
