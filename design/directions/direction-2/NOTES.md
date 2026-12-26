# Notes: direction 2, "the road runs down the page"

## The idea

One drawn blue road starts as a pair of hairpin bends in the hero, then runs down the left margin of the whole page, and every section is a stop on it, ending at the navy band where you plan a trip. There are no photos, so the trips are a ruled roadbook: one row per trip with a small route drawing, and Meghalaya, which cannot be booked yet, is the only road still drawn as a dashed line.

Swap test: the road is the page's structure, and it draws the company's own name. A company called anything else would have to remove the road, and then nothing would hold the page together.

## What is in the prototype

- `index.html`, `styles.css`, `app.js`. Plain files, no build step, no CDN.
- Hero, Trips (with "Who's travelling?"), How it works, Why travel with us, the founder, "Not seeing your trip?", footer.
- "Get my quote" opens the two-step form: step 1 (when, travellers, starting from), step 2 (budget, stay, name, WhatsApp number, note, consent), then the thank-you state with a visible note that nothing was sent.
- On a phone a bar with "Get my quote" and WhatsApp stays at the bottom once the hero buttons scroll away. It hides again when the closing buttons are on screen, so yellow is on one thing per screen.

## Sites really opened

Privé Villas Mykonos, The Fold, Dirty Hands. All three came from CSS Design Awards. Details in `RESEARCH-NOTES.md`.

Not seen: land-book.com and maxibestof.one (both showed a Cloudflare bot check), and guggenheimabudhabi.ae (blocked, HTTP 403).

## Libraries

None.

## Fonts

| Family | Files | Used for | Licence |
|---|---|---|---|
| Newsreader (Production Type) | `fonts/newsreader-72pt-500.woff2` (23,716 B), `fonts/newsreader-72pt-500-italic.woff2` (24,932 B) | Headings and the large list lines. The 72 pt optical size at weight 500, as fixed cuts. | SIL Open Font License 1.1. Copy in `fonts/OFL-Newsreader.txt`. |
| Schibsted Grotesk | `fonts/schibsted-grotesk-var.woff2` (46,752 B, weights 400 to 700) | Body text, buttons, the form. | SIL Open Font License 1.1. Copy in `fonts/OFL-SchibstedGrotesk.txt`. |

Two families, three woff2 files, 95,400 B in total. Latin subset only, downloaded from Google Fonts. The files do not contain the rupee sign, the star or arrows: the budget bands are written "15–25k" under "Budget per person, in rupees", and the star in "3★" comes from the device's own font.

## File sizes

| File | Bytes | Budget |
|---|---|---|
| `index.html` | 20,607 | |
| `styles.css` | 20,011 | 40,000 |
| `app.js` | 8,790 | 20,000 |
| Fonts (3 files) | 95,400 | at most 4 files |
| Whole page | about 145,000 | 1,000,000 |

There are no image files. Every drawing is inline SVG.

## Motion and frame rate

One thing moves: the hero road draws itself once when the page loads (1.5 s, after a 0.15 s wait). The phone bar slides in and out in 0.2 s. With reduced motion requested there are no animations at all and the road is fully drawn from the first frame.

Frame rate while the road draws, measured by counting `requestAnimationFrame` callbacks for 1.65 s in headless Chrome on this desktop machine (script: `checks-shots.mjs`):

| Viewport | CPU | Frames per second | Longest frame |
|---|---|---|---|
| 390×844 | normal | 60.0 | 16.8 ms |
| 390×844 | slowed 4 times | 57.6 | 83.4 ms |
| 1440×900 | normal | 59.5 | 33.4 ms |

This is a desktop computer pretending to be slower. It is not a measurement on a real phone. Across six runs the normal-speed figure stayed between 58.8 and 60.0.

## Checks run (all in `checks-shots.mjs`, 50 passed, 0 failed on the last run)

| Check | Result |
|---|---|
| Sideways scroll at 390 px, 360 px and 1440 px | 0 px at each |
| Sideways scroll at 320 px, 800 px and 1024 px (a one-off run, not in the script) | 0 px at each, after fix 10 below |
| Sideways scroll at 390 px with JavaScript off | 0 px (it was 2 px before a fix to the date fields) |
| Whole form by keyboard only, at 1440 px | Passed: Tab, Space, arrows and Enter from the hero button to the thank-you state, and every answer reached the WhatsApp message |
| Focus when the form closes | Returns to the button that opened it (tested with Esc) |
| Back button | Closes the form and stays on the page |
| Errors | Say what to do, keep what was typed, offer WhatsApp; the summary goes away when everything is fixed |
| Over 10 travellers | The note shows at 12 |
| Reduced motion | 0 animations, road drawn at once, bar does not slide, smooth scrolling off |
| Touch targets at 360 px | No button, link or field on the page under 44 px. Not measured: links inside a sentence, and the controls inside the form |
| JavaScript off | Both form steps and the send button are visible at the foot of the page |
| Console errors | None |

