# Review fixes: front end

24 Dec 2026. Four independent reviews were run on the built site (design, accessibility, code and security, first-time visitor). The server-side findings are already fixed. This file lists every front-end fix, who owns it, and what was decided not to change. Line numbers come from the reviews and may have drifted: find the code by its selector or text.

Paths are under `/home/recruitkr-server/unraveled road/web/`. Reviewers' screenshots are in `tools/checks/review-design/shots/`, `tools/checks/review-a11y/out/` and `tools/checks/review-visitor/shots/`.

## Fixed rules for this pass

- The tunnel-and-car intro stays. Do not change its scene, vehicle, colours or length. Only the items marked S5 and R1 touch it.
- No prices, no "GST", no dates before February 2027, no invented facts. New wording is limited to what is written in this file; anything else you add must be listed in your report.
- Change only the files your section owns. Report anything needed elsewhere.
- After your fixes, the existing checks for your area must still pass: run them and fix what you broke.

## Shared contract (agent S builds it; R, C and P use it)

1. **Closing band.** `ur_closing(array $opt = [])` in `private_lib/render.php`, rendering `private_lib/partials/closing.php`: a navy band, left-aligned on phones and desktop, with a heading (default "Not seeing your trip?"), one line (default "Tell us where and when. If we don't have checked stays there yet, we'll tell you honestly."), a button "Plan my custom trip" linking to `/custom-trip/`, the "Chat on WhatsApp" link, and the reply-hours line. Options: `heading`, `text`, `quote` (true swaps the button for "Get my quote" opening the sheet, with optional `package`). On phones where the bottom bar is on, the button is the outline style; on desktop it is yellow. The heading uses the page family's display face; everything else is shared. Every page calls it once, just before `ur_page_end()`, except `/thank-you/`, the 404 and `/custom-trip/`.
2. **Shared heading styles in `base.css`:** `h2`, `h3` and `.ur-eyebrow` have one size, weight and width on every family (Anek Latin, normal width; eyebrow 14 px, weight 600, letter-spacing as on the road pages). Only `h1` and each family's signature object keep the family face. Family CSS must not restyle `h2`, `h3` or eyebrows.
3. **One ghost button size:** 48 px tall, 24 px side padding, everywhere.
4. **Sticky header from 1024 px** (in `base.css`), so "Plan my trip" stays on screen on desktop.
5. **Stand-in wording**, the same on Home and About: visible label "Photo of adi: not added yet"; `aria-label` "Photo of adi, not added yet".
6. **Main action label** is "Get my quote" everywhere (the header keeps "Plan my trip"). Where several appear in one list, the accessible name adds the trip ("Get my quote for Goa Couple Getaway") through visually hidden text.
7. **Count-ups:** never count a refund percentage or an age range. Any other count-up starts within 10% of its final value, and the real value stays readable to assistive technology the whole time (animate an `aria-hidden` copy, keep the true text in a `.ur-vh` span).

## S: shared files

Owns `public_html/assets/css/base.css`, `assets/css/intro.css`, `assets/js/site.js`, `assets/js/intro.js`, `assets/js/intro-gate.js`, `private_lib/render.php`, `private_lib/site.php` (inline script only), `private_lib/partials/*`, `public_html/.htaccess` (the inline-script hash only), `tools/checks/*.{sh,mjs}` at the top level, `README-BUILD.md`.

