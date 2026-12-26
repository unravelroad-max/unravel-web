# PRD — Unraveled Road website & trip platform

> **Version:** 1.0 · 23 Dec 2026 · **Owner:** adi · **Status:** Gate A in build
> Read `CLAUDE.md` first. Numbers marked ESTIMATE are not sourced.

---

## 0. The hard truth this PRD is written around

- Launch is **1 Jan 2027, 9 days out**. There is **no developer**, **0 bookings**,
  **0 signed rate sheets**, and a two-file footer fix has been unpublished since 14 Dec.
- So this PRD is **gated**. Only Gate A is in scope for 1 Jan. Everything else is written
  down so it does not get built early.
- 1 Jan is a **lead-collection launch**. It is judged on qualified leads and quotes sent,
  not on bookings, page views or features.
- The website does not create demand. Instagram, WhatsApp, referrals and founder content
  create demand. The site's job is to **convert that traffic into WhatsApp conversations
  with enough data to quote fast**, and to look trustworthy enough that people pay a
  stranger in Jaipur ₹25,000–60,000.

---

## 1. Problem

Indian travellers aged 18–35 and young couples who want offbeat, slower trips face:

1. **Template packages** (same Kochi–Munnar–Alleppey loop everywhere) built for volume.
2. **No owner** — support is a call centre or ticket; nobody owns your trip.
3. **Hidden costs** — union cabs, entries, lunches appear after payment.
4. **Harsh cancellation** — booking amount non-refundable, 50–100% fees.
5. **Hotel photos ≠ reality.**
6. **Group brands ignore couples; couple brands ignore small groups.**

## 2. Product

A mobile-first website that presents a small, curated set of trips, captures a
**quote-ready lead**, and hands it to the founder on WhatsApp. Later gates add
quotes, payments, fixed departures and Bunny, the AI trip finder.

**Value proposition:** Small-group and couple trips across India, with stays we have
checked, an honest "included / not included / likely extras" sheet, plain-% cancellation,
and one named person on WhatsApp from first message to home.

## 3. Users

| Segment | Who | What they need from the site | Gate |
|---|---|---|---|
| **S1 Solo & friend groups** | 18–35, Delhi NCR / Rajasthan, weekend + 4–6 day trips | Offbeat routes, group of similar people, clear cost, safety | A |
| **S2 Couples** | Honeymoon and anniversary, 25–35 | Private trip, good room, no surprises, one planner | A |
| **S3 Female travellers** | Solo women and women groups | Named female captain, room policy, safety SOP — real, not a label | A (copy) / B (product) |
| **Internal: adi** | Founder doing sales + ops | Leads with dates, pax, budget, hub — so a quote takes minutes | A |
| **Internal: vendors** | Homestays, cabs, DMCs | Never see the website pricing; deal via WhatsApp/email | B (data only) |

**Not a target at launch:** families (1 package max, later), corporate, international,
party/NYE trips.

## 4. Goals and success metrics

North-star funnel (measure from 1 Jan): **visits → leads → WhatsApp chats → quotes → bookings**.

| Metric | Gate A target (Jan 2027) — ESTIMATE, to validate |
|---|---|
| Qualified leads (has dates + pax + WhatsApp) | ≥ 60 in January |
| First reply on WhatsApp | ≤ 1 hour, for ≥ 90% of leads (9 AM–9 PM) |
| Quote PDF sent | ≤ 24 hours |
| Lead → quote | ≥ 50% |
| Quote → paid advance | ≥ 10% (gives ~3 bookings from 60 leads) |
| Blended CAC | ≤ ₹1,000 per booking |
| Gross margin per booking | ≥ 20% **and** ≥ ₹6,000 |
| Site mobile Lighthouse | ≥ 90 performance, ≥ 95 accessibility |

Kill/keep rule: any package with **0 enquiries in 60 days** is removed or reworked.

## 5. Scope by gate

### Gate A — ships by 1 Jan 2027 (non-negotiable list)

