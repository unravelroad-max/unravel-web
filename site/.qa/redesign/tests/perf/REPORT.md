# Unraveled Road redesign: phone performance test

Tested 2026-12-19 against the production build served at `http://localhost:3240` (`next start`, dist dir `.next-qa`). Tester only: nothing under `site/src` was edited, the server was not rebuilt or stopped.

**This ran on a 12-core server with phone simulation (Lighthouse 13.9.1, Chrome 159 headless, CDP CPU and network throttling). No real phone was used.** Read every number as "simulated". The limits of the simulation are listed at the end and two of them matter for the verdicts.

All files are in `/home/recruitkr-server/unraveled road/site/.qa/redesign/tests/perf/`. Paths below that start with `raw/` are inside that folder.

## Verdict

- Every target in `docs/REDESIGN.md` section 8.2 passes, on all three pages, in all nine runs. The redesign is not worse than the old numbers (100/100/100/100, LCP 0.9 s, CLS 0).
- Lighthouse does not see the first visit. On `/` it stopped recording at 1.3 s and its "largest paint" is the headline underneath the dark intro overlay. A first-time visitor on slow 4G sees the page itself at 9.0 s, not 0.9 s.
- One measured failure outside section 8.2: layout shift is 0.141 (limit 0.1) when the web fonts land after the first paint.
- No blocker against the spec. Three findings are rated important (the intro on a first visit, the font swap, four unused font files) and four minor. The fixes for findings 1, 3 and 7 are a few lines each.

## 1. Numbers against the targets

### Lighthouse, simulated phone, median of 3 runs

| Metric | Target | `/` | `/?loader=off` | `/?loader=off&for=solo&budget=20000` | Result |
|---|---|---|---|---|---|
| Performance | 90 or more | 100 | 100 | 100 | pass |
| Accessibility | 95 or more | 100 | 100 | 100 | pass |
| Best practices | 95 or more | 100 | 100 | 100 | pass |
| SEO | 95 or more | 100 | 100 | 100 | pass |
| Largest contentful paint | under 2.5 s | 0.90 s | 0.90 s | 0.90 s | pass |
| Layout shift | under 0.1 | 0 | 0 | 0.0001 | pass |
| First contentful paint | none set | 0.90 s | 0.90 s | 0.90 s | |
| Total blocking time | none set | 0 ms | 0 ms | 0 ms | |
| Speed index | none set | 1.31 s | 0.90 s | 1.04 s | |

All nine runs scored 100 in all four categories; total blocking time ranged 0 to 8 ms. Largest element on all three pages: `h1#hero-title > span.block`, the text "You pay us ₹0." On `/` that text is painted under the intro overlay, so the visitor cannot see it at 0.9 s. Raw: `raw/lh-home-{1,2,3}.json`, `raw/lh-off-{1,2,3}.json`, `raw/lh-solo-{1,2,3}.json`, summary `raw/lh-summary.json`.

### Comparison runs, one each

| Run | Perf | A11y | BP | SEO | FCP | LCP (element) | TBT | CLS | Speed index |
|---|---|---|---|---|---|---|---|---|---|
| `/`, throttling really applied | 90 | 100 | 100 | 100 | 2.04 s | 2.14 s (hero sentence, under the overlay) | 36 ms | 0 | 7.00 s |
| `/?loader=off`, throttling really applied | 99 | 100 | 100 | 100 | 1.55 s | 1.55 s (hero sentence) | 0 ms | 0.0177 | 2.48 s |
| `/`, desktop | 100 | 100 | 100 | 100 | 0.24 s | 0.24 s | 0 ms | 0.0064 | 0.41 s |
| `/?loader=off`, desktop | 100 | 100 | 100 | 100 | 0.25 s | 0.25 s | 0 ms | 0.0002 | 0.31 s |

With throttling really applied, `/` sits exactly on the performance limit of 90, pulled down by speed index 7.0 s: the intro covers the page for that long. Raw: `raw/lh-home-devtools.json`, `raw/lh-off-devtools.json`, `raw/lh-home-desktop.json`, `raw/lh-off-desktop.json`.

### Lighthouse audits below 0.9

