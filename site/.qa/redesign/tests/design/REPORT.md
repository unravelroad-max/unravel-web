# Design review: "Valley bill" redesign

Reviewed 2026-12-19 against the production build at `http://localhost:3240`. Nothing under `site/src` was edited, and the server was not rebuilt or stopped.

All evidence is in `/home/recruitkr-server/unraveled road/site/.qa/redesign/tests/design/`. Every file name below is in that folder. Component paths are under `/home/recruitkr-server/unraveled road/site/src/`.

## Verdict

1. **Founder's brief: met on colour, not yet on phones.** Blue 64%, beige 31%, orange 3% over the whole phone page, no yellow outside the intro, and the page-to-beige lightness gap is 0.07 against 0.64 before. "You pay us ₹0" and the per-person price are obvious. The phone layout has one defect the founder will see in the first second: the floating WhatsApp button sits on working controls at every phone width.
2. **Memorable: the top two thirds, yes.** The orange ₹0 tag and the ticket with a bill are specific to this product. Meet-ups, Trust and the end of the page are plain type on blue and could belong to any site.
3. **Ready to show: hold.** One blocker and four important fixes, roughly half a day of work. Hallmark's linter still exits with open items, so by its own rule the redesign is not finished.

## Scores

| Tool | Result |
|---|---|
| Impeccable critique. DEGRADED: single-context (delegated read-only run). Scored by hand; detector and launcher not run, as instructed. Questions skipped: delegated run. | **25 / 32, "Good"** (78%). Two heuristics marked not applicable for a one-page persuade surface. |
| Impeccable audit dimensions | Theming 4, Responsive 3, Accessibility 3 (design-level checks only), Implementation integrity 3. Performance not scored here. |
| Hallmark linter | **5 FAIL, 1 REFLEX, 2 WARN, 1 NOTE**. Before the redesign: 29 FAIL, 5 REFLEX. Kept: links 8/8, fields 7/9 (2 dropped on record), handlers 21/22. Output: `sloplint.txt`. |
| Hallmark, after sorting real from expected | Outside the frozen intro: **0 real FAIL, 1 real REFLEX (gate 79), 1 judged REFLEX (gate 9)**, 2 false readings, 3 expected. |

Impeccable heuristic scores (0 to 4):

| # | Heuristic | Score | What holds it back |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Field errors stay on screen after the field is corrected; "See them" shows when no trips fit |
| 2 | Match with the real world | 3 | "₹ = ₹" needs its caption to make sense; Personalise is an unlabelled icon on a phone |
| 3 | User control and freedom | 3 | The floating button cannot be moved or dismissed and covers content |
| 4 | Consistency and standards | 3 | The price caption sits beside some prices and under others at 360 |
| 5 | Error prevention | 3 | Solid: fixed +91, digit hint, bounded slider |
| 6 | Recognition rather than recall | 4 | The switch stays in view, the filter line restates the choices, the dialog names the trip |
| 7 | Flexibility and efficiency | n/a | |
| 8 | Aesthetic and minimalist design | 3 | The lower third is one colour with seven dashed lines on one screen |
| 9 | Error recovery | 3 | Good not-sent state with a WhatsApp fallback; stale error text |
| 10 | Help and documentation | n/a | |

Cognitive load: 1 of 8 checks fails (a first visit passes through the intro, then a pop-up, before any content). Low.

## What works and must be kept

1. **The ticket.** One total, a perforation with punched notches, a bill with one right edge, the orange ₹0 tag, the earning below it. Measured at every width: the four amounts, the tag and the earning share one right edge to 0.1 px; cards in a row have equal heights and the perforations line up. It survives a three-line title and a seven-digit price with no overflow (`sheet-stress.png`, `stress-1440-card.png`).
2. **The colour system.** Role tokens only: no colour value, capital letters or letter-spacing in any component outside the intro. Mist and Dusk both swap in with one attribute and nothing breaks (`sheet-themes.png`).
3. **The hero panel.** City, a 46 px live budget, the slider and "12 trips fit" in one beige block. It is the product working on the first screen, not a picture of it.
4. **The honest states.** The empty state names the cheapest trip and offers "Raise budget to ₹9,000". The failed call-back says "Your request was not sent", takes focus and stays in view on a 420 px tall screen (box at 240 to 404).
5. **The phone top bar.** Only the 64 px switch row stays stuck, not the full 120 px.
6. **No sideways scroll at any of the ten sizes tested** (320 to 1920, and 844 x 390). Every control is at least 44 x 44. Every tab stop shows a 2 px ring.
7. **All hover, focus and pressed states exist** and match the spec (`sheet-hover.png`): pressed primary is `#db5d16` and moves down 1 px.

