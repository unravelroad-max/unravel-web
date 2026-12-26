import { launch, BASE, sleep } from './lib.mjs';
const browser = await launch();
for (const W of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const p of ['/', '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/how-it-works/', '/about/', '/payment-terms/']) {
    await page.goto(BASE + p, { waitUntil: 'load' }); await sleep(500);
    const r = await page.evaluate(() => {
      const cs = (e, ...k) => { if (!e) return null; const s = getComputedStyle(e); return k.map(x => s[x]).join(' / '); };
      const vis = (sel) => [...document.querySelectorAll(sel)].find(e => e.offsetParent && !e.closest('dialog'));
      const h1 = vis('main h1'), h2 = vis('main h2'), h3 = vis('main h3');
      const eyebrow = [...document.querySelectorAll('main *')].find(e => e.offsetParent && getComputedStyle(e).textTransform === 'uppercase' && e.children.length === 0);
      const link = [...document.querySelectorAll('main a')].find(e => e.offsetParent && !e.className.includes('btn') && !e.closest('dialog,h1,h2,h3'));
      const secs = [...document.querySelectorAll('main > section, main > div, main > *')].filter(e => e.offsetParent).slice(0, 6).map(e => getComputedStyle(e).paddingTop + '/' + getComputedStyle(e).paddingBottom);
      const hdr = document.querySelector('header');
      return {
        h1: h1 && h1.textContent.trim().slice(0, 18) + ' :: ' + cs(h1, 'fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'lineHeight', 'letterSpacing'),
        h2: h2 && h2.textContent.trim().slice(0, 18) + ' :: ' + cs(h2, 'fontFamily', 'fontSize', 'fontWeight', 'fontStretch'),
        h3: h3 && h3.textContent.trim().slice(0, 18) + ' :: ' + cs(h3, 'fontFamily', 'fontSize', 'fontWeight', 'fontStretch'),
        eyebrow: eyebrow && eyebrow.textContent.trim().slice(0, 14) + ' :: ' + cs(eyebrow, 'fontSize', 'fontWeight', 'fontStretch', 'letterSpacing'),
        link: link && link.textContent.trim().slice(0, 14) + ' :: ' + cs(link, 'color', 'fontWeight', 'textDecorationLine', 'textDecorationThickness'),
        primary: cs(vis('.ur-btn--primary'), 'borderRadius', 'minHeight', 'fontSize', 'fontWeight', 'paddingLeft', 'width'),
        ghost: cs(vis('main .ur-btn--ghost'), 'borderRadius', 'minHeight', 'fontSize', 'paddingLeft', 'borderWidth'),
        badge: cs(vis('main .ur-badge'), 'borderRadius', 'fontSize', 'fontWeight', 'backgroundColor', 'borderColor'),
        chip: cs(vis('main .ur-chip, main [class*=chip]'), 'borderRadius', 'fontSize', 'minHeight'),
        header: cs(hdr, 'position', 'height'), secs: secs.join(' | '),
        padX: cs(vis('main h1')?.parentElement, 'paddingLeft'), h1x: vis('main h1')?.getBoundingClientRect().left
      };
    });
    console.log(W, p, JSON.stringify(r, null, 0));
  }
  await ctx.close();
}
await browser.close();