| Audit | Score | Where | Cause in this code | Smallest fix |
|---|---|---|---|---|
| `unused-javascript` | 0.5 | all runs: 34 KiB (21 KiB on the solo page) | `chunks/870-…js` is framer-motion, 54.3 KB transferred. It is imported for `MotionConfig` (`src/app/providers.tsx:3`) and the card fade (`src/components/trips/TripsSection.tsx:3`, `:66-84`). | Finding 4. |
| `legacy-javascript-insight` | 0.5 | all runs: 11 KiB | `chunks/117-…js` carries Next.js 14's own polyfills (`Array.prototype.at`, `flat`, `flatMap`, `Object.fromEntries`, `Object.hasOwn`, `trimStart`, `trimEnd`). Not app code. | None in this code. It goes with a Next.js upgrade. |
| `render-blocking-insight` | 0 | all runs: estimated 220 to 300 ms (790 to 870 ms with real throttling) | Two blocking stylesheets: the main one (8.3 KB) and `692ee5e89d208922.css` (0.9 KB), which is only `src/components/HeroBudget.module.css`. | Finding 7. |
| `network-dependency-tree-insight` | 0 | all runs | The same two stylesheets chained behind the HTML; longest chain 33 ms on localhost. No other origin is involved. | Same as above. |
| `mainthread-work-breakdown` | 0.5 | `/` run 1 only: 2.2 s (run 2 was 1.5 s; runs 2 and 3 score 0.9 or more) | The intro. Style and layout is the largest group, 1.1 s of the 2.2 s. | Finding 5. |
| `mainthread-work-breakdown` | 0 | `/`, real throttling: 3.7 s | The intro again: style and layout 1.6 s. | Finding 5. |
| `speed-index` | 0.32 | `/`, real throttling: 7.0 s | The intro covers the page for 5.6 s. | Finding 1. |
| `first-contentful-paint` | 0.83 | `/`, real throttling: 2.0 s | Network time for the HTML and the blocking CSS on slow 4G. | Findings 3 and 7 shorten it. |

Accessibility, best practices and SEO have no failing audit.

### The intro at 360x740, CPU slowed through CDP (3 runs each)

| CPU | Average frames per second | Worst frame | Frames over 50 ms | Frames over 33 ms | Frames in the drive | Verdict |
|---|---|---|---|---|---|---|
| 1x | 60.1 | 16.8 ms | 0 | 0 | 290 | smooth |
| 4x | 57.5 to 59.0 | 50 to 67 ms | 0 to 2 | 2 to 3 | 277 to 284 | acceptable |
| 6x | 56.3 to 57.3 | 83 to 100 ms | 2 to 3 | 3 | 271 to 276 | acceptable, not smooth |

The slide-out at the end ran at 55.6 to 60 fps, worst frame 16.8 to 50 ms. Raw: `raw/intro-frames.json`.

Plainly: at 4x it would look smooth apart from a stutter in the first 0.15 s and one hitch later. At 6x it holds 56 fps on average but 9 to 13 frames are late and the same two hitches are longer, so it reads as slightly uneven, not janky. This verdict is optimistic for a real low-end phone, because the throttle does not slow rasterising (see limits).

### Responsiveness at 390x844

| Input | 1x | 4x (4 runs) | 6x | Result |
|---|---|---|---|---|
| Slider drag, input to next frame, median | 3.4 ms | 10.4 to 11.8 ms | 17.1 ms | pass at 4x |
| Slider drag, 95th percentile | 6.9 ms | 26.8 to 29.7 ms | 45.4 ms | pass at 4x |
| Slider drag, worst single input | 9.9 ms | 41.8 to 78.6 ms | 81.3 ms | |
| Frames while dragging | 60 fps | 59.4 to 59.8 fps, worst 33 to 50 ms | 57.9 fps, worst 50 ms | pass |
| Long tasks while dragging | 0 | 0 or 1 (54 ms) | 2 (55, 58 ms) | |
| Tap on All / Solo / Couple / Corporate, tap to painted frame | 24 to 40 ms | 40 to 96 ms | 56 to 112 ms | pass at 4x |
| Long tasks after a tap | 0 | 0 to 2 (58, 61 ms) | 3 (62, 70, 83 ms) | |

Every tap is under the 200 ms "good" limit for interaction-to-next-paint and under 100 ms at 4x. The slider value follows the thumb inside two frames at 4x. Raw: `raw/interaction.json`.

### Layout shift in real use (PerformanceObserver, 4x CPU, 390x844 unless noted)

