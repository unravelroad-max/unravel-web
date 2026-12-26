# Design brief: Unraveled Road website redesign

Written 23 Dec 2026 from the founder's project documents (`new DOCS/`, dated 23 Dec 2026) and the earlier design conversation. Where the two disagree, the documents win: they are later and say so. Lines marked **ASSUMPTION** are choices made by the lead designer, not by the founder.

This file is the whole context for anyone designing a direction. Do not look for more in other project folders.

## 1. What this is

Unraveled Road (unraveledroad.com) is a travel company in Jaipur, run by one founder. It sells **offbeat small-group trips for people aged 18 to 35** (groups of 8 to 10) and **private couple trips** across India, with local stays the founder has checked himself and **one person on WhatsApp for the whole trip**.

- Tagline: "Where every road tells a story."
- It is not a booking engine, not a discount brand, not a party-trip brand and not an AI company.
- Launch is 1 January 2027. It is a launch to collect enquiries, not to sell departures. Bookings so far: 0. Reviews: 0.

## 2. Goal

Turn a visitor who arrives from Instagram into a WhatsApp conversation that carries enough detail to quote quickly: dates, number of travellers, starting city, budget range.

The site must also look trustworthy enough that a stranger will later send ₹25,000 to ₹60,000 to a one-person company. Trust comes before persuasion.

## 3. Visitor

| Who | Detail |
|---|---|
| Solo travellers and friend groups | 18 to 35, Delhi NCR and Rajasthan, weekend and 4 to 6 day trips |
| Couples | 25 to 35, honeymoon and anniversary, want a private trip with no surprises |
| Women travelling solo or in groups | Want real safety, not a label |

Device: a phone, most often inside **Instagram's in-app browser on 4G**. Design at 360 to 390 px first. Desktop is second.

## 4. The one action

**"Get my quote."** It opens a two-step form and ends in a WhatsApp chat with a prefilled message. A "Chat on WhatsApp" link is always reachable as the second path. Nothing else competes with these.

Quote form, two steps at most:

