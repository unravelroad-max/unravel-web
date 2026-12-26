// axe-core on every page at 390 and 1440, motion on (after every reveal has run) and reduced motion.
import { launch, ctxPage, PAGES, BASE, AXE, save, settle } from './lib.mjs';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const browser = await launch();
const all = [];
try {
  for (const width of [390, 1440]) for (const reduced of [false, true]) {
    const { ctx, page } = await ctxPage(browser, width, { reducedMotion: reduced ? 'reduce' : 'no-preference' });
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await settle(page);
      await page.evaluate(AXE);
      const r = await page.evaluate(async (tags) => {
        const r = await axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] });
        const slim = (list) => list.map((v) => ({ id: v.id, impact: v.impact, help: v.help, tags: v.tags.filter((t) => /wcag\d{3}|best/.test(t)),
          nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), msg: (n.any.concat(n.all, n.none).map((c) => c.message).join(' | ')).slice(0, 300) })) }));
        return { violations: slim(r.violations), incomplete: slim(r.incomplete), passes: r.passes.length };
      }, TAGS);
      all.push({ page: p, width, reduced, ...r });
      console.log(`${width} ${reduced ? 'reduced' : 'motion '} ${p.padEnd(30)} violations=${r.violations.length} incomplete=${r.incomplete.length}`);
      for (const v of r.violations) console.log(`   V ${v.id} [${v.impact}] x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target).join(' ; ')}`);
    }
    await ctx.close();
  }
} finally { await browser.close(); }
save('axe.json', all);