## Findings

### Blocker

**B1. The floating WhatsApp button covers working controls on the first phone screen, and money figures while scrolling.**
- Where: `components/FloatingWhatsApp.tsx:18`, phone widths, every state.
- Evidence, first screen:

| Width | What is under the button | Picture |
|---|---|---|
| 320 x 640 | The slider thumb at its default position (10% of the slider). Two orange circles overlap and the thumb cannot be seen or grabbed. | `w320-fold.png` |
| 360 x 740 | The word "them" in "See them" (14% of the count link) | `w360-fold.png` |
| 390 x 844 | "Plan on WhatsApp" (4%) and "Call me back" (10%) | `w390-fold.png` |
| 412 x 915 | "Call me back" (3%) and the placeholder note | `w412-fold.png` |

- Evidence, scrolling in 24 px steps (`float.json`): something is under the button at 66% of positions at 360, 69% at 390 and 60% at 412. A control is under it at 18 to 22% of positions. The thing it covers most often is the ₹0 tag (21 to 22 steps), then bill amounts. The signature is what the button hides (`slice-390-03.png`).
- Fix: on phones, show the button only where no action is already on screen. Hide it while the hero or the Trips section is in view (both carry their own WhatsApp button on every screen), and show it over How we earn, Meet-ups, Trust and the footer. Two IntersectionObservers on `#trips` and the hero section in `FloatingWhatsApp.tsx`; the sections are tall, so it will not flicker. This changes one sentence of spec 4.2 ("on screen throughout"), whose purpose, an action always in reach, still holds. It also brings orange on the first 390 screen down from 7.5% to about 6.8%.
- If the founder wants it always visible: there is no position at the bottom right that clears a right-aligned column of amounts. Say so rather than shrink it.

### Important

**I1. Call-back form: error messages stay after the field is corrected.**
- Where: `components/CallbackDialog.tsx` (inputs at lines 187 and 221), 390 and 1440.
- Evidence: `sheet-390-cb2.png`, second frame. The name field holds "Asha Verma" and the phone field holds a valid number; both still have a red border and "Enter your name, in letters only." They clear only on the next submit.
- Fix: clear a field's error in its own `onChange`. Keep the 2 px `danger` border and icon for the fields that are still wrong.

**I2. Hallmark is not closed: the linter exits 1.**
- Gate 79, real: at 1440 x 900 the hero's last line ends at y 627 and the next heading starts at y 832, a 205 px band with a dashed line in the middle (`w1440-fold.png`). The hero pads 145 px above and below its content. Fix in `components/Hero.tsx:30`: give the hero more mass instead of less height, since gate 44c needs the next section to start at 760 or later (it starts at 772 now). Raise the panel's padding from 28 to 32 px and the lead to its 20 px step at 1280, or move the placeholder note out of the hero column. Recheck 44c after.
- Kept handler, false reading but still open: the linter wants `onClick={finish}`. The button is now `onClick={showMyTrips}` (`components/OnboardingDialog.tsx:217`), which sets the choices and calls `finish()` at line 117. Verified: after "Show my trips" focus is on `#trips-count` at both widths. Add one line to the stamp in `app/globals.css`: `/* Hallmark · dropped onClick={finish} · "Show my trips" now calls showMyTrips, which sets the choices and then finish (docs/REDESIGN.md section 7, F3) */`.
- Gate 9, judged: every seam is identical, 28 px + dashed line + 28 px on a phone and 60 + line + 60 on desktop (`spec.json`, "seams"). Either waive it in the stamp ("the dashed line is the one divider by design") or fix it with M3 below.

**I3. The first thing a first-time visitor sees is the darkest screen on the site.** *Partly taste.*
- Where: `--scrim` in `app/globals.css:41`; pop-up timing in `components/OnboardingDialog.tsx:44`.
- Evidence: the pop-up opens in the same 100 ms sample in which the intro is removed (`handoff.json`: the slide starts at 4,895 ms, and the overlay is gone and the dialog open at 5,669 ms at 390; 4,865 and 5,664 ms at 1440). The dimmed page measures lightness 0.582 against the dialog's 0.945: a gap of 0.363, past the 0.30 guardrail in `docs/PALETTE.md`, at 3.6 to 1. The orange buttons behind it turn brown, `#785653` (`handoff-390-real-final.png`). The calm page is on screen for under a second.
- Fix: lighten the scrim to the deep blue at 40% (`#21437566`; the gap falls to about 0.26), and wait 400 ms after the intro before opening the pop-up. Both are page-side. Record the new scrim value in `docs/PALETTE.md`.