1. When (month, or exact dates), how many travellers (1 to 20; above 10 show "We run groups of 8–10. Tell us more and we'll suggest a split or a private trip."), starting from (Jaipur / Delhi / I'll reach on my own).
2. Budget per person as bands (under 15k / 15–25k / 25–40k / 40–60k / 60k+), stay (Homestay / 3★ / 4★ / Boutique / Not sure), name, WhatsApp number (fixed +91, 10 digits), optional note, consent checkbox: "I agree that Unraveled Road may contact me on WhatsApp about this trip. Privacy policy". Never ask for email.

After sending: "Got it, {name}. Your request: UR-2701-0042. We reply on WhatsApp 9 AM–9 PM, usually within the hour. Your full quote comes within 24 hours." with a "Continue on WhatsApp" button.

Errors say what to do ("Enter a 10-digit mobile number"), keep what was typed, and always offer WhatsApp.

## 5. Pages (first release)

Home; a trip page (one template, four trips); Meghalaya waitlist page; custom trip page; How it works; About; Cancellation policy; Payment terms; Privacy; thank-you; 404.

Header on every page: logo mark with "Unraveled Road", links Trips, How it works, About, and a "Plan my trip" button. Footer: Instagram @unraveled.road, founder @adityalohia_100, WhatsApp +91 95091 55179, adi@unraveledroad.com, "Based in Jaipur, Rajasthan", Cancellation policy, Payment terms, Privacy, © 2027 Unraveled Road.

## 6. Real content you may use

Use only this. Anything else you add must be visibly marked as a stand-in.

- **Hero:** "Where every road tells a story." Supporting line: "Small-group & couple trips across India. Checked stays. One person on WhatsApp." Buttons: "Get my quote", "Chat on WhatsApp".
- **Who's travelling:** Couples, Small groups, Women-first. There is no named female trip captain yet, so Women-first must not act as a filter. It opens a short note: "Women-first trips — coming with a named female trip captain. Join the list."
- **Trips** (each shows "Price on request" and "Departures from February 2027"):
  - Goa Couple Getaway, 4 nights · 5 days, couple
  - Kashmir Couple, 5 nights · 6 days, couple
  - Jaisalmer Desert Camp, 3 nights · 4 days, small group
  - Meghalaya: "Coming Feb–Mar 2027" with "Join the waitlist". Not bookable; it must look different from the other three.
  - A fourth trip (Jaipur–Pushkar) is undecided. Leave it out.
  - No itinerary text, promise lines or photos exist yet. Do not invent them as if real.
- **Why travel with us** (four lines, exact): "One person on WhatsApp, reply within 1 hour" · "Stays we've checked ourselves" · "What's included, what's not, what extras cost — before you pay" · "Pay only to our business account, with a numbered invoice".
- **Founder:** "Hi, I'm adi." About two years of independent travel across India, based in Jaipur. No photo is available: use a marked stand-in.
- **How it works:** enquire → quote in 24 hours → 30–50% advance → voucher in 2 hours, or a full refund.
- **Custom trip:** "Not seeing your trip?" with "Plan my custom trip".
- **Hours:** "We reply 9 AM–9 PM, usually within the hour."

## 7. Rules that must stay

These are fixed. A direction that breaks one is not a valid answer.

### Business

- **No prices anywhere.** No rupee amounts except the budget bands inside the form. Every trip says "Price on request".
- No departure before February 2027. No GST mention. No "government approved" claim.
- No reviews, ratings, traveller counts, awards or press logos: there are none. Do not show an empty reviews section either.
- No fake urgency: no countdowns, no "2 seats left", no struck-through prices.
- No pop-ups, no auto-opening dialogs, no bouncing chat widget.
- Own or licensed photos only. **There are no photos yet.** Use drawn illustration or a clearly labelled stand-in block. Never a stock photo presented as one of these trips.
- Do not name competitors.

### Brand

- Name is always "Unraveled Road".
- Colours come from the logo and stay:

| Token | Hex | Role |
|---|---|---|
| navy | `#1A2D4E` | Text, header, footer, outlines |
| road | `#2C86D2` | Brand blue. Decoration and text of 24 px or more only |
| road-deep | `#1F64A3` | Links and blue text at any size |
| yellow | `#EBCC28` | The main button and rare highlights. Never text on a light background |
| sun | `#E89D24` | Small accents, badges. Never text on a light background |
| cream | `#F8EFE2` | Page background |
| paper | `#FFFCF7` | Cards, forms |
| sand | `#F3E6D3` | Alternate band (navy text only) |
| mist | `#8FAFC9` | Decoration |
| ridge | `#4F7398` | Decoration |
| muted | `#5B6B82` | Secondary text on cream or paper only |
| success | `#2F6B4F` | Success |
| error | `#A3402A` | Errors |
| WhatsApp green | `#25D366` | The WhatsApp glyph only, on navy |

  Safe text pairs: navy on cream, paper, sand, yellow or sun; cream or paper on navy; yellow on navy; road-deep on cream or paper; white on road-deep; muted on cream or paper. Not allowed as text: yellow or sun on a light background, road blue below 24 px, white on road blue, white on WhatsApp green, muted on sand.
- Mostly cream and paper, some navy, a little blue, very little yellow. If yellow appears on more than one thing per screen it stops meaning "act here".
- **Logo:** the real files are not on this machine. The idea is a navy circle, a winding blue road and a small yellow off-road vehicle. Use a simple, clearly marked stand-in. The vehicle must not look like a Suzuki Jimny. Never typeset a fake wordmark as if it were the logo.
- **Voice:** calm, honest, specific. Simple English, second person, short sentences. "Price on request — we quote for your exact dates in 24 hours." Not "Best price guaranteed!!".
- **Feeling:** calm, soothing, offbeat, slow, premium, characterful.

### Technical

- Plain HTML, one CSS file, plain JavaScript. No framework, no build step. It will run on shared PHP hosting.
- Budgets: CSS 40 KB, JavaScript 20 KB, at most two font families in at most four woff2 files (free licence, self-hosted), home page under 1 MB, largest content painted in under 2.5 s on 4G.
- Those budgets rule out heavy animation and 3D libraries. Motion is CSS and a little JavaScript.
- Text contrast at least 4.5:1, body text at least 16 px, touch targets at least 44 px, visible focus, everything works by keyboard, a closed dialog returns focus.
- With reduced motion requested, nothing moves and nothing is lost. The form works without JavaScript.
- No scroll hijacking. The Back button closes an open form before it leaves the page.
- Language: English (`en-IN`).

## 8. What is open

**ASSUMPTION:** the founder's documents also describe a full visual system (a serif display face with a sans text face, soft rounded corners, almost flat cards, a set page order). The redesign prompt says no style has been chosen. So the following are open for each direction to decide and argue for:

- The idea of the page, and how the first screen is composed.
- Layout, section order and pacing, as long as the first screen says what this is, for whom, and what to do next.
- Typography: any one or two free-licence families that can be self-hosted.
- Shape, depth, borders and how illustration is drawn.
- Motion: at most one signature motion.

## 9. What exists today (features only, not looks)

| Thing | State | Must survive |
|---|---|---|
| Live "Coming Soon" page at unraveledroad.com | Could not be opened by an automated browser (the host's bot check blocked it). **Not seen.** | Its enquiry box (email or WhatsApp) keeps working until the new site replaces it; saved enquiries are never lost. |
| An earlier local trial build (18–19 Dec) | Built on different product decisions: shown prices, a budget slider, a first-visit pop-up, a corporate segment. All of those were dropped or deferred by the 22–23 Dec decisions. | Nothing visual. Only the lessons: WhatsApp links with a prefilled message, forms that never pretend to succeed, 44 px targets. |

Do not open the earlier build or any older design notes. The new design must not inherit their look.

## 10. What success looks like

- In five seconds a first-time visitor on a phone can say what this is, who it is for, and what to do next.
- Swap the logo for another travel company's: the page should no longer fit. If it still fits, it is too generic.
- Lighthouse on a phone: performance 90 or more, accessibility 95 or more.
- January 2027 targets (the founder's own estimates): 60 or more enquiries that carry dates, traveller count and a WhatsApp number.
