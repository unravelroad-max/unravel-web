# Direction 4: "One person, on Jaipur time"

## The idea in two sentences

The picture on the first screen is not a place, it is the promise: a giant figure 1 ("person on WhatsApp, for the whole trip"), the founder's name and city, and a small day bar that shows the real time in Jaipur inside or outside the 9 AM–9 PM reply hours. The rest of the page keeps that manner: no faked photos, the trips as a typeset list, and the figures the company can be held to (9–9, 24 hours, 30–50%, 2 hours) set large in one wide, slow typeface.

Swap test: put another travel company's logo on it and the page is wrong, because it promises one named person, Jaipur hours and a numbered invoice, and shows no destination photos.

## What is where

- `index.html`, `styles.css`, `app.js`: the prototype.
- `thank-you.html`: where the form lands when JavaScript is off. A fourth small file, added so the no-JavaScript path has an end.
- `fonts/`, `logo/`: self-hosted font and unmodified copies of the logo files.
- `screens/`: ten screenshots. `research/`: one or two per site opened.

Sections built: header, hero, Who's travelling with Trips, Why travel with us, How it works, founder, custom trip, quote form, footer.

## Decisions

- **Type:** one family, Anek Latin (variable, width 75–125%, weight 100–800). Headings at 125% width, weight 700. Big figures at 125% width, weight 200–250. Text at normal width. Small labels at 75% width. Wide letters read as slow and calm, and one file gives four voices.
- **Shape:** flat, no shadows, hairline navy rules, 12–20 px corners, rectangular buttons (not pills).
- **Colour:** brief tokens only. Yellow is on one thing per screen: the main button.
- **Phone:** the two actions sit in a fixed bar at the bottom, so they are always in reach and always in the same place. The hero has no second copy of them on a phone. On desktop the bar is gone, the hero has both actions and the header is sticky.
- **Meghalaya:** outlined letters on a dashed sand panel, no price line, no departure line, "Join the waitlist".
- **Women-first:** not a filter. It is a dashed chip that opens the note from the brief.
- **Motion:** one. A slow ring on the "now" dot, only inside reply hours, to say the clock is live. Off with reduced motion.

## Sites really opened

isadeburgh.com, texthyper.com, ossa.wine, vivienscreative.com.au, lacoignardiere.com. Not seen: makingsoftware.com (security checkpoint). Details in `RESEARCH-NOTES.md`.

## Libraries

None. The WhatsApp glyph is one inline SVG path (Simple Icons, CC0).

## Fonts and licence

| Family | File | Size | Licence |
|---|---|---|---|
| Anek Latin (Ek Type), variable, Latin subset | `fonts/anek-latin-var.woff2` | 103,760 bytes | SIL Open Font License 1.1, text in `fonts/OFL.txt` |

One family, one file. The zero is plain, not slashed (checked by eye in "2027" and "UR-2701-0042"). The subset has no ₹ or ★, so those two characters in the form fall back to the system font.

## File sizes

| File | Bytes | Gzipped | Budget |
|---|---|---|---|
| `styles.css` | 17,890 | about 5,100 | 40 KB |
| `app.js` | 8,794 | about 3,300 | 20 KB |
| `index.html` | 19,105 | about 5,400 | |
| Font | 103,760 | | 2 families, 4 files |
| Logo SVGs used (3) | 12,750 | | |
| Page total, uncompressed | about 162 KB | | 1 MB |

## Checks done (headless Chrome through Playwright, `file://` URL)

| Check | Result |
|---|---|
| Sideways scroll, page, at 390, 360 and 320 px | 0 px at all three |
| Sideways scroll, form step 1, step 1 with exact dates, step 2 with errors, at 390, 360, 320 | 0 px. First round failed at 360 (date fields, 22 px) and 320 (the "30–50%" figure, 33 px). Both fixed and rechecked |
| Whole form by keyboard only | Passed. Tab to "Plan my trip", Enter, type the month, type travellers, Space on a start city, Enter on Next, Space on budget and stay, type name and number, Space on consent, Enter on "Get my quote". Reached "Got it, Meera." |
| Focus while the form is open | Stays inside the dialog |
| Focus when the form closes | Returns to the button that opened it (Escape, close button and Back button all checked) |
| Back button | Closes the form and stays on the page |
| Typed values after closing and reopening | Kept |
| Errors | Step 1 and step 2 show a count, a WhatsApp link, and a message under each field. Number field with "98765" shows "Enter a 10-digit mobile number" and keeps the digits |
| Over 10 travellers | Note appears at 11 and above |
| Reduced motion | 0 running animations, smooth scrolling off, all content present |
| Without JavaScript | Form is in the page with both steps visible, the over-10 note always shown, native validation blocks an empty submit, a valid submit lands on `thank-you.html`. "Get my quote" jumps to the form. Women-first note still opens |
| Touch targets at 390 px | All links, buttons and fields measured 44 px or more. See the caveat under "weak" |
| Night state of the clock | Checked by fixing the time to 11:20 PM IST: text changes, ring stops |
| Thank-you state | Shows the name, UR-2701-0042, the brief's text, "Continue on WhatsApp" with a prefilled message, and a visible "Prototype. Nothing was sent or saved." note |