**I4. At 360 the price caption sits beside a four-digit price and drops under a five-digit one.**
- Where: `components/trips/TripCard.tsx:53`, 360 wide (the most common Android width), also 320 and 1024.
- Evidence: `sheet-360-slices.png`. "₹8,500 per person, door to door" is one line and runs under the floating button; "₹11,200" has the caption below. Card heights are 520.6 and 540.6 in the same list. With mixed prices in one desktop row the price baselines differ by about 20 px (`stress-1440-card.png`).
- Fix: below 640 px, and whenever the card is narrower than about 340 px, always set the caption on its own line under the price (`flex-col` instead of `flex-wrap`). It already looks right that way at 1024 (`crop-1024-trips.png`).

**I5. The project's own rules still order the old design.**
- Where: `/home/recruitkr-server/unraveled road/CLAUDE.md` rule 13 and its "highway signage" section; `site/CONTRACTS.md` lines 59, 93 to 115 (kinetic yellow, `Milestone`, `RoadSpine`).
- Why it matters: the next developer or agent is told to keep a dark theme with a yellow accent, which breaks the founder's colour rule.
- Fix: apply `docs/REDESIGN.md` section 11 and the "Close" step of section 12.

### Minor

**M1. 320 wide: the selected "Corporate" pill has almost no side padding**, and the lead ends on "pay us." (`sheet-narrow-tab.png`, first frame). `components/TopBar.tsx:81`. Fix: below 360 px set the switch labels at 16 px, or let the selected option take `flex: 1.2`.

**M2. A phone on its side: the two-row top bar takes 120 of 390 px (31%)**, and the first screen holds no control and no price (`sheet-768-land.png`). `components/TopBar.tsx`. Fix: for `(orientation: landscape) and (max-height: 480px)`, drop the header's row gap and padding so it is 96 px, or start the page scrolled past the wordmark row. Low priority.

**M3. Two dashed lines in a row at the end of Meet-ups and of Trust.** *Taste.* The list's closing line is followed 60 to 130 px later by the section line (`slice-390-07.png` shows seven dashed lines on one phone screen). `components/MeetUps.tsx:74`, `components/Trust.tsx:49`. Fix: remove the line after the last row in both. The spec asks for it in 4.7; it reads better without.

**M4. "See them" stays when no trips fit** ("No trips fit. Cheapest is ₹8,500 … See them", `sheet-390-states.png`, first frame). `components/Hero.tsx:83`. Fix: at zero, change the right-hand words to "See it". This is a copy change, so it needs the founder's yes.

**M5. "By sending this, you ask us to call you on this number." stays when there is no send button** (the not-switched-on state, `sheet-390-cb2.png`, third frame). `components/CallbackDialog.tsx:293`. Fix: render it only when the submit button is rendered.

**M6. Keyboard order on desktop does not follow the eye.** Tab goes Personalise, Call me back, then the switch, which sits to their left (`spec.json`, "tab1440.fwd"). `components/TopBar.tsx`. Fix: put the radiogroup before the actions in the DOM and place it with the grid on a phone.

**M7. Four corporate trips leave one card alone on a second row at 1440** (`sheet-1440-states.png`). Data, not layout; it goes away with real trips. No fix now.

**M8. The select uses the browser's own arrow**; the approved preview drew a thin chevron. *Taste.* `.field` in `app/globals.css`.

**M9. Hallmark finish check F16:** `caret-color` and `scrollbar-color` are not set. Add `caret-color: var(--ink)` to `.field`.

### For the founder, not the developer

**F1. The hand-off from the intro works, but it is the one hard edge left.** The scene slides down as a curtain over 0.75 s. Its top edge is the intro's sky, `#081f4d`, lightness 0.254; the page above it is 0.866. That is a gap of 0.612 at 10.7 to 1, the same size of jump that was rejected in the first palette (0.642), moving down the screen for under a second (`handoff-390-real-09.png`, `handoff-1440-real-10.png`). It reads as intended, and the page's deep-blue top bar is close to the intro's sky, which helps. But `docs/PALETTE.md` says "the page is that sky", and it is not: the intro's sky is deep navy. To make that true the intro's sky would have to end lighter, and the intro is frozen. The Skip button and the wordmark plate also ride down with the scene. Nothing on the page side needs to change beyond I3.

