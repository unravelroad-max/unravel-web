# Research notes — direction 5

Date: 23 Dec 2026. Galleries browsed with Obscura (headless): https://www.cssdesignawards.com (home, Nominees, Winners pages 1–4) and https://recent.design (home and /websites). I read the gallery listings as text and link lists; I did not look at gallery thumbnails.

Where Obscura drew a real site blank or with overlapping text (Casa Momo, Transparent Specimens, Toma Okugawa, Podium), I re-opened that site once with Playwright and the local Chrome, as the brief allows. None of those were bot checks. Motion on every site is **not seen**: I only have still screenshots (one on load, one after a 1,400 px scroll).

## Sites really opened

### 1. Q'in Saba — https://www.qinsaba.com/ (travel)
- Gallery: CSS Design Awards, Winners page 2 ("Q'in Saba Italy Travel").
- Screenshots: `research/qinsaba.png` (Obscura, 1280), `research/qinsaba-390.png`, `research/qinsaba-scrolled.png` (Chrome).
- What works: the first screen answers the three questions in order with almost nothing else. One small line says who it is for ("Private & small-group journeys"), the headline is two short lines, one sentence explains, one button. On the phone the photo is pushed below the button, so the words and the action come first.
- Principle: on a phone, say it and offer the action before showing anything. One button, not two competing ones.
- Fit: the order fits this brief exactly (Instagram visitor, 4G). The look does not: it is a bookish serif on cream with photographs, which is both the "taken" direction and impossible here (no photos). I took the order only.
- Motion: not seen.

### 2. Casa Momo — https://www.casamomo.at/ (hospitality, boutique apartments)
- Gallery: CSS Design Awards, Winners page 3.
- Screenshots: `research/casamomo.png`, `research/casamomo-390.png`, `research/casamomo-scrolled.png` (Chrome; the Obscura render was blank below the header).
- What works: the name is split into two words pinned to opposite corners of the screen, so the type frames the picture instead of sitting on it. Lower down, one sentence is set very large and light, right-aligned, with a lot of empty space. The host says "Hi, I'm Moritz" in plain words. A list of nine apartments is a plain list of name, size and beds, not cards.
- Principle: a proper noun set very large is itself a picture. A plain ledger of facts reads as more honest than cards. A one-person business is a strength when the person simply says hello.
- Fit: strong. This brief has four place names, no photos and a one-person company. I took: place names as the pictures, a ledger instead of cards, large light type for calm. I did not take the dark palette, the video background or the layout.
- Motion: not seen (the hero is a video; I saw one frame).

### 3. New World "Transparent Specimens" — https://shinsekai-th.com/en/ (unrelated: an artist's biological specimens)
- Gallery: CSS Design Awards, Nominees.
- Screenshots: `research/shinsekai.png` (Obscura; text lines overlap, broken), `research/shinsekai-scrolled.png`, `research/shinsekai-390.png` (Chrome).
- What works: one object in the middle of a black screen with one short paragraph beside it. Small monospace labels (language, menu, scroll) sit at the edges like museum labels. Nothing is decorated; the specimen is trusted to be interesting.
- Principle: present each thing like a labelled specimen: one subject, a few true facts in small technical type, a lot of quiet around it.
- Fit: the label idea fits (each trip gets a small set of measured facts in a monospace face). The black background and the reliance on a striking photograph do not fit.
- Motion: not seen.

### 4. Toma Okugawa, artist — https://t-okugawa.art/ (unrelated: an artist and researcher)
- Gallery: CSS Design Awards, Nominees.
- Screenshots: `research/okugawa.png`, `research/okugawa-390.png`, `research/okugawa-scrolled.png` (Chrome; the Obscura capture caught the page mid-change on a green screen).
- What works: there are no images at all. The whole first screen is one typographic idea (letters are taken out of one sentence and what is left makes another), in one sans family at two weights, light grey against heavy black. It is unmistakably his page: no other name would fit.
- Principle: with no pictures, one idea carried by the type and by something true about the subject can hold a first screen. Weight contrast inside one family is enough.
- Fit: strong, as a principle. It pushed me to look for an idea that is true only of this company (the four trips lie in four compass directions from Jaipur) and to carry it in type and a simple drawing, with one family doing light and heavy. I did not take the letter-removal device, the colours or the layout.
- Motion: not seen (the letter change is animated; I saw the end state).

### 5. Dirt — https://dirtverse.co/ (unrelated: creative studio)
- Gallery: recent.design, /websites.
- Screenshot: `research/dirtverse.png` (Obscura). Only partly seen: the large middle of the first screen is empty in the capture, probably a video or canvas that Obscura did not draw. I did not re-open it in Chrome.
- What works (from what was drawn): the header is three quiet links on the left, the mark in the middle, one filled button on the right. The only filled, dark element on the screen is the action.
- Principle: one filled thing per screen is the action; everything else is outline or text.
- Fit: fits the brief's rule that yellow appears once per screen. Used for the header (outline "Plan my trip") against the hero (filled yellow "Get my quote").
- Motion: not seen.

## Not seen

| What | Why |
|---|---|
| Guggenheim Abu Dhabi — https://guggenheimabudhabi.ae/en (CSS Design Awards, Nominees) | Cloudflare "Sorry, you have been blocked" page. Not retried in any other way. |
| Podium — https://podium.global/ (recent.design /websites) | Opened, but only its loading screen appeared (a black dot and a percentage, 76% then 95%) in both captures. The site itself was not seen. Screenshots kept: `research/podium.png`, `research/podium-scrolled.png`. |
| "A Journey of Wonder" (CSS Design Awards, Website of the Day) | The linked address returned an empty page in Obscura. Not seen. |
| CSS Design Awards search (`/search?search=hotel`, `travel`) | The page loaded but returned the unfiltered nominee list, so I could not search by subject. I found the two travel and hospitality sites by reading the Winners pages. |
| Gallery thumbnails on both galleries | Not looked at; I worked from the listings' text and links. |
| Motion on every site above | Still screenshots only. |

Titles I read in the listings but did not open: Unhued, Siglitos, Tinsly & Co., De Marinis Group, Katia Smet, Augen, Shopify Editions, Harry Atkins, Patmos, Route 66 Centennial (skipped on purpose: road-themed).
