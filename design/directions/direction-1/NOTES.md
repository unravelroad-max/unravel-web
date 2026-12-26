# Direction 1: the road leaves the circle

23 Dec 2026. Prototype only: `index.html`, `styles.css`, `app.js`, `fonts/`. Open `index.html` directly; there is no server.

## The idea

The logo is a road inside a circle, and the company is called Unraveled Road, so the road comes out of the circle and becomes the page's left margin: every trip is a stop on it, and the stretch to Meghalaya is drawn dotted because that road is not open yet. Everything else stays quiet (cream, one serif, one yellow button per screen) so the honest facts (price on request, 24 hours, one person on WhatsApp) do the persuading.

Swap test: with another company's logo the road would have nothing to come out of, and the dotted stretch only makes sense for a company that has one trip still to come.

## What is in the prototype

| Part | What it does |
|---|---|
| Hero | Tagline, supporting line, "Get my quote" (the only yellow thing), "Chat on WhatsApp", reply hours. A drawn scene in a circle; the road runs out of it. |
| Trips (the chosen section) | Goa, Kashmir, Jaisalmer as stops on the road, each "Price on request. Departures from February 2027." Meghalaya is a dashed outline stop with "Coming Feb–Mar 2027" and "Join the waitlist". Last stop: "Not seeing your trip?" "Who's travelling?" filters Couples / Small groups with CSS only; Women-first opens the brief's note and filters nothing. |
| How it works, founder and "Why travel with us" | Added because they were cheap and carry the trust content. Exact wording from the brief. |
| Quote form | Two steps in a bottom sheet (phone) or centred dialog (desktop). Validation with messages that say what to do, the over-10 note, thank-you state with a visible "Prototype: nothing was sent" note. Without JavaScript the same form shows at the foot of the page as one plain form. |
| After the hero | Phone: a docked bar with the yellow button and WhatsApp. Desktop: the header button turns yellow. So there is always exactly one yellow button on screen. |

Stand-ins, all marked on the page: the logo mark (strip at the top), the founder photo (hatched block), the three policy links and the privacy link (footer note, "stand-in link"), the request number UR-2701-0042 (thank-you note), `action="quote.php"` (HTML comment).

## Sites really opened

Details and screenshots in `RESEARCH-NOTES.md`.

- Banyak Surf Adventure (travel / outdoors), via One Page Love
- Postaway (travel-themed product), via One Page Love
- Counter Forms (type foundry, unrelated field), via Httpster
- Bauhaus Clock (software, unrelated field), via Httpster: first screen only
- Jacky Winter Gallery (art, unrelated field), via Httpster: first screen only

Not seen: Awwwards (answered "Forbidden"), Making Software (bot check), Ossa Wines (age gate only). Motion was not seen on any site: stills only.

## Libraries

None.

## Fonts

| Family | File | Size | Use | Licence |
|---|---|---|---|---|
| Young Serif (Bastien Sozeau) | `fonts/young-serif-400.woff2` | 26,992 B | Headings | SIL Open Font License 1.1 |
| Atkinson Hyperlegible Next (Braille Institute), variable 200–800 | `fonts/atkinson-hyperlegible-next-var.woff2` | 33,996 B | Text, buttons, form | SIL Open Font License 1.1 |

Two families, two files, Latin subset, downloaded from Google Fonts. The licence and the designer names are stated from memory of the Google Fonts listing; **I did not download or read the OFL text files**, and they are not in the folder. Confirm both before launch. The subset has no rupee sign and no arrow, so neither is used; "★" in "3★" falls back to a system font.

Why these: Young Serif is warm and a little odd, and has old-style figures that make "24 hours" and "30–50%" look written, not typeset. Atkinson Hyperlegible was drawn to be read in poor conditions, which is a phone in daylight inside Instagram. I avoided Fraunces because it is now the default on warm travel sites (the travel site I opened uses it).

## File sizes (bytes)

| File | Size | Budget |
|---|---|---|
| `styles.css` | 17,349 | 40 KB |
| `app.js` | 7,679 | 20 KB |
| `index.html` | 22,328 | |
| Fonts, 2 files | 60,988 | 4 files |
| Whole page | about 108 KB, no images | 1 MB |