**F2. The page ends on three paragraphs and a footer.** *Taste.* Meet-ups and Trust are 97% blue for 1,300 px with no beige and no number (`slice-390-07.png`), and the last section has no action; only the floating button is left. Hallmark's rule forbids a redesign from adding a section, so this is the founder's call: a closing "Plan on WhatsApp / Call me back" row above the footer, and one real photo of the cab in Trust (the spec, 2.2, already names that as the first place a photo would earn its weight).

**F3. "Call me back" cannot succeed in this build.** No webhook is set, so the form always ends in "not sent". It is honest, but it is one of the two actions the page exists for. Set `CALLBACK_WEBHOOK_URL` before the founder taps it.

## Hallmark linter, line by line

| # | Finding | File and line | Verdict |
|---|---|---|---|
| 1 | FAIL 40, contrast 2.96 to 1 on "All", 1280 | rendered page | **False reading.** The linter's browser has the pop-up open and the text is behind its backdrop. Recomputed with the scrim: 2.8 to 1. Without it: 9.35 to 1. The spec (8.3) predicted this. |
| 2 | REFLEX 79, 205 px of nothing under the hero, 1440 | `components/Hero.tsx:30` | **Real.** See I2. |
| 3 | WARN F25, 442 words shown at 1440 are hidden at 375 | `components/trips/TripsSection.tsx:65` | **Expected.** The phone shows 6 cards, then "Show all 12 trips". All twelve are reachable. |
| 4 | NOTE 58, 225 words on one screen at y 2400 | trip grid | **Note only.** The words are the owner's. |
| 5 | FAIL 48, colour literal `bg-[#0b0d10]` | `components/loader/Loader.tsx:97` | **Expected**, frozen intro. |
| 6 | FAIL 67, capitals tracked 0.35em | `components/loader/Loader.tsx:104` | **Expected**, frozen intro. |
| 7 | FAIL 67, "Skip" in tracked capitals | `components/loader/Loader.tsx:111` | **Expected**, frozen intro. |
| 8 | FAIL kept, handler `onClick={finish}` gone | `components/OnboardingDialog.tsx:217` | **False reading**, renamed. Needs the stamp line in I2 to clear. |
| 9 | WARN kept, pages not compared | `.hallmark/before.json` | **Tool limit.** The record was taken on port 3299, the build is on 3240. Checked by hand: all 20 recorded links are in the new page; the only missing headings are the four "KM" stones (dropped on record) and the dialog question, which is drawn in the browser and is in `popup-390-1.png`; the only missing figures are the stone numbers. |

Judged gates walked by eye: 6b, 8, 23, 29, 38iii, 44a to 44d, 46b, 47c, 54, 63, 66, 69, 70, 77, 78, 80 to 85 pass or are waived on record. 44b at 1280 x 800: headline, sentence, both buttons and the panel are all on screen. 44c: the next section starts at y 772. 78: section headings are 52 px. Gate 9 is open (I2).

Finish review, first word: **fix**. Does the stamp describe the page: yes, down to the Trips section; the idea stops there (F2). What the old page did better: nothing a visitor could do or find is harder now. Must not be diluted while fixing: the single right edge of the bill ending in the orange ₹0.

## Colour share

Pixels classified by hue and chroma in OKLCH (`colour.py`). The remainder to 100 is anti-aliasing.

| Screen | Blue | Beige | Orange |
|---|---|---|---|
| Phone, first screen, 390 x 844 | 56.8% | 35.0% | **7.5%** |
| Phone, first screen, 360 x 740 | 58.1% | 38.6% | 2.6% |
| Phone, first screen, 412 x 915 | 59.8% | 32.6% | 7.1% |
| Phone, whole page, 390 | **64.2%** | **31.1%** | **3.3%** |
| Phone, whole page, 360 | 65.4% | 30.0% | 3.1% |
| Phone, a trip card on screen (390) | 52.6% | 43.1% | 3.6% |
| Phone, Meet-ups and Trust (390) | 97.3% | 1.3% | 0.6% |
| Desktop, first screen, 1440 x 900 | 82.6% | 14.8% | 2.2% |
| Desktop, whole page, 1440 | 77.4% | 19.9% | 1.9% |
| Desktop, two rows of cards on screen | 58.7% | 36.0% | 4.2% |