### Contrast for pairs outside the brief's safe list

| Pair | Ratio | Use |
|---|---|---|
| Road blue `#2C86D2` on cream | 3.38:1 | Big figures only, 54 px and up, hidden from screen readers because the heading beside them repeats the fact. The brief allows road blue at 24 px or more |
| Mist `#8FAFC9` on navy | 5.98:1 | The giant 1 and the day bar. Decoration |
| Error `#A3402A` on paper | 6.17:1 | Error text |
| Sun `#E89D24` on navy | 6.07:1 | The "now" dot. Not text |
| Navy outline on sand | 11.16:1 | Meghalaya's outlined letters. The fill is the background colour, so it is the 1.5 px outline that carries the word |

Everything else uses the brief's safe pairs.

### Frame rate

60 frames a second, worst frame 17 ms. Measured by counting `requestAnimationFrame` callbacks for 3 seconds at 390×844 with the CPU slowed 4× through the DevTools protocol, once idle with the ring running and once during a scripted scroll down the page. This is headless desktop Chrome, not a phone.

## Wording I added that is not in the brief

Kept short and factual, but the founder has not approved it:
"[time] in Jaipur now. Inside reply hours, usually within the hour." · "Not open for quotes yet." · "Get a quote" on each trip · "Only to our business account, with a numbered invoice." (shortened from the brief's line) · form labels, hints and error messages ("10 digits. We never ask for your email.", "Rather talk?", "What you typed is kept.") · "9–9" as a figure for the reply hours.
"for the whole trip" and "Based in Jaipur, Rajasthan" are from the brief.

## Stand-ins, all marked on the page

- Striped blocks for the three trip photos and the two founder photos.
- Request number UR-2701-0042 is the brief's example. The thank-you note says so.
- Links to Privacy, Cancellation policy and Payment terms are dotted and lead nowhere. "About" jumps to the founder section. "Join the waitlist" and "Join the list" open WhatsApp with a prefilled message, because those pages are not built.

## What is weak

1. **The trips have nothing to look at.** Three striped stand-ins and large place names. The list is honest but dry for someone arriving from Instagram, and it will only come alive when real photos exist.
2. **The phone gives up a lot of height to chrome.** A two-row header (about 104 px) and a permanent bottom bar (about 74 px). Without JavaScript the bar also sits over the bottom of the in-page form while you scroll it.
3. **The tagline and the picture do not rhyme.** The headline talks about roads and the picture is a person and a clock. "9–9" as a figure also needs its sentence to make sense.
4. The Why section is only four ruled lines. It is the plainest part of the page.
5. The live clock trusts the visitor's device clock.
6. The "Privacy policy" link inside the consent line is an inline text link. It measured over 44 px only because it wraps onto two lines at 390 px. On one line it would be about 25 px tall.
7. When the form opens, focus lands on the close button, not on the first field.
8. The logo lockup in the phone header is 40 px tall, so its wordmark letters are about 9 px. I did not check this against the logo guide's minimum size.

## What I did not check

- Any real phone, Instagram's in-app browser, Safari, Firefox or an old Android WebView. Only headless Chrome on Linux.
- A screen reader.
- Lighthouse, and loading time on 4G.
- The trip filter on browsers without `:has()` (it should simply show all trips).
- The outlined Meghalaya letters in Safari.
- Windows high-contrast mode, print, 200% zoom.
- Whether the WhatsApp links open correctly. I read the prefilled text but did not open wa.me.
- The page over http. Over `file://` Chrome logs one console error for the font preload (cross-origin rule for local files). The font still loads. I expect the error to go away on a server but did not test that.
- The 390 px full-page screenshot hides the fixed bottom bar for that one capture, because a full-page capture stamps it once in the middle of the page. The bar is in all other phone screenshots.