## The one motion

Each stretch of road is wiped in as you scroll towards it (CSS `animation-timeline: view()` on `clip-path`), so the road is always being drawn just ahead of where you are reading. No JavaScript. Browsers without scroll-driven animation, and anyone asking for reduced motion, get the whole road drawn and still.

Frame rate: 60 fps average, 95th-percentile frame 16.8 ms, worst frame 16.8 ms, no frame over 33 ms, at both 390 and 1440 wide. Measured by collecting `requestAnimationFrame` timestamps while a Playwright script wheel-scrolled 2,700 px in 30 px steps in headless Chrome on this desktop machine. **Not measured on a phone.**

## Checks done (scripts in `checks/`)

| Check | Result |
|---|---|
| Sideways scroll at 390 and 360 px, page, form open, menu and note open | 0 px |
| Form by keyboard only, both sizes | Passed: Tab to the hero button, Enter, both steps filled and sent with Tab, arrows, Space and Enter. Focus lands on the first field of each step, and on the thank-you block. |
| Focus while the sheet is open | Stays in the sheet or goes to the browser's own bar; never reaches the page behind (native modal `<dialog>`). |
| Focus when the form closes | Returns to the button that opened it (Esc and Back both checked). |
| Back button | Closes the open form and stays on the page. |
| Reduced motion | 0 animations running; road fully drawn. |
| No JavaScript | Form shows in the page with both steps and browser validation; "Get my quote" jumps to it. Submitting goes to `quote.php`, which does not exist here. |
| Touch targets at 390 px | None under 44 px. Inline text links get the height through padding. |
| Contrast outside the brief's safe list | Error text on paper 6.17:1, on cream 5.55:1. Focus ring (road-deep) on cream 5.41:1, on paper 6.02:1, on sand 5.01:1. |
| Text under 16 px | Header button and "Menu" on phones (15 px), the prototype strip (13 px), the stand-in photo label (12.5 px). All body text is 16 px or more. |
| Console | No script errors. On `file://` Chrome refuses the two font preloads (a `file://` limit); the fonts still load through the stylesheet. Not checked over http. |

## What is weak

1. **The trips are still only names.** A drawn disc per trip is charming once but says nothing a traveller can use. The direction needs real photos or one true line per trip to earn the ₹25,000–60,000 trust; the layout has no obvious place for a photo larger than the disc yet.
2. **The idea rests on a logo I have not seen.** If the real mark's road does not read as a ribbon that could leave the circle, the hero has to be redrawn. The hero drawing itself is plain: flat hills and a sun that could be anywhere, not clearly India.
3. **On desktop the road is a decorative row,** not the spine it is on the phone, and it disappears after Trips: "How it works" and the founder block are ordinary sections with no part in the idea. The long flat run under the hero text is the weakest piece of drawing.
4. Atkinson's slashed zero shows in "2027" and in the budget bands. Useful in the request number and phone number, a little technical in running text. The lead may prefer a different text face.
5. "Who's travelling?" takes three rows on a phone for a list of four trips.
6. The form adds a "Which trip" field that the brief's step 1 does not list (my assumption: a quote needs it; it is prefilled from the trip's own button).
7. "Join the waitlist" and "Join the list" open WhatsApp with a prefilled message; the brief has a Meghalaya waitlist page, which is not built here.

## Not checked

- Any real phone, Instagram's in-app browser, iOS Safari, Firefox. Everything above is headless desktop Chrome at phone size.
- A screen reader. Roles, labels, `aria-describedby`, `role="alert"` and focus moves are in place but were not listened to.
- Lighthouse scores, loading on 4G, largest-content paint, layout shift when the fonts swap.
- The page served over http (font preloads, caching).
- The road animation in a browser without `animation-timeline` (the fallback is by design, not by test).
- Browser zoom at 200%, very long names in the thank-you line, widths between 430 and 900 px (the hero drawing stays 420 px wide and sits left there).
- Whether the real WhatsApp number accepts the prefilled messages: no link to an outside service was followed.