| Scenario | Layout shift | Result |
|---|---|---|
| First visit: load, intro, pop-up opens (390x844 and 360x740) | 0 | pass |
| First visit: answering the pop-up, "Show my trips" | 0; the pop-up changes height between steps (449 to 537 px) straight after each tap, which does not count | pass |
| Returning visitor (corporate, Mumbai, ₹20,000), fast network | 0.0173 | pass |
| Returning visitor, slow 4G, 4x and 6x | 0.0173 | pass |
| Link `/?loader=off&for=solo&budget=20000` | 0.0001 | pass |
| Link `/?loader=off&for=solo&budget=5000` (empty state) | 0 | pass |
| "Show all 12 trips" | 0; scroll position and the six cards above stay put, card 7 opens where the button was, the tap paints in 56 ms | pass |
| Web fonts arrive after first paint (held back 2.5 s) | **0.1412** | **fail** |
| Web fonts on throttled slow 4G (3 of 8 files land after first paint) | 0.0173 to 0.0177 | pass |

Raw: `raw/cls.json`, screenshots `raw/cls-*.png`.

### Weight of the first load (identical for a first visit, loader off, and a returning visitor)

| Type | Requests | Transferred | Uncompressed |
|---|---|---|---|
| HTML | 1 | 12.0 KB | 97.3 KB |
| CSS | 2 | 9.2 KB | 35.7 KB |
| JavaScript | 7 | 168.1 KB | 533.8 KB |
| Fonts (woff2) | 8 | 101.7 KB | 99.3 KB |
| Icon | 1 | 0.6 KB | 0.3 KB |
| **Total** | **19** | **291.6 KB** | 766.3 KB |

Headers: HTML, CSS and JS are gzip-compressed; the server sends no brotli even when asked. Static files carry `Cache-Control: public, max-age=31536000, immutable`. The HTML carries `s-maxage=31536000, stale-while-revalidate` with an ETag and answers 304 to a conditional request. HTTP/1.1. Nothing wrong here for `next start`; brotli and HTTP/2 come from the host, which is not set up yet. Raw: `raw/weight.json`.

## 2. Findings, most serious first

### 1. Important: on a first visit the page cannot be seen for 5.6 s after the app starts, and for 9 s on slow 4G

Where: `src/components/loader/Loader.tsx:14` (the inline script that shows the overlay), `:46` and `:80` (the clock and the Skip handler start only in the React effect), `src/components/loader/scene.ts:24` (`T_END = 4.8`), `Loader.tsx:56-62` (0.75 s slide, 800 ms timer).

Evidence:

| Moment, slow 4G, first visit | 4x CPU | 6x CPU |
|---|---|---|
| First paint: dark screen, wordmark, Skip | 2.00 s | 1.60 s |
| The drive starts (app has loaded and started) | 3.38 s | 3.46 s |
| The page is visible | 8.99 s | 9.13 s |
| The pop-up opens | 9.04 s | 9.18 s |

- With `?loader=off` on the same throttling the page paints at 1.58 to 2.02 s and the pop-up opens at 3.47 to 3.59 s. The intro costs a first-time visitor about 5.6 s of waiting on any connection. Raw: `raw/intro-timeline.json`, `raw/extra.json`.
- For 1.4 to 1.9 s the screen is dark and Skip is drawn but does nothing. Tapped at 2.18 s, it had no effect and the intro still ended at 9.02 s. Raw: `raw/extra.json` (`skipBeforeHydration`), `raw/extra-skip-before-hydration.png`.
- If the JavaScript does not arrive (requests to `/_next/static/chunks/` aborted), a first-time visitor has a dark screen with a dead Skip button after 8 s and for good. With `?loader=off`, or for a returning visitor, the same failure leaves a readable page. Raw: `raw/extra-no-js-first-visit-.png` against `raw/extra-no-js-first-visit-loader-off.png`.
- Lighthouse cannot see any of this: on `/` its recording ended at 1.28 s (`observedTraceEnd` in `raw/lh-home-2.json`), so the 0.9 s and the score of 100 describe a page the visitor is not shown.