| ID | Requirement |
|---|---|
| A0 | **Publish the 14 Dec footer fix first** (Instagram @adityalohia_100, email, phone). Remove @unraveledchandu everywhere |
| A1 | Homepage: hero, 3 audience entry points (S1/S2/S3), 4–6 package cards, trust block, Meghalaya waitlist card, footer |
| A2 | Package pages, each with: title with N/D, type, "Price on request", **"Departures from February 2027"**, day-wise plan, included, not included + likely extras (no ₹), stay category, best season, cancellation in %, FAQ, own/licensed photos, "Get my quote" |
| A3 | Launch packages (status `enquiry_only`): **Goa Couple Getaway 4N/5D**, **Kashmir Couple 5N/6D**, **Jaisalmer Desert Camp 3N/4D**, **Republic Day Jaipur–Pushkar 3N/4D** (date shown only if rates are signed by 5 Jan — see CLAUDE.md §8 #2) |
| A4 | **Meghalaya** as a "Coming Feb–Mar 2027 — join the waitlist" card + page. Not bookable |
| A5 | Quote form: name, WhatsApp number, travel month/dates, number of travellers, departure hub (Jaipur / Delhi / own travel), budget range per person, stay category, optional note, consent checkbox. Saves to DB, emails adi, then opens WhatsApp with a prefilled message |
| A6 | "Plan my custom trip" form (same fields + destination idea) |
| A7 | Sticky WhatsApp button on every page (wa.me/919509155179 with page-aware prefilled text) |
| A8 | Trust pages: How it works, Cancellation policy (%), Payment terms ("company current account only"), Privacy policy (DPDP consent, what we store, how to delete), About (named founder, face, story) |
| A9 | **Departure hub selector** (Jaipur / Delhi) on package pages — changes the day-1 line and the prefilled message, never a price |
| A10 | Brand: simplified submark in navbar + favicon; passes 16px and one-colour tests |
| A11 | Analytics: page views, `lead_submitted`, `whatsapp_click`, `waitlist_joined`, with UTM source saved on the lead |
| A12 | unraveledroad.in → .com 301 verified; HTTPS; sitemap.xml; robots.txt; OG images |
| A13 | Existing Coming Soon leads migrated from `leads.csv` into the DB (skip the test row) |

**Not in Gate A:** prices, budget slider, group cart, online payment, accounts/login,
Bunny live, blog, reviews widget, multi-language, mobile app.

### Gate B — unlocks after **5 paid bookings** (not a date)

| ID | Requirement |
|---|---|
| B1 | Fixed-date group departure pages (date, seats left from real bookings, captain name) |
| B2 | Package status `bookable` only when rule met: written rate + confirmed cab + 2 stay options |
| B3 | Quote builder (internal): line items at net cost, margin floor enforced, PDF export, 48-hr validity |
| B4 | Payments: Razorpay **payment link** for the advance **after** a human confirms the quote. Webhook marks payment. No checkout cart |
| B5 | Bookings + travellers + vouchers; payment schedule (advance / balance 10–15 days before) |
| B6 | Reviews block (real reviews only, with trip and month), Google review link after trip |
| B7 | Vendor & rate-sheet register (internal) with validity dates and backups per stop |
| B8 | Blog: "trip cost" SEO posts (e.g., "Meghalaya 6-day trip cost for a couple") |
| B9 | Transit module concept (Zingbus/FlixBus-style legs from Jaipur/Delhi) — content only, after vendor rates |
| B10 | Women-first trips page with named captain, room policy, SOP |
| B11 | NPS survey after every trip |

### Gate C — unlocks after signed rate sheets **and** ~30–50 bookings/month

| ID | Requirement |
|---|---|
| C1 | "From ₹X" display (if the 30-day lead test in CLAUDE.md §8 #6 supports it) |
| C2 | Budget slider and filters on real prices |
| C3 | Group incentive redesigned: **savings unlocked as post-trip credit**, never a struck-through headline price; cart logic can never go below net cost ÷ 0.80 |
| C4 | B2B portal hotels (TBO/Tripjack/TravClan) as a second stay section, 3–8% margin |
| C5 | Rate-calendar / channel-manager sync (STAAH, eZee, AxisRooms) at 20+ hotels |
| C6 | Trip-captain app (check-ins, incident log, supplier ratings feeding the supply graph) |

### Post-launch track — Bunny (AI trip finder)

Not a gate feature; runs in parallel **only after 1 Jan** and only if adi has time.

| ID | Requirement |
|---|---|
| P1 | Upload prototype behind test code; rename Roadie → Bunny; fix every draft plan in `packages.json` |
| P2 | Model = current Claude Haiku (`claude-haiku-5-5`). Spend limit set in the Anthropic console |
| P3 | Asks 5–6 questions (one at a time, quick replies), suggests 1–2 catalog packages + draft day-wise plan, "Get my exact quote" → WhatsApp |
| P4 | Never prices, never availability, never payment, says it is an AI, English/Hindi/Hinglish |
| P5 | Test with 5–10 friends (Hindi, price questions, Goa/Ladakh, off-topic) before going public |
| P6 | **Keep only if** chats → WhatsApp → quotes beats the plain form, or saves adi time. Cost ≈ ₹1/chat on Haiku (ESTIMATE) |

## 6. Functional requirements (Gate A detail)

### 6.1 Quote form (A5)
- Fields and validation:
  - `name` 2–60 chars, required
  - `whatsapp` Indian mobile, 10 digits after optional +91/0, required
  - `travel_month` (month picker) or exact dates, required
  - `pax` 1–20, required; if > 10 show "We run groups of 8–10. Bigger groups: tell us more"
  - `hub` Jaipur / Delhi / I'll reach on my own, required
  - `budget_band` per person: < ₹15k / ₹15–25k / ₹25–40k / ₹40–60k / ₹60k+, required
  - `stay_category` Homestay / 3★ / 4★ / Boutique / Not sure
  - `note` ≤ 500 chars
  - `consent` required checkbox: "I agree that Unraveled Road may contact me on WhatsApp about this trip. Privacy policy"
- On submit: server validates → saves lead → emails adi → returns `lead_ref` (e.g., UR-2701-0042)
  → thank-you state shows the ref and a **"Continue on WhatsApp"** button with prefilled text:
  `Hi Unraveled Road, I'm {name}. Quote request {lead_ref}: {package} · {month} · {pax} pax · from {hub} · {budget_band}.`
- Duplicate (same WhatsApp + package within 24 h) → update existing lead, same ref.
- Fail-safe: if DB is down, append to CSV and still email adi. Never lose a lead.

### 6.2 Waitlist (A4)
- Fields: name, WhatsApp, preferred month (Feb/Mar/Apr/Later), couple or group, consent.
- Stored as a lead with `type = waitlist`, `package = meghalaya`.

### 6.3 Package content model
Each package (Gate A: JSON file, Gate B: DB) holds: slug, title, nights, days, type
(couple / group / weekend / family), region, status (`draft` / `enquiry_only` /
`waitlist` / `bookable` / `archived`), departures_from, hubs, summary, highlights[],
itinerary[] {day, title, body}, included[], not_included[], likely_extras[] (text, no ₹),
stay_category, best_season, cancellation_policy_id, faq[], images[] {src, alt, credit,
license}, seo {title, description}.

### 6.4 Cancellation policy (A8) — draft for adi to confirm against supplier terms
| Days before departure | Refund of amount paid |
|---|---|
| 30+ days | 90% (10% kept for supplier holds) |
| 15–29 days | 50% |
| 7–14 days | 25% |
| < 7 days / no-show | 0% |
One free date change where the supplier allows it. **Must be stricter than every
supplier's terms on that trip** — check before publishing. ESTIMATE, not final.

## 7. Non-functional requirements

- **Mobile-first**: designed at 360 px, then scaled up. 70%+ of traffic will come from
  Instagram's in-app browser (ESTIMATE).
- **Speed**: LCP < 2.5 s on 4G, total page weight < 1 MB, images WebP ≤ 200 KB.
- **Accessibility**: WCAG 2.1 AA contrast, keyboard reachable, labels on every field.
- **Reliability**: a lead is never lost (DB + CSV fallback + email).
- **Privacy**: DPDP Act 2023 — consent checkbox, privacy policy, purpose-limited data,
  delete on request within 30 days. No Aadhaar/passport collected on the website.
- **Compliance**: no GST shown or charged; no "Govt approved" claims (MoT recognition not held).
- **Operability**: adi can change package text without a developer (edit one JSON file
  via File Manager at Gate A).

## 8. Out of scope (all gates unless re-decided)

International trips, flights booking engine, user accounts/login for travellers, native
iOS/Android app, loyalty points, crypto/EMI payments, world-record stunts, corporate sales,
Kasol, Kheerganga in winter, NYE party trips as a product.

## 9. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| No developer by 28 Dec | Gate A slips | Gate A is static HTML + one PHP endpoint — Claude Code can build it; adi uploads |
| Leads arrive, no supply | Refunds, bad first reviews | `enquiry_only` status; quote only after DMC/hotel confirms in writing |
| Founder bandwidth (sales + ops + content + sourcing) | Slow replies kill conversion | 1-hour reply SLA only 9 AM–9 PM; quick replies; cap 8–12 live trips |
| Price-on-request friction | Leads ghost | 30-day test, then decide "from ₹X" |
| WhatsApp number restricted | Lose vendors and customers at once | No automation; second number at 10+ bookings/month |
| Peak-season rack rates | Margin < 20% | Floor enforced; say no or re-source |
| Logo copyright unclear | Trademark objection / takedown | Written assignment from designer before filing |

## 10. Open questions (owner: adi)

1. Who builds Gate A, by when, paid how much? (Default: Claude Code + adi uploads.)
2. Pushkar NYE 31 Dec — company trip or friends' trip? Who collects money, into which account?
3. Republic Day Jaipur–Pushkar: will Jaipur rates be in writing by 5 Jan?
4. Final cancellation % after reading supplier terms.
5. Which photos do we own or have licence for? (No photos = no package page.)
6. Is a female trip captain available for S3? If not, S3 copy says "coming soon".
