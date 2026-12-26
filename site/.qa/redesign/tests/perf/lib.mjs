// Shared helpers for the perf tests. Run each script from this folder: node <script>.mjs
// The server must already be up (QA_BASE, default http://localhost:3240). Nothing here edits or rebuilds the site.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

export const BASE = process.env.QA_BASE ?? 'http://localhost:3240';
export const RAW = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw');
export const save = (name, data) => writeFileSync(path.join(RAW, name), typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 1));
export const launch = () => chromium.launch({ executablePath: '/usr/bin/google-chrome' });
export const phone = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** A returning visitor: the pop-up has been answered and the intro has played this session. */
export const returning = (prefs = {}) => [
  (p) => {
    localStorage.setItem('ur:prefs', JSON.stringify(p));
    sessionStorage.setItem('ur:intro', '1');
  },
  { travellerType: 'all', cityId: 'delhi', budget: 100000, hasOnboarded: true, ...prefs },
];

/** Lighthouse's "slow 4G" as DevTools applies it: 150 ms RTT and 1.6 Mbps, with its own adjustment factors. */
export const SLOW_4G = { offline: false, latency: 562.5, downloadThroughput: (1474.56 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 };

export async function throttle(page, { cpu = 1, net = null } = {}) {
  const cdp = await page.context().newCDPSession(page);
  if (net) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', net);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return cdp;
}

/** Layout shifts, long tasks and long animation frames, from before the first byte of the page. Read with page.evaluate(() => window.__obs). */
export const OBSERVE = () => {
  const o = (window.__obs = { shifts: [], longtasks: [], loaf: [], events: [], paints: [], lcp: [] });
  const desc = (n) => {
    if (!n) return '(removed node)';
    if (n.nodeType !== 1) n = n.parentElement;
    if (!n) return '(text)';
    const cls = typeof n.className === 'string' ? n.className : n.getAttribute('class') || '';
    return `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${cls ? '.' + cls.split(/\s+/).slice(0, 3).join('.') : ''} "${(n.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  };
  const rect = (r) => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  const on = (type, fn, extra = {}) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...extra });
    } catch {}
  };
  on('layout-shift', (e) =>
    o.shifts.push({ t: Math.round(e.startTime), value: +e.value.toFixed(5), input: e.hadRecentInput, sources: (e.sources || []).map((s) => ({ node: desc(s.node), from: rect(s.previousRect), to: rect(s.currentRect) })) }),
  );
  on('longtask', (e) => o.longtasks.push({ t: Math.round(e.startTime), dur: Math.round(e.duration) }));
  on('long-animation-frame', (e) =>
    o.loaf.push({
      t: Math.round(e.startTime), dur: Math.round(e.duration), blocking: Math.round(e.blockingDuration),
      render: Math.round(e.startTime + e.duration - e.renderStart), styleLayout: Math.round(e.startTime + e.duration - e.styleAndLayoutStart),
      scripts: (e.scripts || []).map((s) => ({ dur: Math.round(s.duration), layout: Math.round(s.forcedStyleAndLayoutDuration), invoker: s.invoker, fn: s.sourceFunctionName, src: (s.sourceURL || '').split('/').pop() })),
    }),
  );
  on('event', (e) => o.events.push({ name: e.name, t: Math.round(e.startTime), dur: e.duration, delay: Math.round(e.processingStart - e.startTime), proc: Math.round(e.processingEnd - e.processingStart), id: e.interactionId }), { durationThreshold: 16 });
  on('paint', (e) => o.paints.push({ name: e.name, t: Math.round(e.startTime) }));
  on('largest-contentful-paint', (e) => o.lcp.push({ t: Math.round(e.startTime), size: e.size, node: desc(e.element) }));
};

/** CLS as Chrome reports it: the worst 5-second session window (1 s gap), shifts after recent input left out. */
export function cls(shifts, { withInput = false } = {}) {
  let best = 0, sum = 0, first = 0, prev = -Infinity;
  for (const s of shifts) {
    if (s.input && !withInput) continue;
    if (s.t - prev > 1000 || s.t - first > 5000) { sum = 0; first = s.t; }
    sum += s.value; prev = s.t;
    best = Math.max(best, sum);
  }
  return +best.toFixed(4);
}

export const stats = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null);
  return { n: s.length, avg: s.length ? +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1) : null, p50: q(0.5), p95: q(0.95), max: s.length ? s[s.length - 1] : null };
};
