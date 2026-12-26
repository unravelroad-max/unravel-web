// Reads raw/lh-*.json and prints the numbers the report uses. Run: node lh-summary.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('./raw/', import.meta.url);
const rows = {};
const fails = {};
for (const f of readdirSync(dir).filter((f) => /^lh-.*\.json$/.test(f) && f !== 'lh-summary.json').sort()) {
  const r = JSON.parse(readFileSync(new URL(f, dir)));
  const a = r.audits;
  const lcpEl = a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node;
  rows[f] = {
    perf: Math.round(r.categories.performance.score * 100), a11y: Math.round(r.categories.accessibility.score * 100),
    bp: Math.round(r.categories['best-practices'].score * 100), seo: Math.round(r.categories.seo.score * 100),
    fcp: Math.round(a['first-contentful-paint'].numericValue), lcp: Math.round(a['largest-contentful-paint'].numericValue),
    tbt: Math.round(a['total-blocking-time'].numericValue), cls: +a['cumulative-layout-shift'].numericValue.toFixed(4),
    si: Math.round(a['speed-index'].numericValue), tti: Math.round(a['interactive']?.numericValue ?? 0),
    lcpEl: lcpEl ? `${lcpEl.selector} | ${lcpEl.nodeLabel?.slice(0, 60)}` : (a['lcp-breakdown-insight'] ? 'see insight' : 'n/a'),
    bytes: a['total-byte-weight']?.numericValue, reqs: a['network-requests']?.details?.items?.length,
    lhVersion: r.lighthouseVersion, warnings: r.runWarnings,
  };
  fails[f] = Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'manual' && x.scoreDisplayMode !== 'notApplicable')
    .map((x) => `${x.id} [${x.score}] ${x.displayValue ?? ''}`);
}
const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const medians = {};
for (const page of ['home', 'off', 'solo']) {
  const runs = [1, 2, 3].map((i) => rows[`lh-${page}-${i}.json`]).filter(Boolean);
  medians[page] = Object.fromEntries(['perf', 'a11y', 'bp', 'seo', 'fcp', 'lcp', 'tbt', 'cls', 'si', 'tti'].map((k) => [k, med(runs.map((r) => r[k]))]));
}
writeFileSync(new URL('lh-summary.json', dir), JSON.stringify({ medians, rows, fails }, null, 1));
console.table(Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, { perf: v.perf, a11y: v.a11y, bp: v.bp, seo: v.seo, fcp: v.fcp, lcp: v.lcp, tbt: v.tbt, cls: v.cls, si: v.si, tti: v.tti, reqs: v.reqs, bytes: v.bytes }])));
console.log('MEDIANS'); console.table(medians);
for (const [k, v] of Object.entries(rows)) console.log(k, '| LCP el:', v.lcpEl, '| warnings:', JSON.stringify(v.warnings));
for (const [k, v] of Object.entries(fails)) console.log(k, v);
