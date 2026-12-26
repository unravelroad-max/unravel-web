// axe-core on every state, at 390x844 and 1440x900, in all three palettes.
// WCAG 2.0/2.1/2.2 A and AA rules are the pass/fail set; best-practice rules are reported separately.
import { AXE, THEMES, VIEWS, launch, save, SHOTS } from './lib.mjs';
import { STATES } from './states.mjs';
import path from 'node:path';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const browser = await launch();
const rows = [];
const only = process.argv[2];

for (const theme of THEMES)
  for (const [w, view] of Object.entries(VIEWS))
    for (const state of STATES) {
      if (state.phoneOnly && w !== '390') continue;
      if (only && state.name !== only) continue;
      const page = await state.setup(browser, view, theme);
      await page.evaluate(AXE);
      const res = await page.evaluate(async (WCAG) => {
        const brief = (list) =>
          list.map((v) => ({
            id: v.id,
            impact: v.impact,
            tags: v.tags.filter((t) => /^wcag\d|best-practice/.test(t)),
            help: v.help,
            nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), why: (n.any.concat(n.all, n.none)[0]?.message ?? '').slice(0, 200), data: n.any[0]?.data })),
          }));
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: [...WCAG, 'best-practice'] }, resultTypes: ['violations', 'incomplete'] });
        return { violations: brief(r.violations), incomplete: brief(r.incomplete), passes: r.passes.length, theme: document.documentElement.getAttribute('data-theme') };
      }, WCAG);
      if (theme === 'valley') await page.screenshot({ path: path.join(SHOTS, `state-${state.name}-${w}.png`) });
      const wcag = res.violations.filter((v) => v.tags.some((t) => t.startsWith('wcag')));
      const bp = res.violations.filter((v) => !v.tags.some((t) => t.startsWith('wcag')));
      console.log(
        `${theme.padEnd(6)} ${w.padEnd(4)} ${state.name.padEnd(20)} wcag:${wcag.length ? wcag.map((v) => `${v.id}(${v.nodes.length})`).join(',') : '0'}  best-practice:${bp.length ? bp.map((v) => `${v.id}(${v.nodes.length})`).join(',') : '0'}  incomplete:${res.incomplete.map((v) => `${v.id}(${v.nodes.length})`).join(',') || '0'}  passes:${res.passes}${page.errors.length ? '  PAGE ERRORS ' + page.errors.join('|') : ''}`,
      );
      rows.push({ theme, width: w, state: state.name, themeAttr: res.theme, ...res });
      await page.context().close();
    }

save('axe.json', rows);
await browser.close();
