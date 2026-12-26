# Research: Unraveled Road website

Done 23 Dec 2026 by five separate design agents, one per prototype. This file is the summary. The full notes, with every screenshot path, are in `design/directions/direction-1..5/RESEARCH-NOTES.md`, and the screenshots are in each direction's `research/` folder.

Only principles were taken. No artwork, code, text or layout was copied from any site.

## How the sites were looked at

- Obscura (headless browser) first. Playwright with the installed Chrome only where Obscura drew a page blank or broken, and for phone-width screenshots.
- **Stills only. Motion was not seen on any reference site.** Every animation in the build is our own decision, not copied from something watched.
- A bot check or a block was never worked around. Those sites are listed under "Not seen".
- One exception to judge: for direction 3, saaspo.com gave Obscura a security checkpoint, and the agent then opened it in plain Chrome. That was not the intended fallback. The three sites found only through saaspo (Flighty, Polar, Way) should be treated as doubtful sources. Nothing in the build depends on them alone.

## Galleries

| Gallery | Result |
|---|---|
| onepagelove.com | Seen (directions 1, 4) |
| httpster.net | Seen (directions 1, 4) |
| cssdesignawards.com | Seen (directions 2, 5) |
| recent.design | Seen (directions 3, 5) |
| saaspo.com | Checkpoint in Obscura; opened in plain Chrome (direction 3). Doubtful, see above |
| awwwards.com | **Not seen.** "Forbidden" |
| land-book.com | **Not seen.** Cloudflare check |
| maxibestof.one | **Not seen.** Cloudflare check |

## Sites really opened, and what each gave

| Site | Field | Principle taken | Where it shows in the build |
|---|---|---|---|
| banyaksurfadventure.com | Travel, small operator | Two actions can share a row if only one is filled; WhatsApp as the quiet one | Header and hero: yellow "Get my quote", outline "Chat on WhatsApp" |
| qinsaba.com | Travel | On a phone, say it and offer the action before showing anything | Every first screen: words and button above any drawing |
| mykonosprivevillas.com | Hospitality | Put the named person and the reply promise beside the main action; its phone view hides the action, which is the mistake to avoid | "One person on WhatsApp", reply hours beside the buttons |
| casamomo.at | Hospitality | A place name set very large is itself a picture; a plain ledger reads as more honest than cards; "Hi, I'm …" | Trips pages (compass): large place names, ruled ledger; "Hi, I'm adi." |
| flighty.com (doubtful) | Travel software | One idea per screen; type first, picture at the edge | Home: one stop per section |
| way.co (doubtful) | Hospitality | Warning: abstract nouns and a pop-up over the headline waste the first five seconds | No pop-ups; plain specific sentences |
| icebug.com | Outdoor | Warning: a first screen under two panels says nothing. Page under its overlays not seen | Nothing opens by itself |
| postaway.space | Travel-themed product | Fill the first screen with the one object only this brand has | Home: the road that leaves the circle |
| becaneparis.com | Fashion (unrelated) | One drawn object can carry a first screen better than a photo | The road as the single drawn object |
| thefold.news | Essay (unrelated) | With no pictures, let type and the structure of a real printed object carry the page | Ruled lists; facts set large |
| dirtyhands.space | Ceramics studio (unrelated) | A small company earns trust by naming its people early and stating plain facts | Founder section; the four "Why travel with us" lines as facts |
| counter-forms.com | Type foundry (unrelated) | When there are no pictures, set the facts large and leave them alone | "24 hours", "30–50%", "2 hours" as big figures |
| bauhausclock.com | Software (unrelated) | The header button repeats the page's one action | Header "Plan my trip" |
| jackywinter.gallery | Gallery (unrelated) | Unequal sizes read as chosen by a person; equal cards read as a template | Trips as stops and ledger rows, not four equal cards |
| polar.sh (doubtful) | Software (unrelated) | Rank information inside one line with tone, not boxes | "Price on request" strong, "Departures from February 2027" muted |
| isadeburgh.com | One-person practice | When the business is one person, the person is the hero | "One person" pages |
| texthyper.com | Software (unrelated) | Answer the visitor's main doubt right beside the main action | Jaipur time bar and reply hours beside the action |
| ossa.wine | Small winery | Specific small facts build more trust than large claims; type can be the illustration | Big figures on the trust pages |
| vivienscreative.com.au | Small agency | Say what you are in one sentence first | Hero sentence on every page |
| lacoignardiere.com | Music archive (unrelated) | A strict ruled list can carry a page with no images | Trip ledger |
| shinsekai-th.com | Artist (unrelated) | Present each thing like a labelled specimen: one subject, a few true measured facts | Bearings and distances on the compass pages |
| t-okugawa.art | Artist (unrelated) | With no pictures, one idea true only of this subject can hold a screen | The compass idea itself: four trips in four directions from Jaipur |
| dirtverse.co | Studio (unrelated) | One filled thing per screen is the action. Only partly seen | One yellow thing per screen |

Travel or hospitality: 7 of the 23. Other fields: 16. Two of the 23 were kept as warnings, not models.

## Not seen

| What | Why |
|---|---|
| awwwards.com, land-book.com, maxibestof.one | Forbidden or bot check |
| makingsoftware.com | Vercel security checkpoint |
| guggenheimabudhabi.ae | Cloudflare block (403) |
| podium.global | Only its loading screen appeared |
| "A Journey of Wonder" | Empty page in Obscura |
| ossa.wine in direction 1 | Only its age question was seen there; direction 4 later saw the page at phone width |
| Motion on every site | Stills only |
| Gallery thumbnails | Listings were read as text and links |

## The current site

- **Live unraveledroad.com (Coming Soon page):** **not seen.** The host answered with "Checking your browser before accessing unraveledroad.com". Not worked around. Evidence: `design/current/blocked-by-bot-check-phone.png`, `-desktop.png`, `-facts.json`. A phone and a desktop screenshot from the founder are still needed.
- **The earlier build in `site/`** (Next.js, "you pay us ₹0", price tickets): kept untouched. What carries over to the new site is the tunnel-and-car intro, ported unchanged (founder rule, 23 Dec). Its product rules (prices on cards, earnings shown, budget slider, pop-up) do not carry over, because the documents in `new DOCS/` replace them.

## Component libraries

Not looked at. The stack is plain PHP, CSS and JavaScript with no React, so the React libraries the process names (shadcn/ui, Aceternity, Magic UI and the like) cannot be used here. Every component is hand-written in `web/public_html/assets/css/base.css`.

## What the research did not give

- No reference was a small Indian trip company. The nearest in kind were a surf operator, an Italy tour company and two small hospitality sites.
- Because motion was never seen, nothing here is evidence that the amount of animation asked for helps enquiries. That is the founder's choice, recorded in `design/PLAN.md`.
