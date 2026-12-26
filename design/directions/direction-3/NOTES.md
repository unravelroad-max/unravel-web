# Direction 3 — "One road, one person"

## The idea

The road in the logo comes loose from the mark, loops once across the first screen and then runs down the whole page as a single line: every trip is a stop on it, the four payment steps are stops on it, and it ends at one person, "Hi, I'm adi." A big travel site is a grid of cards; this is one road and one person, so the layout itself is the promise ("one person on WhatsApp for the whole trip").

Swap-the-logo test: the page depends on a road leaving this mark, on a not-yet-built dashed side road for Meghalaya, and on ending at a named founder. Another company's logo would not fit it.

## What is in the prototype

| Part | Notes |
|---|---|
| Hero | Tagline, the brief's supporting line, "Get my quote" (the only yellow on the screen), "Chat on WhatsApp", the hours line. |
| Trips (the chosen content section) | Goa, Kashmir, Jaisalmer as stops on the road, each with "Price on request" and "Departures from February 2027". Meghalaya sits off the road on a dashed side road, drawn in outline only, with "Coming Feb–Mar 2027" and "Join the waitlist". "Not seeing your trip? Plan my custom trip" is the last stop. |
| How it works | The brief's four steps as numbered stops. Each step carries one of the four exact "Why travel with us" lines. **The pairing is mine**, not the founder's. |
| Founder | The road ends at a marked photo stand-in and "Hi, I'm adi." |
| Footer | All items from the brief. |
| Quote form | Two steps, validation, over-10 note, thank-you with a visible "nothing was sent" note. |

Files: `index.html`, `styles.css`, `script.js`, `fonts/`. Checks and screenshots are re-run with `node tools/check.mjs` and `node tools/capture.mjs`.

## Sites really opened

Flighty, Polar, Bécane, Icebug (overlays only), Way (pop-up over the first screen). Details and what was not seen are in `RESEARCH-NOTES.md`. Note there: saaspo.com showed Obscura a security checkpoint and was then opened with the plain Chrome fallback named in the task.

## Libraries

None.

## Fonts

| Family | Use | File | Size | Licence |
|---|---|---|---|---|
| Besley (variable, 400–700) | Headings | `fonts/besley-latin-var.woff2` | 36,592 bytes | SIL Open Font License 1.1 — `fonts/OFL-Besley.txt` |
| Anek Latin (variable, 300–700) | Text, buttons, form | `fonts/anek-latin-var.woff2` | 44,796 bytes | SIL Open Font License 1.1 — `fonts/OFL-AnekLatin.txt` |

Two families, two files, Latin subset, downloaded from Google Fonts. Besley is a Clarendon: sturdy, a little old-fashioned, close to signage and printed route guides. Anek Latin is drawn by Ek Type in Mumbai and is narrow enough to keep lines readable beside the road on a phone.

First choice for text was Atkinson Hyperlegible Next. I dropped it after looking at it: its zero is always slashed, and "2027" appears about ten times on the page.

The Latin subset has no ₹, ★ or → glyphs. ₹ and ★ (form only) fall back to the system font; arrows are inline SVG.

## File sizes (uncompressed)

| File | Bytes | Budget |
|---|---|---|
| `index.html` | 24,462 | — |
| `styles.css` | 19,050 | 40 KB — within |
| `script.js` | 10,828 | 20 KB — within |
| Fonts (2 files) | 81,388 | 4 files — within |
| Whole page | 135,728 | 1 MB — within |

No images. All drawings are inline SVG.

## Motion

One signature motion: the road is built as far as you have read. Ahead of you it is a faint dashed line; as you scroll, the solid road extends and each stop fills in when the road reaches it. A built road stays built. It shows order in "How it works" and shows that the page is one route with an end.

Two small functional transitions also exist: the quote sheet rises 28 px when opened (0.24 s), and the action bar slides in (0.22 s).

With reduced motion requested: the road is fully drawn, every stop is filled, and there are no transitions or animations. Checked.

**Frame rate:** 60 frames a second, no frame over 16.8 ms, across a full-page scroll at 390×844. Measured by recording `requestAnimationFrame` timestamps while Playwright sent wheel events of 30 px every 16 ms from top to bottom (about 262 frames), once at normal speed and once with Chrome's CPU throttle at 4×. This is headless desktop Chrome on this machine. It was **not** measured on a phone.

## Checks done (`node tools/check.mjs`, all passed on the final files)

| Check | Result |
|---|---|
| Sideways scroll at 390 px | 0 px |
| Sideways scroll at 360 px | 0 px |
| Sideways scroll inside the open form, 390 px | 0 px |
| Tap targets on the page at 390 px | All at least 44 px (links inside a sentence excluded). Controls inside the form were not measured by the script; their CSS sizes are 48 to 56 px, and the consent tick box is 28 px inside a taller label. |
| Whole form by keyboard only | Passed: Tab to "Get my quote" (3 presses), Enter opens, errors on empty step 1 with focus on the first bad field, month by typing, travellers typed, city by arrow keys, step 2 focus, short number gives "Enter a 10-digit mobile number." and keeps the value, thank-you reached, next Tab is "Continue on WhatsApp". |
| Focus returns on close | Passed for Esc, the close button and the Back button. Focus goes back to the control that opened the form. |
| Back button | Closes the open form and stays on the page. |
| Reduced motion | Passed (see Motion). Screenshot `screens/390-6-reduced-motion-scrolled.png`. |
| Without JavaScript | The form is a normal section with both steps, native validation and a real submit button. Screenshots `screens/390-7-no-js-form.png`, `390-7b-no-js-full-page.png`. It posts to `quote.php`, which does not exist; a visible note says so. |
| Console errors | None at either size. |

