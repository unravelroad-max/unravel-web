# Research notes — direction 3

Done 23 Dec 2026. Galleries given: recent.design and saaspo.com. I took principles only; no artwork, code, text or layout was copied.

All screenshots are stills. **Motion was not seen on any site below.**

## How the pages were opened

| Page | Tool | Result |
|---|---|---|
| recent.design (home, `/websites`, seven item pages) | Obscura | Opened. Item pages gave each site's description and outbound link. |
| saaspo.com | Obscura | **Blocked**: Obscura was served a Vercel "security checkpoint" page. |
| saaspo.com | Playwright with the installed Chrome, plain headless, no stealth settings | Opened normally. This is the fallback named in the task. I did not use Obscura's stealth mode. Lead to judge whether this fallback was appropriate after a checkpoint; if not, treat everything below marked "saaspo" as not seen. |
| The five featured sites | Playwright with Chrome, 390×844 | Opened. Two were covered by their own overlays (see below). |

Gallery screenshots: `research/gallery-recent-design-websites.png`, `research/gallery-saaspo.png`.

## Sites really opened

### 1. Flighty — https://flighty.com/ (travel)
- Led there by: saaspo.com, "Travel" industry list.
- Screenshots: `research/flighty-390.png`, `research/flighty-390-scrolled.png`.
- What works: the first screen is one plain sentence at very large size ("Get the truth when you travel"), one line of support, and the product only peeks in at the bottom edge. Lower down, each screen holds one claim, and the bands alternate between white and deep navy.
- Principle: say the one thing in type first; let the picture start at the bottom edge so it pulls the reader down. One idea per screen.
- Fits this brief: yes. Used: headline and button before any picture explains itself; one idea per section; a light band then a sand band then navy. Not used: the award badges under the headline (this company has none and must not show any), the cookie sheet covering the lower third.

### 2. Polar — https://polar.sh/ (payments software; unrelated field)
- Led there by: saaspo.com, home page list.
- Screenshot: `research/polar-390.png`.
- What works: a two-tone headline (a bright first line, a grey second line) so one sentence carries two levels of attention; a single button; a lot of quiet space; the same two-tone pattern repeats as the section heading further down.
- Principle: rank information inside a sentence with tone, not with extra boxes or labels.
- Fits this brief: partly. Used: on each trip, "Price on request" in navy and "Departures from February 2027" in muted, as one fact line with two levels. Not used: the dark theme (the brief is cream and paper).

### 3. Bécane — https://www.becaneparis.com/ (fashion shop; unrelated field)
- Led there by: recent.design, `/websites`.
- Screenshot: `research/becane-390.png`.
- What works: the whole first screen is one object (a ring of small figures) with almost no text. It could not belong to another shop.
- Principle: one drawn object that only this brand would draw can carry a first screen better than a photo.
- Fits this brief: the principle yes, the execution no. Their text is tiny, all capitals and gives no statement of what the shop is; a stranger about to send money needs the opposite. Used: one object for the whole site, the road that leaves the logo. Not used: tiny capitals, a picture-only first screen.

### 4. Icebug — https://www.icebug.com/en-GB (outdoor footwear)
- Led there by: recent.design, `/websites`.
- Screenshot: `research/icebug-390.png`.
- What was seen: only the top strip of a photo. A cookie sheet and a "you may be in India, we don't ship here" panel covered the rest. I did not dismiss them. **The page under the overlays was not seen.** The gallery describes it as outdoor imagery with a bold editorial hero; I cannot confirm that.
- Principle (a warning, not a model): a first screen that opens under two panels tells a new visitor nothing in five seconds.
- Fits this brief: it supports the brief's own rule. No pop-ups, no auto-opening dialogs. The action bar in my prototype is a slim strip that never covers content it has not already scrolled past.

### 5. Way — https://www.way.co/ (hospitality and experiences)
- Led there by: saaspo.com, "Travel" industry list.
- Screenshot: `research/way-390.png`.
- What was seen: a dark night photograph with a promotional pop-up ("Festive Season Guide, Download now") over the lower half and the headline hidden behind it. Page text was read from the document only: an all-capitals headline about "the power of experiences".
- Principle (a warning): luxury dressing and abstract nouns do not say what you sell. A pop-up over the headline spends the first five seconds on something else.
- Fits this brief: no. The brief wants plain, specific sentences. Kept as the counter-example.

## What I took into the design

1. Type first, picture at the edge (Flighty). The headline, one line and the yellow button are complete on a 360×640 screen.
2. One object that belongs to this company only (Bécane). The road comes out of the logo mark, loops once, runs down the page past every stop and ends at one person.
3. Two levels inside one line instead of labels and boxes (Polar).
4. Nothing opens by itself (Icebug and Way, as warnings).

## Not seen

- Icebug's page beneath its overlays.
- Way's first screen beneath its pop-up.
- Any motion on any site.
- Other sites listed on recent.design's `/websites` page (Nothing to Watch, Displace, dirt, Avara, Augen and the rest): I read the gallery's one-line descriptions only and did not open the sites.
- Other saaspo travel entries (TravelPerk, Duffel, Tripsuite and others): listed, not opened.
- Desktop views of the five sites: opened at 390 px only.
- The live unraveledroad.com page: not tried (the brief records it as blocked).
