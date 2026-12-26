# UI/UX design & workflow — Unraveled Road

> **Version:** 1.0 · 23 Dec 2026 · Tokens and components: `DESIGN.md`. Flows: `APP_FLOW.md`.
> Scope: Gate A pages in detail; Gate B screens sketched so they aren't improvised later.

---

## 1. UX principles (in priority order)

1. **One job per screen: get a quote-ready WhatsApp conversation.** Every page ends in
   "Get my quote" or WhatsApp. Nothing competes with it.
2. **Trust before persuasion.** A stranger is about to send ₹25,000–60,000 to a one-person
   company in Jaipur. Show the founder, the policies, the exclusions, the payment rule —
   before any hype.
3. **Honest absence beats fake presence.** No prices → say why. No reviews yet → don't show
   a reviews section. No departures → say "from February 2027".
4. **Mobile, in Instagram's in-app browser, on 4G** is the default user. Test there first.
5. **Calm.** Whitespace, slow motion, one yellow element per screen, no pop-ups, no
   countdowns, no chat widgets bouncing.

## 2. Information architecture

Header (all pages): submark + "Unraveled Road" lockup · Trips · How it works · About ·
**[Plan my trip]** (primary button). Mobile: submark + menu + "Plan my trip".

Footer: Instagram @unraveled.road · founder @adityalohia_100 · WhatsApp +91 95091 55179 ·
adi@unraveledroad.com · Based in Jaipur, Rajasthan · Cancellation policy · Payment terms ·
Privacy · © 2027 Unraveled Road.

## 3. Page wireframes (mobile, 360 px)

### 3.1 Home `/`

```
┌──────────────────────────────┐
│ ◎ Unraveled Road   ☰  [Plan] │  header, cream
├──────────────────────────────┤
│  (hero photo / layered hills │
│   + road line draws itself)  │
│  Where every road tells      │  Fraunces, hero size
│  a story.                    │
│  Small-group & couple trips  │  Inter, 1 line
│  across India. Checked stays.│
│  One person on WhatsApp.     │
│  [ Get my quote ]  (yellow)  │
│  Chat on WhatsApp →          │
├──────────────────────────────┤
│  WHO'S TRAVELLING?           │  eyebrow
│  ( Couples )( Small groups ) │  chips → filter cards below
│  ( Women-first )             │
├──────────────────────────────┤
│  [card] Goa Couple Getaway   │  4–6 cards, vertical stack
│  [card] Kashmir Couple       │  badges: Price on request ·
│  [card] Jaisalmer Desert Camp│  Departures from Feb 2027
│  [card] Jaipur–Pushkar       │
│  [card·navy] MEGHALAYA       │  waitlist card, different look
│   Coming Feb–Mar 2027        │
│   [ Join the waitlist ]      │
├──────────────────────────────┤
│  WHY TRAVEL WITH US          │  trust block: 4 tiles
│  ✓ One person, reply ≤ 1 hr  │
│  ✓ Stays we checked          │
│  ✓ Extras listed before pay  │
│  ✓ Business account only     │
├──────────────────────────────┤
│  [photo] Hi, I'm adi.        │  founder block, real face
│  2 years travelling India…   │
│  Read our story →            │
├──────────────────────────────┤
│  HOW IT WORKS  1·2·3·4       │  enquire → quote in 24 h →
│                              │  30–50% advance → voucher in 2 h
├──────────────────────────────┤
│  Not seeing your trip?       │
│  [ Plan my custom trip ]     │  secondary
├──────────────────────────────┤
│  footer (navy)               │
└──────────────────────────────┘
                     (💬 WhatsApp) sticky
```

Women-first chip: if no named female captain exists by launch, the chip opens a short
section "Women-first trips — coming with a named female trip captain. Join the list."
Never a filter that leads to the same cards.

### 3.2 Package page `/trips/{slug}/`

