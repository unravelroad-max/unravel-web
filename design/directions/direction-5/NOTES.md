# Direction 5 — "The compass card"

## The idea

The four trips happen to lie in the four compass directions from Jaipur, where the company is based: Kashmir north, Jaisalmer west, Goa south, Meghalaya east. So the page is a compass, not a road: a dial on the first screen with each place at its true bearing, then a ledger of four bearings where the place name itself, set very large and light, is the picture (Meghalaya's name is unfilled because it is not open).

Swap test: another travel company's logo would not fit, because the dial only makes sense for a company in Jaipur selling these four places.

## How it answers the brief

| Brief | In the prototype |
|---|---|
| First screen says what, for whom, what next | Tagline, the supporting line, "Get my quote" (yellow) and "Chat on WhatsApp" (navy, green glyph), reply hours. The dial starts below them. |
| No photos, no prices | No images at all except the logo. A dashed empty frame under the trips says "No photographs here yet. We only show our own." Every open trip says "Price on request" and "Departures from February 2027". |
| Meghalaya must look different | Sand band with dashed edges, unfilled name, dashed dial and needle, "Coming Feb–Mar 2027" badge, "Join the waitlist" (a prefilled WhatsApp link). |
| Women-first is not a filter | It is a `<details>` that opens the note with "Join the list". Couples and Small groups are the only filters. |
| Yellow once per screen | Yellow is only "Get my quote". The phone action bar hides while the hero or closing buttons are on screen. Trip rows use outline buttons. |
| No road line, no timeline | The organising device is a dial and bearings. "How it works" is four quarter-turn dials, not a line of stops. |
| Type unlike a bookish serif over a grotesque | No serif. One characterful grotesque used at its extremes (heavy and condensed for headings, extra-light and condensed for place names), with a monospace for measured facts. |
| Shape | Square-shouldered buttons and fields (3 px), hairlines, circles for dials. No pills, no shadows, no cards. |
| Motion (one) | A compass needle that swings and settles: on each trip row as it scrolls into view, and on the hero dial towards the place you hover or tab to. |

## Sites really opened

Q'in Saba (travel), Casa Momo (hospitality), New World "Transparent Specimens" (unrelated), Toma Okugawa (unrelated), Dirt (unrelated, partly seen). Details, galleries and what was not seen are in `RESEARCH-NOTES.md`.

## Libraries

None. Plain HTML, one CSS file, one JS file, inline SVG.

## Fonts

| Family | File | Size | Licence |
|---|---|---|---|
| Bricolage Grotesque (variable: weight 200–800, width 75–100, optical size) | `fonts/bricolage-grotesque-var.woff2` | 131,548 bytes | SIL Open Font License 1.1, `fonts/OFL-BricolageGrotesque.txt` |
| DM Mono 400 | `fonts/dm-mono-400.woff2` | 14,820 bytes | SIL Open Font License 1.1, `fonts/OFL-DMMono.txt` |

Two families, two files, Latin subset as served by Google Fonts, self-hosted. The zero is not slashed in either (checked by rendering "2027 0O" large; Sometype Mono, Geist Mono, Red Hat Mono, Reddit Mono and Martian Mono were rejected for slashed zeros). The rupee sign and the star are not in these subsets, so "₹" and "★" in the form come from the device's own font.

## File sizes

| File | Bytes | Gzipped | Budget |
|---|---|---|---|
| `index.html` | 23,237 | 6,093 | — |
| `styles.css` | 17,838 | 5,371 | 40 KB: inside |
| `app.js` | 7,865 | 3,144 | 20 KB: inside |
| Fonts (2 files) | 146,368 | — | 4 files: inside |
| Logo SVGs used (2 + favicon) | 12,750 | — | — |
| Whole page | 208,058 bytes | — | 1 MB: inside |

Logo files are byte-identical copies from `design/logo/final/svg/` (`horizontal-colour.svg`, `horizontal-colour-on-dark.svg`, `favicon.svg`), checked with `cmp`.

## Checks (headless Chrome through Playwright, `file://` URL, no server)

| Check | Result |
|---|---|
| Sideways scroll at 390 and 360 px, page and both form steps | 0 px in all six cases. No element past either edge. Also 0 at 1024. |
| Touch targets under 44 px at 390 and 360 | None found among buttons, chips, form controls and standalone links. Links inside sentences ("Join the list", "Privacy policy", "Chat on WhatsApp" in the form) are text height and were excluded from the test. |
| Whole form by keyboard only | Passed: Tab to "Get my quote", Enter opens, month chosen by typing, travellers typed, radios by Space and arrows, Enter moves to step 2, errors appear, corrected, Enter sends, thank-you shows "Got it, Asha." |
| Errors | Say what to do ("Choose a month", "Enter a 10-digit mobile number", "Choose a start date on or after 1 February 2027"), focus goes to the first wrong answer, a summary offers WhatsApp, typed values stay. |
| Over-10 travellers note | Appears at 11 and above with the brief's exact words. Screenshot `screens/390-3b-form-over-10-note.png`. |
| Focus returns when the form closes | Passed for Esc, the Close button and the Back button (returns to the button that opened it). |
| Back button | Closes the open form and stays on the page. History length unchanged afterwards. |
| Reduced motion | Every element reports 0 s transitions and no animation; needles sit on their bearings; nothing is hidden. |
| Without JavaScript | "Get my quote" jumps to the form, shown whole on the page. The browser blocks a 5-digit phone number. A valid submit shows the thank-you panel (without the name) with the prototype note. Screenshots `screens/390-nojs-*.png`. Filter chips, stepper buttons and step buttons are hidden; Women-first still opens. |
| Contrast outside the brief's safe list | error on paper 6.17, error on white 6.32, road-deep on sand 5.01 ("Join the list"), road-deep on white 6.16, muted on white 5.43, footer note (cream at 85% on navy) 9.14. All above 4.5. |
| Console errors | None at either size. |

Frame rate: 60 fps, worst frame 17 ms, measured two ways with `requestAnimationFrame` frame gaps in headless Chrome: (a) at 390 px with the CPU slowed 4×, scrolling steadily through all the trip rows for 3 s while their needles swung; (b) at 1440 px during one hero needle swing. Only `transform` is animated. This is not a measurement on a real phone.

## Words I added beyond the brief (all need the founder's eye)

- Trips heading and line: "Four directions out of Jaipur." "North to the mountains. West to the desert. South to the sea. East to the hills, soon."
- Geography, one line per trip: "In the Himalaya." "In the Thar Desert." "On the Arabian Sea." "In the Khasi, Garo and Jaintia hills. Not open for booking yet."
- Directions, bearings and distances: North 354° 800 km, West 271° 480 km, South 190° 1,300 km, East 92° 1,600 km. Calculated as great-circle bearings and distances from Jaipur to Srinagar (803 km, 353.5°), Jaisalmer (484 km, 271.1°), Panaji (1,286 km, 189.5°) and Shillong (1,612 km, 91.7°), then rounded. The reference cities are my choice; the page says so and says "This is a compass, not a route."
- Dial caption: "Four trips, four directions from Jaipur, where we are based. Bearings and straight-line distances are approximate. This is a compass, not a route."
- "No photographs here yet. We only show our own. Distances are straight lines from Jaipur to Srinagar, Jaisalmer, Panaji and Shillong, rounded."
- "Any direction" on the custom-trip row; "92° · soon" on the dial.
- Filter status line ("Showing 1 small-group trip. Meghalaya is not open yet.").
- Form wording: "When and who", "Budget and you", "Next: budget and you", "Step 1 of 2", "Rather just talk?", the error messages other than the phone one, and the error summary.
- A "Trip" field at the top of step 1 (Not sure yet / the three open trips / A custom trip), prefilled from the button that opened the form. The brief's field list has no trip field; without one the WhatsApp message would not say which trip.
- Prefilled WhatsApp messages.
- The closing heading reuses the brief's voice example: "Price on request — we quote for your exact dates in 24 hours."

Marked stand-ins: the founder photo circle ("Stand-in, no photo yet"), the three policy links ("Stand-in links: these pages are not in the prototype."), the thank-you note ("Prototype: nothing was sent or saved. UR-2701-0042 is a sample number.").

## What is weak

1. It is honest but dry. With no imagery, the places are carried by a name, a direction and a distance. That may earn trust more than desire, and nothing on the page says "slow" outright; the calm is only in the type, the space and the settling needle.
2. The compass is measured from Jaipur. A visitor in Delhi sees bearings that are not theirs, straight-line kilometres can be misread as travel distance despite the caption, and the four reference cities are my assumption, not trip stops.
3. The heading weight is loud for "calm, soothing", and the font is heavy: one 132 KB variable file. It could be cut to a few fixed instances and roughly halved, but the tool for that is not on this machine.
4. On a phone the header takes about 108 px (logo row plus a link row), so a tall phone shows about three quarters of the dial on the first screen and Instagram's shorter window shows only its top edge.
5. The hero needle only turns on hover or keyboard focus. On a touch phone the dial is a still picture with four links.
6. Without JavaScript the prototype form submits with GET, so the answers appear in the address bar. The real site must POST to the server.
7. Labels in the dial and the bearing lines in the trip rows are 13 px monospace. They are captions, not body text, but they are below 16 px.

## What I did not check

- A real phone, Instagram's in-app browser, Safari or Firefox. Everything above is headless Chrome on Linux.
- Lighthouse scores, loading on 4G, largest-content paint.
- A screen reader. Roles, labels and focus order were checked by script only.
- The unfilled "Meghalaya" (text stroke with `paint-order`) and the `:has()` rules outside Chrome. Where `:has()` is missing, the form shows both the month and the date fields and the hero needle does not turn; nothing breaks.
- Whether the `wa.me` links open WhatsApp with the message (not clicked; no outside requests were made from the prototype).
- Date fields on a phone keyboard, 200% text zoom, forced-colours mode.
- Whether the founder agrees with the added words, the reference cities or the "Trip" field.
