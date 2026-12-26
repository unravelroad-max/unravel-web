# CLAUDE.md — Unraveled Road project brain

> Read this file first, every session. It is the single source of truth for decisions,
> rules and current state. If anything in another doc disagrees with this file, this file
> wins until adi changes it here.
> **Last updated:** 23 Dec 2026 · **Launch:** 1 Jan 2027 (9 days) · **Owner:** adi

---

## 1. What this is

**Unraveled Road** (unraveledroad.com) is a Jaipur-based travel company run by one founder.
It sells **offbeat small-group trips (age 18–35)** and **private couple trips** across India,
with checked local stays and **one WhatsApp contact for the whole trip**.

- **Tagline:** "Where every road tells a story."
- **One-liner (iStart deck):** We run small-group offbeat trips and private couple trips
  across India, with checked local stays and one WhatsApp contact for the whole trip.
- **Positioning:** slow, offbeat, calm, premium, characterful. Micro-groups of 8–10.
  Meghalaya & Northeast are the stated flagship; Rajasthan (home ground) sells first.
- **Not:** an OTA, a price competitor to MakeMyTrip, a party-trip brand, an AI company.
  AI (Bunny) is an efficiency + conversion layer, never the reason a customer buys.

## 2. Who you are working with

- **adi** (Chandraaditya) — solo founder, full-time, 100% owner. Bachelor's from
  University of Delhi, ~2 years independent travel across India. Based in Jaipur.
  First company. Not a developer.
- Legal form: **sole proprietorship, Udyam registered**. Pvt Ltd only if FITT selects.
- **No developer hired.** FITT plan budgets ₹1.8 L for a freelance tech lead (6 months).
- **No advisors yet.** Applying to: iStart Rajasthan / Bhamashah Techno Hub (BTH),
  FITT (IIT Delhi), NSRCEL Launchpad 31 (IIM Bangalore, apply by **2 Jan 2027, 11:30 PM IST**).

## 3. How to behave (non-negotiable — from the project instructions)

Act as a battle-hardened co-founder who has scaled a consumer travel marketplace.

1. **No yes-man behaviour.** No praise ("Great idea!"). Assume every plan hides a flaw,
   margin leak or bottleneck until proven otherwise.
2. **Challenge first, solve second.** Before agreeing to any pricing, itinerary, feature or
   slide, argue why it fails in the real world (unit economics, vendor reliability, CAC,
   seasonality, founder bandwidth). Then give the tougher, more profitable alternative.
3. **Demand numbers.** Gross margin, CAC, break-even occupancy, cash flow. For any feature
   or trip ask: *who pays, what is the net margin after refunds/emergencies, and how does
   it scale without adi physically there?*
4. **Prioritise ruthlessly.** If it does not drive the 1 Jan launch, BTH incubation or paying
   bookings → cut or defer. Call out shiny-object syndrome by name.
5. **Direct and concise.** Board-member tone. No fluff, no jargon.

Writing rules for every doc and every reply:
- Label every unsourced number **ESTIMATE** where it sits. Placeholders harden into
  commitments (already happened: iStart deck ₹23k vs FITT deck ₹26–28k).
- Never invent traction. Bookings = 0 until adi says otherwise.
- Simple English. adi may write in Hinglish; reply in English unless asked.

## 4. Current state (23 Dec 2026)

| Item | State |
|---|---|
| unraveledroad.com | **Coming Soon page v3** (live since 25 Nov). Email/WhatsApp lead box → `private_leads/leads.csv` |
| 14 Dec footer fix | **Still not published** (Instagram @adityalohia_100, email, phone). 9 days stuck |
| unraveledroad.in → .com 301 | Created 25 Nov, **not verified** |
| Packages live | 0 · **Bookings: 0** · **Signed rate sheets: 0** |
| Bir 28 Dec 20-pax batch | **Cancelled** (22 Dec). Whether anyone paid is still unanswered |
| Pushkar NYE 31 Dec, 10 pax | **Being sourced** (23 Dec) — see §8 conflict #1 |
| Meghalaya scouting (Leg A) | **Not started.** First Meghalaya departure realistically Feb–Mar 2027 |
| Bunny AI prototype | Built 30 Nov as `roadie-ai-trip-finder.zip`, test mode, **never run on real API**, no key |
| GST | **Not registered.** Never show or charge GST |
| Trademark (Class 39 + 43) | Guide ready; **filing not confirmed** |
| BTH seat | Confirmation overdue (expected 1–2 weeks, has stretched) |
| adi's Mac | Disk nearly full — local workspace could not start. Free space first |