Contrast of colour pairs outside the brief's safe list (computed with the WCAG formula):

| Pair | Ratio | Needs |
|---|---|---|
| Error text `#A3402A` on paper | 6.17:1 | 4.5 |
| Mist `#8FAFC9` on navy (one prototype note in the footer) | 5.98:1 | 4.5 |
| Success tick `#2F6B4F` on paper (graphic) | 6.15:1 | 3 |
| Focus ring road-deep on cream | 5.41:1 | 3 |
| Focus ring yellow on navy | 8.63:1 | 3 |
| Outline of a stop the road has not reached, mist on cream | 2.02:1 | Decoration only; the same stop is navy once reached and with reduced motion |

No colour outside the brief's table is used, except navy at 16% and 60% opacity for hairlines and the dimmed backdrop.

## Screenshots (`screens/`)

| File | What |
|---|---|
| `390-1-first-screen.png`, `1440-1-first-screen.png` | First screen |
| `360x640-first-screen-small-phone.png` | First screen in an in-app browser sized space |
| `390-2-full-page.png`, `1440-2-full-page.png` | Full page (road built, as after reading) |
| `390-2b-scrolled.png`, `1440-2b-scrolled.png` | Mid-scroll on a fresh load: road half built, action bar |
| `390-3-form-step1.png`, `1440-3-form-step1.png` | Form, step 1 |
| `390-3b-…`, `1440-3b-form-step1-filled.png` | Step 1 with 12 travellers: the over-10 note |
| `390-4-…`, `1440-4-form-step2-errors.png`, `…-4b-…-lower.png` | Step 2 with errors showing |
| `390-4c-keyboard-errors-focus.png` | Step 2 errors reached by keyboard, focus ring visible |
| `390-5-thank-you.png`, `1440-5-thank-you.png` | Thank-you state |

Two rounds of fixes were made after looking: (1) text font changed, link text that wrapped badly shortened, consent checkbox layout repaired, form spacing; (2) hairline where road pieces met, thank-you layout, hover colour brought back inside the palette, orphaned word in the supporting line.

## Stand-ins and things that are mine, not the founder's

- Logo mark: a drawn stand-in, labelled "logo stand-in" beside it. The name is plain text, not a wordmark.
- Founder photo: a drawn stand-in, labelled.
- Four trip drawings: mine, labelled on the page "Drawings, not photos. We have no trip photos yet." They are not checked against the real places.
- Request number UR-2701-0042: the brief's example, hard-coded, labelled as a sample.
- Wording I added: the WhatsApp prefilled messages; form labels ("When do you want to travel?", "Anything we should know?"); error messages other than the phone one; "Rather just talk?"; "Get a quote" on trip rows; "For: {trip}" in the form.
- "Join the waitlist" opens WhatsApp with a prefilled line. The waitlist page is not built.
- "Plan my trip" and "Plan my custom trip" open the same quote form. The custom trip page is not built.
- Policy links go nowhere; the footer says so.

## What is weak

1. **Phone trip rows are narrow and tall.** The road takes 44 px on the left, so trip text gets about 216 px. Each trip is about 225 to 250 px high and the four trips run past one screen.
2. **The hero drawing delays the headline.** On a phone the headline starts about 200 px down. On 360×640 both buttons fit but the hours line is cut.
3. **A road down the side can read as an ordinary timeline.** The loop and the dashed side road are what stop that; if they feel weak to you, the idea is weak.
4. **The drawings are small and simple.** Palm, peaks, dunes: they are honest, but close to icons, and carry less mood than photos will.
5. **On phones "Plan my trip" is inside Menu**, not visible in the header. I did this so the hero's yellow button has no rival. The brief lists it as a header item; lead to decide.
6. **Tablet widths (700–1179 px) were not designed.** They get the phone layout, larger.
7. **The desktop hero drawing is a fixed 1184×900.** On a short laptop screen (768 px high) the lower lane of the road falls below the fold.
8. **"Why travel with us" is not its own section.** Its four lines live inside "How it works". The fourth pairing ("Voucher…" with "Stays we've checked ourselves") is loose.
9. When the form opens, focus lands on the close button first (the browser's default), not on the first question.
10. "Who's travelling" and the Women-first note are not built.
11. Font preload links were removed because a `file://` page cannot preload fonts; the real site should add them back.

## Not checked

- Any real phone, iOS Safari, Firefox, or Instagram's in-app browser. Only headless desktop Chrome was used.
- Lighthouse scores and largest-content paint on 4G.
- Any screen reader.
- Text zoom at 200%, landscape phones, forced-colours mode.
- Older browsers: the page uses `:has()`, `text-wrap`, `inert` and `clip-path` with `max()`. Where `:has()` is missing both date controls show at once; the others were not tested.
- Frame rate on a phone.
- The "Continue on WhatsApp" link was read, not followed, so nothing was sent to the real number.
- The live unraveledroad.com page.