- Against 60:30:10: the whole phone page is 64:31:3, which is the brief with orange kept as a signal. Blue leads beige on every screen.
- Orange on the first 390 x 844 screen is 7.5%. The spec's target is about 5% and its ceiling is 8%. It peaks when the full-width "Plan on WhatsApp" button, the headline tag and the floating button are all in view. B1's fix lowers it.
- **Yellow: none.** The only pixels that classify as yellow or yellow-green are anti-aliased edges where dark text meets an orange fill: at most 0.045% of a screen, the largest connected group is 23 pixels at double density, and all of them are within 4 px of an orange shape. Checked on the default palette, Mist and Dusk.

## Phone page length (390 x 844, All travellers, Delhi, ₹1,00,000)

| | y | Screens down |
|---|---|---|
| Hero | 120 | 0 |
| How we earn | 908 | 1.1 |
| Trips (6 cards, 3,431 px, 51% of the page) | 1,597 | 1.9 |
| Meet-ups | 5,028 | 6.0 |
| Trust | 5,808 | 6.9 |
| Footer | 6,345 | 7.5 |
| **Total** | **6,689** | **7.9** |

After "Show all 12 trips": 9,804 px (11.6 screens); Meet-ups at 8,143, Trust at 8,924. Solo up to ₹20,000: 4,479 px. No trips fit: 3,694 px. Other widths: 320 is 7,398 px, 360 is 6,961, 412 is 6,676.

## Build against the spec (REDESIGN.md section 4) and the preview

| Section | Result |
|---|---|
| 4.1 Top bar | Matches: wordmark 22 / 24 px, switch 416 px on desktop, 44 px options, sticky at -56 px on a phone. |
| 4.2 Hero | Matches sizes (h1 34 / 59 px at 390, 57 / 98 px at 1440; figure 46 / 60 px; buttons 52 px). Differs: the floating button sits on the buttons (B1); the browser's own select arrow (M8). |
| 4.3 How we earn | Matches. The h2 fits one line at 390 with 6 px to spare and balances to two lines at 320 and 360. |
| 4.4 Trips header | Matches. |
| 4.5 Trip card | Matches the preview closely. Height 500.6 or 520.6 at 390 (spec: about 505). Differs: caption wrap at 360 (I4). |
| 4.6 Empty state | Matches. |
| 4.7 Meet-ups | Matches; columns line up at 1440. |
| 4.8 Trust | Matches. |
| 4.9 Footer | Matches: 40 px above, 96 px below. |
| 4.10 Floating button | Matches the drawing; the overlap the spec "accepted" is larger than it assumed (B1). |
| 4.11 Pop-up | Matches: 358 px wide at 390, 448 at 1440. |
| 4.12 Call-back | Matches for empty, invalid and not-sent. Differs: stale errors (I1), stale note (M5). |
| Section 7 fixes | F1 passes (box at 240 to 404 of 420, focus on the box). F3 passes (focus on `#trips-count`). F2: no forward tab stop lands under the bar. |

## What I could not check

- A real phone, Safari or Firefox. Everything is headless Chrome with phone emulation.
- A real finger on the slider. Layout was checked, the drag gesture was not.
- The "Sending…", "Try again" and "Request sent" states: no webhook is set and I did not stub one.
- Whether control borders draw at the spec's 1.5 px on a real phone. In emulation and on any 1x desktop screen they draw at 1 px (measured in the pixels of `w390-fold.png`).
- Lighthouse, performance and screen readers. Folders for those reviews exist beside this one.
- Reduced motion, 200% text zoom, and long city names in the select.
- Impeccable's detector and launcher: not run, as instructed. The critique is one reviewer's read, without the independent second pass the skill asks for.
- Mist and Dusk beyond the top of the page, one card, the pop-up and the footer at 390.

## Notes on this review

- A second server is running on port 3299 and serves the old dark build. I did not start it and left it alone. I ran the linter against it once by mistake while trying to get the kept comparison; the before record in `.hallmark/` was not touched (still timed 14:19). I deleted the six files that run created (`.hallmark/compare.html` and five `localhost-3299` screenshots) because they showed the old build as "after". The output is kept as `sloplint-OLD-BUILD-on-3299-not-the-redesign.txt`. If a `.hallmark/compare.html` existed before 15:18, that run overwrote it and it is now gone; I could not tell whether one did. The linter also wrote its normal five `localhost-3240` screenshots into `.hallmark/shots/` at 15:08.
- Scripts: `shots.mjs`, `shots2.mjs`, `colour.py`, `sheet.py`. Data: `widths.json`, `states.json`, `handoff.json`, `float.json`, `stress.json`, `spec.json`.
