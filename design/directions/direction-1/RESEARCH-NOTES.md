# Research notes: direction 1

Done 23 Dec 2026. Browsed with Obscura 0.2.8 first; Playwright with the installed Chrome only where Obscura showed a blank page. All screenshots are stills: **motion was not seen on any site** unless a line says otherwise. Principles only were taken; no artwork, code, text or layout was copied.

## Galleries

| Gallery | Result |
|---|---|
| https://onepagelove.com (tag "travel", pages 1 and 2) | Seen as text and link lists. Led to Postaway and Banyak Surf Adventure. Gallery thumbnails themselves not looked at. |
| https://httpster.net (front page) | Seen as text and link list. Led to Counter Forms, Bauhaus Clock, Jacky Winter Gallery, Ossa Wines, Making Software. |
| https://www.awwwards.com (home, and `/websites/hotel-restaurant/`) | **Not seen.** Both answered "Forbidden" to the automated browser. I did not go around it. |

## Sites really opened

### 1. Banyak Surf Adventure (travel / outdoors, a small operator)
- URL: https://www.banyaksurfadventure.com/ (from One Page Love, travel tag, page 2)
- Screenshots: `research/banyak-desktop.png`, `research/banyak-phone.png`, `research/banyak-desktop-scrolled.png` (Playwright; Obscura rendered it blank)
- What works: the header keeps "WhatsApp" as a quiet text link right beside the one filled "Book now" button, so the two paths never compete. One sentence in very large type, one supporting sentence in an italic serif, nothing else on the first screen. The page sits inside a rounded inset frame on a warm off-white, so the photo feels held, not shouted.
- Principle: two actions can share a row if only one is filled. A small operator earns trust with one calm sentence, not a feature list.
- Fits this brief: the two-button hierarchy and the one-sentence hero, yes. The full-bleed photo hero, no: there are no photos. Its fonts were read as Fraunces and URW Gothic; I avoided Fraunces partly because it is now the default for warm travel sites.

### 2. Postaway (travel-themed product)
- URL: https://www.postaway.space (from One Page Love, travel tag)
- Screenshots: `research/postaway-obscura.png` (Obscura, 1280 wide), `research/postaway-phone.png`, `research/postaway-desktop-scrolled.png`
- What works: the first screen is the product's own objects (postcards, stamps) overlapping the name; the whole page is two screens: object, one sentence, one button. Two colours and one typeface carry everything. On the phone the objects come first and the single button lands exactly at the fold.
- Principle: fill the first screen with the one thing only this brand has, and let it physically overlap the words. Restraint elsewhere makes a single button unmissable.
- Fits this brief: yes as a principle (one owned object, one button). Not the loud full-colour field: the brief asks for calm cream and very little yellow.

### 3. Counter Forms (type foundry / publishing: unrelated field)
- URL: https://counter-forms.com/ (from Httpster)
- Screenshots: `research/counterforms-obscura.png`, `research/counterforms-phone.png`, `research/counterforms-desktop-scrolled.png`
- What works: no decoration at all. Each item is a plain tile with a small plain-text caption and then the content itself, set very large. The content is the design. Captions are small but never smaller than they need to be.
- Principle: when there are no pictures, set the facts themselves large and leave them alone. A caption sits beside its thing, not as a label floating above a heading.
- Fits this brief: yes for the trip list and "How it works" (the facts are "24 hours", "30–50%", "2 hours"). Not its monospace voice or grey tiles: too cold for "calm, soothing".

### 4. Bauhaus Clock (software: unrelated field)
- URL: https://bauhausclock.com/ (from Httpster)
- Screenshot: `research/bauhausclock-obscura.png` (Obscura; first screen only)
- What works: logo and name left, one filled button right, a five-word headline, then the product. The header button and the page have the same single action.
- Principle: the header button repeats the page's one action; nothing else in the header is filled.
- Fits this brief: yes for the header. It shows a price in the button; this brief forbids prices.

### 5. Jacky Winter Gallery (art gallery: unrelated field)
- URL: https://www.jackywinter.gallery/ (from Httpster)
- Screenshot: `research/jackywinter-obscura.png` (Obscura; first screen only)
- What works: three plain text links and a name; pictures at their own sizes and offsets rather than a grid of equal boxes.
- Principle: unequal sizes and offsets read as "chosen by a person". Equal cards read as a template.
- Fits this brief: partly. It pushed me away from four equal trip cards and towards stops strung along a line. Black background does not fit.

## Opened but not really seen

| Site | From | What happened |
|---|---|---|
| https://www.makingsoftware.com/ | Httpster | "Vercel Security Checkpoint" (bot check). **Not seen.** Screenshot of the check page: `research/makingsoftware-obscura.png`. |
| https://ossa.wine/ | Httpster | Only its age-gate screen was seen (`research/ossa-obscura.png`). I did not answer the gate. **Site not seen.** |
| Awwwards featured sites | Awwwards | None: the gallery was not reachable. |

## What I took into the design

1. One owned object on the first screen (Postaway). Here: the road that leaves the circle of the logo and runs down the page.
2. One filled button per screen, the second path as a quiet outline beside it (Banyak, Bauhaus Clock).
3. No pictures, so facts set large and left alone (Counter Forms).
4. Stops on a line instead of equal cards (Jacky Winter).