```
┌──────────────────────────────┐
│ ‹ Trips                      │
│ [gallery 4:5, swipe, 3–6]    │
│ COUPLE · GOA                 │
│ Goa Couple Getaway           │  Fraunces h1
│ 4 nights · 5 days            │
│ (Price on request)(Departures│
│  from Feb 2027)              │
│ One-line promise.            │
│ Starting from: (Jaipur)(Delhi)│ hub chips — changes Day 1 text
│ [ Get my quote ]             │
├──────────────────────────────┤
│ WHY THIS TRIP  • • •         │  3 bullets max
├──────────────────────────────┤
│ DAY BY DAY                   │  vertical road itinerary
│ ● Day 1  Arrive, …  ~2 hr    │
│ ● Day 2  …                   │
│   Show all 5 days ▾          │
├──────────────────────────────┤
│ INCLUDED ✓  NOT INCLUDED ✕   │
│ LIKELY EXTRAS ◎              │
├──────────────────────────────┤
│ STAYS  3★ / boutique         │
│ BEST SEASON  Nov–Feb         │
├──────────────────────────────┤
│ CANCELLATION  (table in %)   │
│ PAYMENT  30–50% advance to   │
│ our business account…        │
├──────────────────────────────┤
│ FAQ (accordion, 4–6)         │
├──────────────────────────────┤
│ sticky bottom bar:           │
│ [ Get my quote ] [💬]        │  replaces floating button here
└──────────────────────────────┘
```

### 3.3 Quote form (bottom sheet)

```
┌──────────────────────────────┐
│ ─── (handle)                 │
│ Get my quote · Goa Couple    │
│ 1 of 2                       │
│ When?   [ Feb 2027 ▾ ]       │
│         or exact dates ▸     │
│ How many travellers? [–] 2 [+]│
│ Starting from                │
│ (Jaipur)(Delhi)(On my own)   │
│ [ Next ]                     │
├──────────────────────────────┤
│ 2 of 2                       │
│ Budget per person            │
│ (<15k)(15–25k)(25–40k)       │
│ (40–60k)(60k+)               │
│ Stay  (Homestay)(3★)(4★)     │
│       (Boutique)(Not sure)   │
│ Your name [            ]     │
│ WhatsApp  +91 [          ]   │
│ Anything else? (optional)    │
│ ☐ I agree Unraveled Road may │
│   contact me on WhatsApp.    │
│   Privacy policy             │
│ [ Send — get quote in 24 h ] │
└──────────────────────────────┘
```

Rules: keep step 1 answers if the sheet closes; never ask email; pax > 10 shows the
micro-group note inline; submit button shows a spinner and stays disabled for the request.

### 3.4 Thank-you `/thank-you/?ref=`

```
  ✓ Got it, Riya.
  Your request: UR-2701-0042
  We reply on WhatsApp 9 AM–9 PM, usually within the hour.
  Your full quote comes within 24 hours.
  [ Continue on WhatsApp ]   ← prefilled message with the ref
  While you wait: How it works · Cancellation policy
```

After 9 PM: "It's late — expect us by 10 AM."

### 3.5 Meghalaya waitlist `/trips/meghalaya/`
Navy hero with mist layers. "Meghalaya, slowly. Coming Feb–Mar 2027." Draft route
(Shillong → Sohra → Nongriat → Shnongpat/Dawki), "What we're checking on the ground before
we sell this" (stays, drive times, local cabs, root-bridge guides). Waitlist form (4 fields).
No itinerary promises, no dates.

### 3.6 Custom trip `/custom-trip/`
Same 2-step sheet as a full page, plus "Where to?" text and vibe chips. Note under the
button: "If we don't have checked stays there yet, we'll tell you honestly."

### 3.7 Trust pages
How it works (4 steps + "what happens if something goes wrong"), Cancellation policy
(table in %), Payment terms (advance, balance timing, business account only, numbered
invoice, no GST charged — not registered), Privacy (what we store, why, how long, how to
delete), About (founder story, photo, why "Unraveled", Jaipur base, Udyam-registered).
Plain pages, reading width 720 px, no sidebars.

### 3.8 Gate B screens (sketch only — do not build yet)
- **Departure page:** date, "6 of 10 seats confirmed" (real count only), captain photo
  and name, room-sharing policy, go/no-go date explained.
- **ops/ (internal):** Leads inbox (filter by status, SLA timer red after 60 min) → Lead
  detail (events timeline, "Mark contacted", "Create quote") → Quote builder (items from
  rate lines, live margin % and ₹ GP, red block below floor, PDF) → Bookings (schedule,
  payments, vouchers) → Vendors & rate sheets (expiry warnings).

## 4. Interaction details that matter

| Situation | Behaviour |
|---|---|
| Instagram in-app browser | No pop-ups, no new tabs; wa.me opens WhatsApp; if blocked, show number + copy |
| Slow network | Skeleton cards, images lazy below the fold, form works without JS |
| Hub chip change | Day 1 line + prefilled WhatsApp text update; URL gets `?hub=delhi` for sharing |
| Back button from sheet | Closes the sheet, doesn't leave the page |
| Long itineraries | Collapse after Day 2 on mobile |
| Empty states | No packages for a filter → "Nothing for this yet. Tell us what you want →" custom form |
| Errors | Inline, specific, keep entered data, always offer WhatsApp |