| # | Fix | Source |
|---|---|---|
| S1 | **If `site.js` does not load, the quote form and phone menu vanish.** The inline script sets class `js` before anything has loaded. Have `site.js` set a flag as its last line; extend the inline script to remove the `js` class on `load` when the flag is missing. Update the hash in `.htaccess` (`php tools/checks/csp-hash.php` prints it). No inline handlers: the policy blocks them. Test with `site.js` blocked: the form shows in the page and the menu links are visible. | code 3 |
| S2 | `site.js`: if `animate` throws inside `rise()` after words are hidden, `motionOff()` must also restore `.ur-word`. A throw inside `sent()` must not be swallowed: show the sent state or the honest failure. After closing the sheet, Forward must not leave `history.state.urQuote` set with the sheet closed. | code 20 |
| S3 | `site.js` `failed()`: on 429 and 403 use the form's own WhatsApp fallback text (the typed answers), not the server's generic link; keep the server link only for 503. Replace "tap to retry" with "try again". | code 5, a11y 22 |
| S4 | `intro.js` / `intro-gate.js`: honour `?loaderT=` only on `localhost` and `127.0.0.1`. | code 14 |
| S5 | **Intro hand-over and Skip.** (a) Skip, a tap, a click or Escape clears the cover in at most 300 ms (it takes 1.4 s today), and Escape works in the first 250 ms too. (b) The visible label reads "Skip intro", 16 px. (c) The Skip button disappears the moment the exit starts; it must not ride away on the scene. (d) The name plate must not flash in a fallback font: keep it hidden until the font is ready, or 300 ms, whichever comes first. (e) Add one line under the name plate, in the same style family, cream: "Small-group & couple trips across India." (f) Tunnel-exit white flash: lower its peak opacity from .85 to .6 and make its rise at least 400 ms. Nothing else in the scene changes. | visitor 1, design 3, a11y 8, 22 |
| S6 | Sticky header from 1024 px. | design 6 |
| S7 | Build the closing band, the shared `h2`/`h3`/eyebrow styles and the one ghost size (contract 1 to 3). | design 7, 8 |
| S8 | **Quote sheet.** (a) The send button's label follows the entry point: "Send — get my quote in 24 hours" whenever a trip is chosen or the sheet was opened as a quote; the "plan my custom trip" wording only when opened from a custom-trip control or when "Where to?" is filled with no trip chosen. It must not wrap to two lines at 360 px. (b) The Back / Next / Send row is pinned to the bottom of the sheet on phones so the action is always visible. (c) `html.js .ur-sheet` gets `scroll-padding-top:6.5rem` so Shift+Tab does not hide the focused field under the sticky head. (d) Date row: `grid-template-columns:repeat(auto-fit,minmax(9rem,1fr))` and `.ur-dates .ur-input{min-width:0}`; no sideways scroll in the sheet at 320 px with "Use exact dates" on. (e) On screens under 480 px tall the sheet head is not sticky and the bottom bar is hidden. | design 9, 10; a11y 2, 3, 9 |
| S9 | **Focus hidden under the phone bottom bar.** `@media (max-width:1023.98px){html{scroll-padding-bottom:calc(65px + var(--ur-s4) + env(safe-area-inset-bottom))}}`. Make the bar a `<nav aria-label="Quick actions">`. | a11y 1, 20 |
| S10 | Chips in forced-colours mode: `@media (forced-colors:active){.ur-chip input:checked+span{forced-color-adjust:none;background:Highlight;color:HighlightText;border-color:Highlight}}`. | a11y 4 |
| S11 | Travellers note: screen readers hear "We run groups of 8–10…" at 2 travellers because the hidden note is referenced. Keep the element rendered and empty; set its text only when the count is over 10. | a11y 7 |
| S12 | Sent state: add `aria-describedby` on the confirmation box pointing at the reference line. Announce "Sending…" through a `role="status"` element. Say "You're done." as the first words of the sent state, above the WhatsApp button. | a11y 10, 11; visitor |
| S13 | Phone header: source order must match the visual order (logo, Plan my trip, Menu). On trip pages the "Trips" nav link uses `aria-current="true"`, not `"page"`. | a11y 18, 22 |
| S14 | Footer year from `date('Y')`. | visitor |
| S15 | `lead-form.php`: the custom-trip field label reads "Where do you want to go?". Budget stays required (it is in the founder's specification). | brief |
| S16 | `tools/checks/routes.sh`: add `/robots.txt` and `/sitemap.xml` to the 200 list and `/about.php` to the 404 list. `tools/checks/e2e.mjs` (about line 54): the server's name message is now `Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )` and digits are accepted, so use a different refused name (for example `=Asha`). | backend |
| S17 | `README-BUILD.md`: document `'intro' => true`, `ur_closing()`, the shared heading rule, and the changed server behaviour (fresh token only for an old page; 429 only on the sixth send in 10 minutes; honeypot hits saved as spam). | — |

## R: road pages

Owns `public_html/index.php`, `thank-you.php`, `404.php`, `private_lib/pages/trip-waitlist.php`, `assets/css/road.css`, `assets/js/road.js`, `assets/img/road/`, `tools/checks/road/`.

| # | Fix | Source |
|---|---|---|
| R1 | **After the intro, the hero must already be at rest.** Today the circle is a flat navy disc for about a second, then fades in for 1.5 s. When the intro has played or been skipped, show the hero scene in its final state with no settle. The settle plays only on visits with no intro. | design 3 |
| R2 | Home trip filter: announce the result ("Showing N of 3 trips.") through a `role="status"` element. "Women-first" becomes the same control as on `/trips/`: a button with `aria-expanded` and a + / × mark, never filled like an active filter, note with no coloured stripe. | a11y 5, design 12 |
| R3 | Trip rows say "Get my quote" (contract 6). Under the small-group trip add "Groups of 8–10 · ages 18–35". Under the trips heading keep one line: "Price on request. It depends on your dates and stay; the quote is free." | design 23, visitor |
| R4 | Home "How it works": the step titles match the How it works page exactly. The "Why travel with us" pairing must read as a key, not a stray list item, and no step is paired with an unrelated reason: if a pairing does not fit, show the four reasons as their own short list after the steps. | design 16, visitor |
| R5 | Founder block: stand-in wording (contract 5). Directly after it add: "We're new. First departures are from February 2027, so there are no reviews yet. What protects you: you pay only to the business account, you get a numbered invoice, and your voucher comes within 2 hours of confirmation or you get a full refund." | visitor |
| R6 | Phone: the car must not park on top of a numbered stop (offset it about 20 px along the path); inset the road so stop dots are at least 8 px from the screen edge. | design 17 |
| R7 | Desktop 1440: halve the two road-only gaps of about 300 px (after the Meghalaya card, after "How it works"); the headline breaks as "Where every road / tells a story." | design 15, 22 |
| R8 | Meghalaya page: redraw the mist as soft-edged irregular bands (not two rounded bars), round the river gap into the hills, draw the bridge as a thick sagging root span with hanging roots. The "Coming Feb–Mar 2027" badge is an outline badge on navy. The car starts below the first screen. At 320 px the fourth place name must not be cut (`@media (max-width:359.98px){.rd-map li{font-size:1.125rem}}`). Do not change the spelling "Shnongpat": the founder is checking it. | design 13, 18; a11y 6 |
| R9 | `/thank-you/` with no reference: title "Nothing was sent | Unraveled Road". Print every `car.svg` URL through `ur_asset()`. `.rd-journey .ur-btn` may wrap when text is enlarged. | a11y 19, 15; code 8 |
| R10 | Use `ur_closing()` on Home and on the Meghalaya page (heading there: "Somewhere else in mind?") and remove the hand-built closing bands; the road still ends at the band. | design 7 |

## C: compass pages

Owns `public_html/trips.php`, `private_lib/pages/trip-open.php`, `assets/css/compass.css`, `assets/js/compass.js`, `tools/checks/compass/`.

| # | Fix | Source |
|---|---|---|
| C1 | **`/trips/` on phones must show a trip in the first screen.** At 390x844 the first trip row's name and facts are visible without scrolling. Order: heading, price line, "Who's travelling?" chips, then a dial of at most 220 px beside or above the starting-city chips, then the ledger. Move the four-line note about bearings below the ledger as a footnote. | design 4 |
| C2 | Heading: "Four trips, four directions." is untrue while Meghalaya is not open. Use "Three trips open. A fourth on the way." | visitor |
| C3 | **Trip page facts.** Rename "The measured facts" to "The facts". Order: Length, Departures, Price, Who it's for (and for a small-group trip "Groups of 8–10 · ages 18–35"). Drop "Region". Direction and straight-line distance become one line under the dial, not rows in the list. Add once near the price: "The price depends on your dates and stay; the quote is free." | design 5, visitor |
| C4 | Phone sticky strip: name a trip only when that row's top has passed under the strip, not at mid-screen. On screens under 480 px tall the strip is not sticky. Its reading may wrap when text is enlarged. | design 11; a11y 9, 15 |
| C5 | Count-ups (contract 7). Also fix the stuck figure: the count-up must read its target from a stored value, not from `textContent`, so a row that scrolls into view during a city change cannot settle on a mid-roll number. | code 19, a11y 17, design 14 |
| C6 | Changing the starting city announces "Bearings and distances now from Delhi." through the status element. Dial links for filtered-out trips get `aria-hidden="true"` and `pointer-events:none`. | a11y 12, 13 |
| C7 | "Cancellation policy" and "Payment terms" links on trip pages: `display:inline-block;padding-block:13px`. Dial link accessible names in normal case ("Goa", not "GOA"; capitals by CSS only). Remove the stray space in "See this trip : Goa…". | a11y 21, 22 |
| C8 | Women-first note: no coloured stripe; same look as on Home. | design 12 |
| C9 | Use `ur_closing()` on `/trips/` and on each trip page (there with `quote` true and the trip's slug) and remove the hand-built closing bands. | design 7 |

## P: one-person pages

Owns `public_html/how-it-works.php`, `about.php`, `payment-terms.php`, `cancellation-policy.php`, `privacy.php`, `custom-trip.php`, `assets/css/person.css`, `assets/js/person.js`, `tools/checks/person/`.

| # | Fix | Source |
|---|---|---|
| P1 | **Blocker: the four steps on How it works stay invisible for 1 to 2 s after scrolling into view, then appear out of order.** `html.motion li.ps-wait{opacity:0}` hides the whole step while its animation plays unseen. Exclude steps from that rule (`li.ps-wait:not(.ps-step)`), and make sure each step is visible within 300 ms of entering the screen, in order 1 to 4, also when the page is jumped to mid-way. | design 1 |
| P2 | Count-ups (contract 7): none on refund percentages, the "18–35" ages or "8–10". | design 14, a11y 17 |
| P3 | Big figures (`.ps-fig`) use `--ur-road-deep` on light backgrounds (5.4:1; today 3.1 to 3.4:1 at hairline weight). `--ps-fig:clamp(3rem,14vw,6rem)` on the steps so "30–50%" cannot run off a 390 px screen with wider text spacing. Figures may wrap when text is enlarged. | a11y 14, 15, 16 |
| P4 | About on phones: the headline and intro come first, the stand-in after them (or beside the headline at about 72 px). Stand-in wording (contract 5). | design 19 |
| P5 | Payment terms and Privacy: a figure's caption must add something, not repeat it ("30–50%" then "of the quote, when you accept it"). Remove the giant "0" on Privacy. | design 20 |
| P6 | Payment terms: say what decides 30 or 50 only if the founder's documents say it (`new DOCS/PRD.md`, `CLAUDE.md` section 6 rule 4); otherwise leave it. | visitor |
| P7 | `tools/checks/person/custom-form.mjs` (about line 111): digits are now allowed in names, so "Test 7 Custom" is no longer refused; use `=Asha` for the refused case. The server's name message is `Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )`. | backend |
| P8 | Use `ur_closing()` on How it works, About and the three policy pages; remove the hand-built cream closing bands. | design 7 |

## Decided not to change (founder's call, reported to him)

- The intro vehicle reads as a Suzuki Jimny to two reviewers; the scene, its colours and its 4.8 s length are unchanged.
- The intro plays once per browser session, not once per device.
- No prices on the site; the budget band stays required in the form.
- The three policy pages stay marked as drafts until the founder confirms the terms.
- "One person on WhatsApp, reply within 1 hour" (the founder's line) beside "usually within the hour" (the reply-hours line): left as written; flagged.
- No founder photo, surname, legal name or bank account name exists to show.
- The spelling "Shnongpat".
- The yellow button keeps no border.