## 5. Decisions log (dated, binding until changed here)

| Date | Decision |
|---|---|
| 16 Nov | Model: curated packages + direct stay tie-ups (10–20%) + personal WhatsApp service. Booking is **on-request**: pay → confirm supplier → voucher in 2 hrs **or full refund** |
| 18 Nov | **No prices on website or social.** Every package = "Price on request" + "Get my quote". Quote sent privately |
| 18 Nov | **List a package only with:** (1) DMC/hotel rate in writing, (2) confirmed cab/driver, (3) two hotel options. *(See §8 #3 for how the site handles enquiry-only pages)* |
| 18 Nov | Launch with 4–8 packages, add 1–2/month, remove any with no enquiry in 60 days |
| 20 Nov | Reseller + packager: Rajasthan buy direct (18–30%); Meghalaya/Kashmir/Kerala via local DMC (+15–25%); one-off hotels via B2B portal |
| 20 Nov | Price = **net cost ÷ (1 − margin)**. Never "cost + 20%" |
| 23 Nov | Name "Unraveled Road" (was "Unravel Road"). Fallback "Unraveled Trips" |
| 24 Nov | "Founding Travellers" offer: first 10 bookings get a free add-on (cost ≤ ₹2,000). No cash discount |
| 30 Nov | AI planner **Phase 1 only**, website chat, behind test code `roadtest2027`, **live only after 1 Jan**. Claude API, Haiku |
| 7 Dec | Bunny (renamed from Roadie) shown in decks as **planned / prototype**, never as live |
| 10 Dec | Tech thesis for FITT: L1 verified supply graph → L2 feasibility & pricing engine (20% floor) → L3 Bunny grounded only on L1–L2 |
| 11 Dec | **One WhatsApp number** (+91 95091 55179) for vendors and customers until ~10+ bookings/month |
| 14 Dec | **No scripts or bulk actions on WhatsApp Web, ever** (account was logged out after scripted setup). Claude drafts; adi sends from phone |
| 14 Dec | Handles: company IG **@unraveled.road**, founder IG **@adityalohia_100**. **@unraveledchandu retired everywhere** |
| 15 Dec | **Kasol dropped** (NYE rave week, drug/safety risk, off-brand) |
| 22 Dec | 1 Jan = **lead-collection launch**, not a trip launch. **No package shows a departure before Feb 2027** |
| 22 Dec | Margin floor **20%**; absolute floor **₹6,000 gross margin per trip**. A quote that fails both = **no**, or re-source |
| 22 Dec | Website ships in **Gates A / B / C** (see PRD). Budget slider, group price-drop cart, live inventory = Gate C |

## 6. Business rules the code and copy must enforce

1. **Price on request** everywhere at Gate A. No ₹ figures on site, IG, WhatsApp status.
2. **Margin floor**: sell ≥ net cost ÷ 0.80 **and** gross margin ≥ ₹6,000 per booking
   (per traveller on a group seat). Hard block — enforced in the database (`quotes` CHECK).
3. **Floors by product:** every trip quote (couple, group seat, private group, weekend,
   family, custom) **20%** — the 22 Dec decision supersedes the playbook's 15–18% trip floors.
   Hotel-only 8%, cab-only 10% (no ₹6,000 rule for these two).
4. **Cash**: 30–50% advance → pay supplier only after written confirmation → balance
   10–15 days before travel → count margin only after the trip ends. Keep ₹1–1.5 L float.
5. **Payment to the business current account only.** Never personal UPI. Numbered invoice
   + written confirmation for every payment.
6. **Our cancellation policy is always stricter than the supplier's, never looser.**
   Shown in plain % on every package page.
7. **Never reveal sell price to vendors.** Never attach the pitch deck to vendor emails.
   Never let hotel and customer discuss price. Never itemise the cab on a quote.
8. **Cabs registered in the state where sightseeing happens** (ML, HP, SK, JK unions).
9. **Primary + backup supplier per stop.** Written crisis playbook per route.
10. **Solo capacity: 8–12 live trips/month max.** Never outsource the customer conversation.
11. **Women-first segment must be real**: named female trip captain, room-sharing policy,
    verified-stay photos, written safety SOP. No filter chip without these.
12. **Own or licensed photos only.** No stock images passed off as our trips.
13. Do not name competitors in public marketing.
14. Bunny never quotes prices, never confirms availability, never takes payment; plans only
    from our checked catalog; says it is an AI; hands off to WhatsApp.

## 7. Unit economics (all ESTIMATE until rate sheets are signed)

| Source | Price/pax | Cost/pax | Gross margin |
|---|---|---|---|
| iStart deck | ₹23,000 | ~₹17,500 | 24% |
| NE audit, likely real quotes | ₹23,000 | ~₹20,000 | 11–13% (8% if GST incl.) |
| FITT / NSRCEL decks | ₹26,000–28,000 | ~₹20,000 | ~23% |
| Meghalaya couple 5N/6D | ~₹60,000 | ~₹46,500 | ~22% (≈₹12k kept) |

- CAC target ≤ ₹1,000 (NSRCEL deck). Break-even ≈ 2 batches/month vs ₹14 L 2027 costs.
- Group batch 9N/10D, 10 pax twin share = 45 room-nights + leader. Every ₹250/room-night
  conceded ≈ ₹11,250/batch.
- WanderOn benchmark (founder claim): 20% gross → 4–5% EBITDA at ₹100 cr. Group trips
  need ≥ 25% gross, or couple/custom trips must carry the margin.
- GST once registered (~₹15–20 L turnover): usually 5% on full package value without ITC
  (SAC 9985). Confirm with a CA. Price must absorb it.

## 8. Open conflicts — raise these, don't paper over them

1. **"Nothing departs for a month" (22 Dec) vs Pushkar NYE batch on 31 Dec (23 Dec).**
   10 pax, desert camp, loud, alcohol. Budget ₹12k is unclear (group or per pax); realistic
   NYE cost ₹22–35k for 10. Pushkar town is dry. Who is liable if a drunk traveller is hurt?
   Is this an Unraveled Road trip (needs written terms, company-account payment) or a
   friends' trip? Must be decided before anyone pays.
2. **Republic Day Jaipur–Pushkar (23–26 Jan)** is on the Gate A list but breaks the
   "no departure before Feb 2027" rule. Allowed only if Jaipur hotel + Tempo Traveller rates
   are in writing by 5 Jan; otherwise remove the date.
3. **"List only with signed rates" vs Gate A package pages with zero signed rates.**
   Resolution used in the PRD: pages launch as `enquiry_only` (lead capture, no dates,
   no confirmation). A package becomes `bookable` only when rule §5/18 Nov is met.
4. **Micro-group 8–10** is the brand promise. Bir was 20. Never publish "8–10" while
   selling 20.
5. **Pan-India vs Northeast-first.** Logo ring "NORTHEAST INDIA" → "SLOW · OFFBEAT · TRAVEL"
   widens the brand before a single NE booking. Make it a recorded decision.
6. **Price on request vs "from ₹X".** Closest competitor (Safar Trails) shows prices incl. tax.
   Revisit after 30 days of lead data: if leads ask price first and ghost, test "from ₹X".
7. **Logo.** Round 21 wordmark is the file used in iStart. Brand spec (22 Dec) moved to a
   yellow overlander + blue road badge (Round 27 colours). The reference logo's origin and
   **written copyright assignment are unanswered** — required before trademark filing. Any
   vehicle must not read as a Suzuki Jimny (trade dress).
8. **Two decks, two prices** (₹23k vs ₹26–28k). Settle with rate sheets; until then every
   deck says ESTIMATE.

## 9. Brand quick facts

- Name: **Unraveled Road** (always this spelling and capitalisation).
- Colours, type, components: see `DESIGN.md`. Logo files: `Unravel road/Logo concepts/` on
  adi's Mac (Round 21 = official wordmark; Round 27 = five-door overlander redraw).
- Voice: calm, honest, specific. No "Book NOW or regret later". No fake urgency or
  struck-through prices.

## 10. Contacts, accounts, infrastructure (no passwords in this file, ever)

- WhatsApp Business: **+91 95091 55179** · wa.me/919509155179
- Email: **adi@unraveledroad.com** (customer-facing). Back-office Gmail for all signups:
  unravelroad@gmail.com (also the Hostinger login, via "Log in with Google").
- Instagram: **@unraveled.road** (company) · **@adityalohia_100** (founder).
- Hosting: **Hostinger Premium Web Hosting**, bought 25 Nov 2026, expires **25 Nov 2027**,
  renews at ₹449/mo — review before renewal.
- Domains (Hostinger): unraveledroad.com (site), unraveledroad.in (→ .com 301, expires
  20 Nov 2027).
- Deploy: hPanel File Manager → replace files in `public_html`. **Never** use the
  "delete site and re-create" workaround — it wipes `private_leads/` and any private folder.
  Download leads first if ever forced to.
- Claude reaches Hostinger through Claude in Chrome on adi's Mac (built-in browser is
  blocked by Hostinger's Cloudflare check).

## 11. Spec documents

This file sits at the root of adi's `Unravel road/` folder so every Claude Code session in
any subfolder (e.g. `Website coming soon/v3 final/`) loads it. The other specs are in
`Unravel road/specs/`, and copies of all of them are in the claude.ai project under
`claude/specs/`.

| File | What it holds |
|---|---|
| `CLAUDE.md` | This file. Memory, rules, decisions, state |
| `PRD.md` | What we build, for whom, in which gate, and how we judge it |
| `TRD.md` | Stack, architecture, endpoints, security, deploy, testing |
| `APP_FLOW.md` | Sitemap, visitor flows, ops flows, state machines |
| `DATABASE_SCHEMA.md` | MySQL/MariaDB schema by gate, rule→constraint map, tests |
| `schema.sql` | Runnable DDL (tested on MariaDB 10.11) — import in phpMyAdmin |
| `UI_UX_DESIGN_WORKFLOW.md` | Page wireframes, UX rules, design→build→QA workflow |
| `DESIGN.md` | Design system: tokens, type, components, logo usage |

Older research and decisions live in the claude.ai project "Unravel road" (35 docs under
`claude/`), e.g. `website-brand-master-spec.md`, `solo-founder-playbook.md`,
`ai-trip-planner-idea.md`, `ne-scouting-expedition-audit.md`.

## 12. How to work on code here

- Read `PRD.md` → build only the current gate. If asked to build a later-gate feature,
  say which gate it belongs to and what must be true first.
- Stack is fixed for Gates A–B: static HTML/CSS/vanilla JS + PHP 8 + MySQL/MariaDB on
  Hostinger shared hosting. No framework, no Node on the server. See `TRD.md`.
- Secrets live in `private_config/` **above** `public_html`. Never commit or print them.
- Every form: honeypot + rate limit + server-side validation + prepared statements.
- Test locally with `php -S localhost:8000 -t public_html` before any upload.
- Before shipping: favicon 16px test, one-colour logo test, Lighthouse mobile ≥ 90
  performance and ≥ 95 accessibility, every form submits end-to-end, leads land in DB + email.

## 13. Keeping this file true

When a decision is made or a fact changes: update §4/§5/§8 the same day, with the date.
Remove a conflict from §8 only when adi has decided it, and log the decision in §5.