## 5. Accessibility checklist (WCAG 2.1 AA)

- [ ] Only approved colour pairings from `DESIGN.md` §2.2.
- [ ] Every input has a visible `<label>`; errors linked with `aria-describedby`.
- [ ] Focus visible everywhere; sheet traps focus and returns it on close; Esc closes.
- [ ] Chips are real radio/checkbox inputs, styled.
- [ ] Images have meaningful `alt`; decorative SVG has `aria-hidden="true"`.
- [ ] Touch targets ≥ 44×44 px; text resizes to 200% without breaking.
- [ ] `lang="en-IN"`; headings in order; one `<h1>` per page.
- [ ] Reduced motion respected.

## 6. Package content checklist (no page ships without all of these)

- [ ] Title with N/D · type · region · status badge
- [ ] 3–6 own/licensed photos with credit + licence recorded
- [ ] One-line promise + 3 "why this trip" bullets
- [ ] Day-wise plan with approximate drive hours (checked with DMC/driver, not invented)
- [ ] Included / not included / likely extras (names, no ₹)
- [ ] Stay category · best season · hubs
- [ ] Cancellation policy version linked
- [ ] 4–6 FAQs (permits, weather, food, network, safety, what to pack)
- [ ] SEO title ≤ 60, description ≤ 155, OG image
- [ ] adi has read every line (draft plans were written from general knowledge)

## 7. Workflow — from idea to live page

```mermaid
flowchart LR
  B[Brief<br/>adi: what, who, why] --> C[Content<br/>package JSON + photos]
  C --> W[Wireframe check<br/>against §3]
  W --> D[Build<br/>Claude Code, tokens from DESIGN.md]
  D --> Q[QA<br/>TRD §14 + §5 + §6]
  Q --> P[Deploy<br/>File Manager, never delete-site]
  P --> M[Measure<br/>leads, replies, quotes, wins]
  M -->|weekly| B
```

| Step | Owner | Output | Done when |
|---|---|---|---|
| Brief | adi | 3 lines: trip, audience, why now | Fits a current gate |
| Content | adi + Claude | Entry in `packages.json`, photos in `assets/img/{slug}/` | §6 checklist complete |
| Wireframe check | Claude | Notes against §3 | No new patterns invented |
| Build | Claude Code | HTML/PHP/CSS changes | Local `php -S` renders at 360/768/1280 |
| QA | adi on his phone + Claude | Checklist results | TRD §14 all green |
| Deploy | adi (Claude in Chrome can assist) | Files in `public_html` | Live URL checked on phone |
| Measure | adi, weekly (Monday) | `v_funnel_weekly` numbers in a note | Decision: keep / fix / remove |

**Design tool:** none needed for Gate A. Wireframes here + tokens in `DESIGN.md` + build
straight in code. Don't open Figma until Gate B screens; it's time adi doesn't have.

## 8. Nine-day plan to 1 Jan 2027

| Day | Date | Must finish |
|---|---|---|
| 1 | Wed 23 Dec | Publish 14 Dec footer fix. Free Mac disk space. Decide Pushkar NYE question (CLAUDE.md §8 #1) |
| 2 | Thu 24 Dec | Pick final 4 packages + Meghalaya waitlist. Collect photos you own. Create DB in hPanel, import `schema.sql` |
| 3 | Fri 25 Dec | Write `packages.json` (4 + waitlist). adi reads every itinerary line |
| 4 | Sat 26 Dec | Build: layout, home, package template, tokens |
| 5 | Sun 27 Dec | Build: quote sheet, `api/lead.php`, thank-you, email notify |
| 6 | Mon 28 Dec | Build: trust pages, custom trip, waitlist, privacy, SEO, sitemap |
| 7 | Tue 29 Dec | QA on Android + iPhone + Instagram in-app browser; Lighthouse; fix |
| 8 | Wed 30 Dec | Deploy (download `leads.csv` first). Import old leads. Verify `.in` 301 |
| 9 | Thu 31 Dec | Freeze. Only fixes. Prepare launch posts (no prices, CTA = "DM MEGHALAYA" / link in bio) |
| — | Fri 1 Jan | Launch. Reply SLA ≤ 1 hr. Log every lead's status |

If day 5 slips, cut custom-trip page and FAQ (WhatsApp covers both). Never cut: footer
fix, package pages, quote form → DB + email + WhatsApp, cancellation/payment pages.