Smallest fix, in the inline script at `Loader.tsx:14`, which already runs before first paint: (a) add a click listener there that removes `data-play`, so Skip and a tap work before the app has loaded; (b) add a timer there that removes `data-play` if the scene has not started after a few seconds, so a failed script load ends in the readable page. About six lines. The spec (section 8.3) says not to edit the loader, so this needs the owner's go-ahead. Whether 4.8 s is the right length for a first visit on mobile data is the founder's decision; the cost is the 5.6 s above.

Not a regression I can prove either way: I had no pre-redesign build to compare, and the spec describes the loader as frozen.

### 2. Important: layout shift 0.141 when the web fonts arrive after first paint

Where: `src/app/layout.tsx:8-20` (`next/font`, `display: "swap"`), `tailwind.config.ts:37-38` (the fallback stacks).

Evidence:
- With every `.woff2` held back 2.5 s: one shift of 0.1412 at 2.59 s, returning visitor and first visit alike. The headline goes from 171 px tall to 114 px, the hero sentence from 103 to 77 px, the hero section from 891 to 788 px, the page from 7,466 to 6,689 px. Raw: `raw/cls.json` (scenarios "fonts 2.5 s late"), `raw/cls-fonts-fallback.png`, `raw/cls-fonts-loaded.png`.
- Cause: the size-matched fallback faces that `next/font` generates are `src: local("Arial")`. On this machine both report `status: "error"` in `document.fonts` (Arial is not installed), so the text falls through to an unadjusted system font: Liberation Sans for the condensed headline face, Noto Sans for body. Raw: `raw/weight.json` (`returning.fonts`).
- On the throttled slow 4G runs most font files beat the first paint and the shift was 0.0173 to 0.0177, inside the target. So the size of this on a real connection depends on whether the fonts or the CSS finish first.

Android phones do not ship Arial either, so the same fall-through is likely there, with Roboto as the font that shows. I could not test that (see limits), which is why this is "important" and not "blocker".