Contrast of the pairs used that are not on the brief's safe list, or worth confirming:

| Pair | Ratio | Needs |
|---|---|---|
| Error red on paper (field errors) | 6.17:1 | 4.5 |
| Road blue on cream, only on the 44 px and larger word "story." | 3.38:1 | 3 (large text) |
| Navy on sand (prototype strip, over-10 note) | 11.16:1 | 4.5 |
| Muted on cream | 4.76:1 | 4.5 |
| Muted on paper | 5.30:1 | 4.5 |
| Navy on the sun-coloured Meghalaya badge | 6.07:1 | 4.5 |

## Fixes made after looking at the screenshots

1. The consent checkbox sat on top of its own text. Fixed the layout.
2. The error summary stayed on screen after the fields were fixed. It now goes when nothing is left to fix.
3. On desktop the form sheet was stretched to full height and the thank-you state was mostly empty. It now fits its content.
4. "Plan my trip" wrapped to two lines at 360 px. The header is tightened below 380 px.
5. The two date fields caused 2 px of sideways scroll with JavaScript off. Fixed.
6. Buttons showed an underline on hover. Replaced with a heavier outline.
7. The margin road was thinner than the hero road on desktop. They now match.
8. A missing month marked the "A month / Exact dates" choice as wrong too. Only the field at fault is marked now.
9. The prototype strip took two lines on a phone. Shortened to one.
10. At 320 px the header caused 10 px of sideways scroll. It now wraps. (320 px is below the brief's 360 px, so this was not screenshotted.)
11. At 1024 px the first hairpin of the road ran through the word "road" in the headline. The hero text column is now capped at 46% of the window width, so the headline takes three lines there and stays clear.

## Stand-ins (all marked on the page)

- The logo mark: a navy circle, a blue line and a yellow dot. The strip at the top says it is a stand-in.
- The four trip drawings: abstract route lines I made up. They show nothing true about the trips.
- The founder photo: a hatched box labelled "Photo of adi, stand-in".
- The request number UR-2701-0042: the brief's own example, labelled as a sample in the thank-you state.
- Cancellation policy, Payment terms, Privacy and the Privacy policy link in the form: dotted text, with a footer line saying those pages are not built.
- The form's `action="quote.php"` does not exist.

Two links are my choice, not the brief's: "Join the waitlist" (Meghalaya) and "Join the list" (Women-first) open WhatsApp with a short prefilled message, because the waitlist page is outside this prototype.

## What is weak

1. **The margin road costs width on a phone.** Text starts 54 px from the left edge, so the content column is 316 px at 390 px wide. It is also the most obvious picture for a company with "Road" in its name, so the idea is clear but not surprising.
2. **The trip drawings carry no information.** They make the list look finished, but they are invented shapes. When real photos or real routes arrive, this row design needs a second look.
3. **"How it works" and "Why travel with us" are two lists of large serif lines in a row.** The brief gives four bare steps and four bare lines and I added no words, so on a phone these two screens look alike and "How it works" explains little.
4. The phone menu is a plain `<details>` element. It closes when a link in it is used, but not when you tap outside it.
5. On a phone, after the hero, WhatsApp is an icon-only button in the bottom bar (it has a spoken label, no visible words).
6. With JavaScript off, the hero button and the bottom bar are both yellow on the first screen, and "Exact dates" cannot hide the month field, so both show.
7. Newsreader is used in its 72 pt cut everywhere, including the 23 px list lines. Its thin strokes may look frail on a low-density Android screen.
8. The road's drawing animation plays again when the window is resized across 900 px, because the phone road and the desktop road are two drawings and one is swapped for the other. Chrome's own full-page capture also restarted it, which I could not fully explain, so the full-page pictures are taken by making the window as tall as the page. Resizing within one layout and scrolling did not restart it (tested).

## What I did not check

- Any real phone, and Instagram's in-app browser in particular. Everything was seen in headless desktop Chrome only.
- Safari and Firefox.
- A screen reader.
- Lighthouse, and the time to largest paint on 4G. The page was only opened from `file://`.
- Sending the form without JavaScript: there is no server, so only its layout was checked.
- How the page looks at 320 px and between 400 and 900 px. Only sideways scroll was measured at 320 and 800 px; I looked at one 800 px and one 1024 px first screen and kept no screenshot of them.
- A font preload for the heading face. It fails on `file://`, so I removed it; it should go back on a real server.
- Whether "Continue on WhatsApp" opens the app correctly. The link text was checked, the link was not followed.
- The live "Coming Soon" page and its enquiry box. The brief says it could not be opened, and I did not try.