Smallest fix to try: in `tailwind.config.ts:37` put a condensed face that exists on Android ahead of `sans-serif` (Android's `sans-serif-condensed`), then re-run `node cls.mjs` and check on a real Android phone. If that does not bring it under 0.1, `display: "optional"` on the two fonts removes the swap, at the price of system fonts on a slow first visit.

### 3. Important: four of the eight preloaded font files give the page nothing

Where: `src/app/layout.tsx:10` and `:16` (`subsets: ["latin", "latin-ext"]`), and the comment at `:7-8`.

Evidence:
- The four `latin-ext` files are 39.3 KB transferred (9.9 + 9.6 + 9.5 + 10.2 KB): 13% of the page's bytes and 4 of its 19 requests, all preloaded at high priority.
- They are loaded for the rupee sign, and the Barlow and Barlow Condensed files this build serves do not contain it. A lone "₹" set in each face at weights 400, 600 and 700 was drawn by a system font every time, while "A" came from the web font. All 58 rupee signs on the page are drawn by the system font. The only other non-ASCII characters on the page (– and ’) are in the `latin` files. Checked with Chrome's own report of which font drew each glyph.
- On slow 4G these preloads share the link with the blocking CSS and the JavaScript. In one run the 0.9 KB stylesheet finished at 1.985 s and first paint was at 1.996 s. Raw: `raw/intro-timeline.json` (`resources`).

Smallest fix: `subsets: ["latin"]` in both calls. That removes the four preloads. The `latin-ext` rules stay in the CSS, so a browser may still fetch those files later at low priority when it meets a "₹"; nothing changes on screen either way. Correct the comment at the same time. Side note, not a performance matter: every "₹" is in the phone's system font next to Barlow digits.

### 4. Minor: framer-motion is 54 KB of the 168 KB of JavaScript, for one fade

Where: `src/app/providers.tsx:3` (`MotionConfig`), `src/components/trips/TripsSection.tsx:3` and `:66-84` (`AnimatePresence`, `motion.li`, `layout="position"`).

Evidence: `chunks/870-…js` is 54.3 KB transferred, 155.7 KB uncompressed: 32% of the JavaScript and 19% of the page. Lighthouse counts 34 KiB of it as unused at load. Coverage: 72% of the file had not run when the pop-up opened, and 52% had still not run after a full visit (pop-up answered, slider moved, all four types tapped, "Show all", call-back form opened). Raw: `raw/weight.json` (`loaderOff.js`, `fullVisit.js`), `raw/lh-off-2.json`.

Smallest fix: switch to `LazyMotion` with `m.li` and load the feature set with a dynamic import, so only the small core is in the first load. A CSS transition would remove the library, but that changes how cards leave the grid, so it is a design decision. I did not measure either option.

### 5. Minor: the intro rebuilds its trees and lamps from HTML strings on every frame

Where: `src/components/loader/scene.ts:203` (`trees.innerHTML = h`, 30 to 32 `<use>` elements, every frame from 0.78 s on, although the trees are only seen through the tunnel mouth until 2.9 s) and `:249` (`props.innerHTML = h`).

Evidence:
- Main-thread time per frame of the drive: 3.2 ms at 1x, 10.1 to 10.9 ms at 4x, 15.0 to 15.4 ms at 6x, against 16.7 ms available. Style recalculation is the largest part (2.8 to 3.1 ms at 4x, 4.2 to 4.4 ms at 6x), then script, then layout. Raw: `raw/intro-trace-{1,4,6}x.json`.
- Re-applying each part of a frozen frame at 4x: the trees cost 3.1 to 4.5 ms, the lamps and signs up to 2.0 ms, every other part (LED paths, ribs, stripes, wall, car transform, car filter) under 0.1 ms each. Raw: `raw/intro-parts.json`.
- Tried the fix from outside, in the test browser only: keeping the `<use>` elements and updating their `transform` and `opacity`. At 6x the main thread fell from 15.0 to 15.4 ms per frame to 9.5 to 9.8 ms, style recalculation from 4.3 to 0.75 ms, late frames (over 20 ms) from 9 to 11 down to 2, and the average rose from 56.1 to 56.9 fps to 58.1 to 58.6 fps. Raw: `raw/intro-fix-probe.json`, script `intro-fix-probe.mjs`.
- The SVG blurs and the car's `brightness()` filter (`scene.ts:282`) are not the cost: removing them changed rasterising by less than the run-to-run spread (5.8 to 8.1 ms per frame in every variant). Raw: `raw/intro-parts.json` (`raster`).

What the fix does not remove, the two worst frames:
- 50 to 100 ms in the first 0.15 s of the drive. `src/lib/prefs.tsx:34-35` sets state after mount, the whole page re-renders under the overlay (24 to 46 ms of React work at 4x to 6x, with 8 to 14 ms of forced layout), and it lands on the first frames of the scene.
- One frame of 50 to 83 ms somewhere between 2.0 and 4.0 s: a V8 major garbage collection of 28 to 54 ms inside the scene's frame callback. Raw: `raw/intro-parts.json` (`longestTasks6x`).

Smallest fix: in `scene.ts`, create the `<use>` elements once and set their attributes each frame, as the probe does. The loader is frozen by the spec, so this also needs a go-ahead.

### 6. Minor: a returning visitor sees the default page first, then their own

Where: `src/lib/prefs.tsx:27-36` (saved choices are read in an effect, after the server's HTML has painted).

Evidence, saved choices corporate, Mumbai, ₹20,000, slow 4G: first paint at about 2.1 to 2.2 s shows the default sentence, "12 trips fit your budget", Delhi and ₹1,00,000. At 3.46 to 3.59 s it becomes the corporate sentence, "1 trip fits your budget", Mumbai and ₹20,000. The hero grows 26 px and the shift is 0.0173, inside the target. On a fast connection the swap comes at 0.5 s. Raw: `raw/cls.json`, `raw/cls-returning-390-first-paint.png`, `raw/cls-returning-390-after-prefs.png`.

No small fix: the server cannot know what is in the phone's storage. The numbers pass; this is listed because 1.3 s of the wrong city and count is visible on slow data.

### 7. Minor: a 0.9 KB stylesheet is a second render-blocking request

Where: `src/components/HeroBudget.tsx:6` imports `HeroBudget.module.css`, which Next.js emits as its own file, `692ee5e89d208922.css` (927 bytes transferred).

Evidence: Lighthouse's render-blocking audit puts 300 ms on this file in simulation. In one slow 4G run it was the last thing first paint waited for (finished 1.985 s, first paint 1.996 s). Raw: `raw/lh-off-2.json`, `raw/intro-timeline.json`.

Smallest fix: move the slider's rules into `src/app/globals.css`. One blocking request instead of two.

### 8. Note: nothing else loaded on first load is unneeded, with one exception

The page chunk (21.8 KB transferred) includes the intro's code and its 15.7 KB SVG string (3.6 KB once compressed). A returning visitor in the same browser session downloads it and never runs it. Splitting it out would save about 4 to 5 KB for those visits. Too small to act on. Raw: `raw/weight.json`.

## 3. What would make this feel slow on a ₹10,000 Android phone on 4G

In order of size, each from a number above:

1. The intro: 5.6 s before the page on every first visit, 9.0 s in total on slow 4G, with up to 1.9 s of dark screen where Skip is dead (finding 1).
2. Fonts: 101.7 KB, 35% of the page, of which 39.3 KB is never used (finding 3), and a visible jump of the whole hero if they land late (finding 2).
3. A fast slider drag at 6x. Each slider step takes 17 to 22 ms from the input to the end of its frame at 6x (median and average), more than one frame, so on a phone that slow a quick drag will drop to roughly every other frame. At 4x each step takes 11 to 14 ms and fits. The work is the whole page re-rendering on each step: every one of the 12 cards reads the budget from context (`src/components/trips/TripCard.tsx:27`) only to build its WhatsApp link. Not listed as a finding because 4x passes; it is the first place to look if a real phone shows the slider lagging.

## 4. What I could not measure

- **A real phone.** No device was used. GPU rasterising, heat throttling, low memory and a real radio are all absent. No field data exists either: the site is not deployed, so there is no 75th-percentile figure for any Core Web Vital.
- **Rasterising on a slow phone.** CDP CPU throttling slows only the page's main thread. Rasterising the intro took 6.6 to 7.4 ms per frame on this machine's threads at full speed, more than the main thread's 3.2 ms at 1x. On a phone that work goes to a GPU I could not simulate. If it is slow there, the intro will be worse than the table says. This is the main reason the intro verdict is "acceptable" and not "smooth".
- **The fallback font on Android** (finding 2). This machine's fallback is Liberation Sans and Noto Sans; a phone's is Roboto. The 0.141 is this machine's number.
- **Scrolling smoothness.** Scrolling is done off the main thread, which the throttle does not slow, so a number from here would mean nothing.
- **The old build.** I had no pre-redesign build, so "not worse" rests on the baseline figures in the brief.
- **Production hosting.** `next start` on localhost over HTTP/1.1 with gzip. Brotli, HTTP/2 and real latency from India to the host will change the load times, in both directions.
- **A finger-speed drag.** The test delivered about 21 slider steps a second; a finger can deliver 60. The per-step cost is measured, the frame rate of a fast drag at 6x is worked out from it, not observed.
- **Confidence intervals.** Three runs per condition. Ranges are given, not intervals. The machine was shared during the runs (load average 2.3 to 3.6 on 12 cores).
- **Not tested:** the pop-up's own slider, the call-back form, typing, landscape, the two alternate themes.

Two quirks of the harness, so nobody trips on them: Chrome's Event Timing reported no entries for the slider's `input` events during a touch drag, so the slider times come from the stopwatch in `interaction.mjs` (input event timestamp to the end of the next frame's work on the main thread; it leaves out compositing). And Chrome marked some shifts as "after input" in runs where no input was sent; in the scenarios with no input the table counts every shift. Only shifts that follow a real tap (the pop-up's steps, "Show all") are left out, as the metric defines.

## 5. Files

| File | What it is |
|---|---|
| `lh.sh`, `lh-summary.mjs` | The 13 Lighthouse runs and the summary. |
| `intro.mjs` | Frame times for the intro at 1x, 4x, 6x; traces; the slow 4G timeline. |
| `intro-parts.mjs` | Cost of each part of a frame; filters on and off; the longest frames. |
| `intro-fix-probe.mjs` | The tree-reuse fix tried from outside the source. |
| `interaction.mjs` | Slider drag and switch taps. |
| `cls.mjs` | Layout shift in the four real-use scenarios. |
| `weight.mjs` | Requests, sizes, headers, fonts, JS and CSS coverage. |
| `extra.mjs` | Skip before the app loads; scripts that never arrive; loader off on slow 4G. |
| `lib.mjs` | Shared helpers. |
| `raw/` | Every raw result named above. |

Run any script from this folder with `node <script>` after `export PATH="$HOME/.local/bin:$PATH"`. The server must be up on port 3240.
