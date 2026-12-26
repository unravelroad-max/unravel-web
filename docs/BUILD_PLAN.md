# Unraveled Road: build plan (the trail from today to launch)

Date: 2026-12-19. Companion to `design.md` (what the founder decided) and `DEPLOYMENT.md` (where it runs and how releases work). Table, column and function names come from `DATABASE_SCHEMA.md`; routes and environment variable names from `TRD.md`.

How to read this file:

- **Decided** = the founder's call, taken from `design.md`. Fixed.
- **Recommended** = the assistant's call. Can be changed.
- **Open** = nobody has decided yet. Nothing here invents an answer.

Effort sizes, with no dates on purpose:

| Size | Meaning |
|---|---|
| Small | One focused piece of work. No outside party involved. |
| Medium | Several connected pieces. One developer can hold all of it. |
| Large | Needs outside vendors or legal review, and more than one trial round. |

## 1. The trail at a glance

| Step | What it is | Effort | It ends when |
|---|---|---|---|
| P0 | The one-page site with dummy data. No database. | Medium (in progress) | The page is complete and a preview link opens on a phone |
| Trial round 1 | Founder and a few travellers click through P0 | Small | Feedback is logged and the blocking items are fixed |
| P1 | Trips, cities, partners and leads in Supabase. Call-back form saves a lead. The team edits trips in the Supabase dashboard. | Medium | Real trips are in, a lead reaches the team every time |
| Trial round 2 | Same people, real trips, real lead path | Small | The go/no-go checklist (section 6) is all "yes" |
| **Launch** | unraveledroad.com goes public | Small | Domain is live and the first-week watch is done |
| P2 | Phone OTP accounts, ID verification through a licensed KYC provider, route meet-ups. Opt-in stay sharing is built but stays off until the terms are agreed. | Large | Verified travellers can join a meet-up safely |
| P3 | WhatsApp chatbot hand-off, AI trip adjustment, bookings | Large | Each of the three parts ships on its own |

**Recommended:** the public launch comes at the end of P1, not P0. P0 shows made-up prices. A public site that promises "same price as booking direct" must show real ones and must not lose a lead. P0 goes on the trial link, with its sample data labelled, not on the public domain. The PRD says the same (PRD OQ-19). The founder has not confirmed this and can overrule it (section 10).

## 2. Rules that hold in every phase

| Rule | Source |
|---|---|
| The traveller pays Unraveled Road ₹0. Every trip shows "We earn ₹X from partners". | Decided |
| Totals and "we earn" are calculated from the cost lines. Nobody types a total. Whole rupees only. | Shared architecture |
| A form never pretends to succeed. If a lead is not saved, the traveller is told. | Recommended (a builder's call in `design.md`) |
| Nobody is asked for ID while browsing. | Decided |
| Never store an Aadhaar number or a copy of the card. Only: verified yes/no, last 4 digits, the provider's reference, the time. | Shared architecture |
| Every database change is a migration file in `supabase/migrations/`. No table changes by hand in the dashboard. | Shared architecture |
| Every phase is shown on the trial build before it reaches production. | Recommended |

## 3. P0: the front end with dummy data

**Goal:** the complete first-visit page from `design.md`, running on dummy trips, so the founder can judge the look, the flow and the loader.

State today: the project scaffold, the data contract, dummy data files, and the pricing and WhatsApp helpers with unit tests exist in `site/`. The page sections are being built.

Build order:

1. Scaffold `site/` (Next.js 14, TypeScript, Tailwind, framer-motion). Exists.
2. Data contract in `src/lib/types.ts` and dummy cities, trips and meet-ups in `src/data/`. Exists.
3. `lib/pricing.ts` (`tripTotal`, `tripEarning`, `filterTrips`, `formatINR`) with unit tests. Exists.
4. WhatsApp link builder with the trip, city, budget and traveller type prefilled. Exists.
5. Design tokens: palette, the two fonts, the milestone-stone heading, the dashed centre line.
6. Top bar: wordmark, All / Solo / Couple / Corporate pill switch, "Call me back".
7. Traveller type, city and budget held in the URL and in localStorage.
8. Hero with city select and budget slider.
9. "How we earn" section.
10. Trips grid: count line, trip card with cost breakdown, "You pay us ₹0", "We earn ₹X", empty state.
11. "Meet travellers on your route" (All and Solo views only).
12. "Why trust us", footer, floating WhatsApp button.
13. Onboarding pop-up: who, city, budget. Closeable. Reopens from "Personalise".
14. Loader: tunnel to Manali, ported from the mockup. Once per session, skippable, off for reduced motion.
15. Call-back form and `/api/callback`. Answers 503 when `CALLBACK_WEBHOOK_URL` is missing, and the form says so. Exists, with a shared validator and unit tests.
16. Checks: 390 px and 1440 px wide, keyboard use, focus rings, contrast, the three per-type views.
17. Put the project in git, push to GitHub, connect Vercel, get the first preview link (`DEPLOYMENT.md` section 7).

**Done when:**

- `npm test`, `npm run lint` and `npm run build` pass in `site/`.
- Every section in `design.md` "Page, top to bottom" is present and behaves as written there.
- Changing the pill switch or the slider re-filters trips with no page reload.
- Every placeholder (cab company name, WhatsApp number, dummy trips) is visibly marked as one.
- The preview link opens and works on a real phone.

**Founder must supply before it can start:** nothing. It has started.

**Effort:** medium.

## 4. The trial build

**What it is:** one stable link that always shows the newest work, separate from the public site. The founder and a few real travellers click through it before anything goes live. It never touches production data.

**Recommended address:** `trial.unraveledroad.com`, tied to the `trial` branch. Until the domain is connected, the Vercel preview link does the same job.

### What it contains

| | Round 1 (after P0) | Round 2 (after P1) |
|---|---|---|
| Pages | The full one-page site | Same, with fixes from round 1 |
| Trips | Dummy. A strip at the top says "Trial build. Prices are examples." | Real trips and real partner rates for the launch cities |
| Call-back form | Works only if a webhook is set for the trial. Otherwise it says it cannot take requests. | Saves to the `leads` table in the trial Supabase project and alerts the team |
| WhatsApp button | Opens a chat to the real number if supplied, else a marked placeholder | Real number |
| Database | None | The trial Supabase project (Mumbai). Never production. |
| Question it answers | Do people understand it, trust it and remember it? | Would we be comfortable if a stranger used this today? |

Both rounds: the trial link is hidden from search engines, and is not shared in public.

### Who tests

**Recommended:** 5 to 8 people who are not staff. At least two solo travellers, two couples, one or two people who book team offsites. Most on their own phones. At least one on a low-cost Android on mobile data.

### How feedback is collected

1. **Watch three to five of them use it**, in person or on a screen-share. Do not help. Give three tasks:
   - "Find a trip from your city that fits your budget."
   - "Tell me what you would pay Unraveled Road, and what Unraveled Road earns."
   - "Ask us to call you back."
2. **Send everyone a short form** (five questions):
   - In your own words, what does this site do?
   - Did you believe "You pay us ₹0"? Why, or why not?
   - Where did you get stuck or confused?
   - Would you leave your phone number here? If not, what stopped you?
   - What is missing before you would plan a trip with us?
3. **One WhatsApp number or group** for screenshots of anything broken.
4. **One sheet is the feedback log.** Columns: what was said, who, how bad (blocks / annoying / idea), decision (fix now / later / no), done.
5. **Round 2 only, two numbers:** did every test lead arrive in `leads`, and how long until someone on the team saw it.

**Recommended, not building:** a feedback widget inside the site. A form and a sheet are enough for eight people.

Testers type real phone numbers. Treat them as personal data: same consent line as production, and delete the trial leads when the round ends.

## 5. P1: real trips and saved leads

**Goal:** the same page, now reading trips from Supabase and saving every call-back request as a lead. The team edits trips in the Supabase dashboard. No admin screen yet.

Build order:

1. Record the founder's answers that P1 depends on (table in section 9).
2. Run `supabase init` at the project root. The local database starts with `supabase start`.
3. Create the first migration from `DATABASE_SCHEMA.md` section 7: `cities`, `partners`, `trips`, `trip_cost_lines`, `trip_travel_fares`, `leads`, the view `trip_prices` and the function `create_lead()`. Row Level Security is switched on in the same migration that creates each table.
4. The access rules are in that same migration: the public (anon) key can read published trip data only. `leads` and `partners` have Row Level Security on and no policy, so that key cannot read them at all.
5. Put the P0 dummy data into `supabase/seed.sql` so local and trial databases start filled.
6. Add two Supabase clients in `site/`, both used on the server in P1: one with the anon key for public reads, one with the service-role key for private writes (`site/src/lib/supabase/admin.ts`, server only). The browser makes no database call until P2.
7. Switch trips and cities from the typed data file to Supabase reads. Keep `lib/pricing.ts` and its tests. Totals stay calculated.
8. Change `/api/callback`: check the input, record consent, and save through `create_lead()` with the service-role key, which also applies the rate limits. If the save fails, return an error. Add a hidden spam-trap field and the new variable `LEAD_HASH_SECRET`. Send the traveller type, city and budget with the form.
9. Alert the team about each new lead. The channel is **open** (section 10).
10. Add the consent line and a link to the privacy notice on the form. The wording needs a lawyer's review.
11. Add `/api/health`, which confirms the app can reach the database. Uptime checks call it.
12. Create the trial and production Supabase projects in Mumbai and apply the migrations (`DEPLOYMENT.md` section 7).
13. Add the automatic checks: lint, tests and build on every change; migrations applied by the pipeline.
14. The team enters real cities, partners and trips, following a one-page how-to. Run the money check (below).
15. Trial round 2. Fix everything marked "blocks".
16. Go through the go/no-go checklist (section 6). Copy the approved trip content to production. Connect the domain. Launch.
17. First week: check leads and uptime every day.

**The money check (recommended):** the view `trip_prices` lists, for every trip and every starting city, the total and what Unraveled Road earns, and the two check queries in `DATABASE_SCHEMA.md` section 8 must return no rows. A person compares the view with the partner agreements. Any trip outside the 5–10% the site states is fixed or unpublished before launch. How the 5–10% is measured is **open** (section 10).

**Done when:**

- A trip edited in the dashboard shows on the site without a developer.
- Every submitted call-back request is a row in `leads`, and the team is alerted.
- With the anon key, `leads` and partner rates cannot be read. This is tested, not assumed.
- No dummy trip and no placeholder text is left on the production site. The meet-up section stays on sample data until P2 and says so on screen (PRD 6.3).
- The go/no-go checklist is all "yes".

**Founder must supply before it can start:** see section 9. The real trips and partner rates are the slowest item. They are content work, not code, and they can begin now.

**Effort:** medium for the build. The content is the larger risk.

## 6. Go/no-go: moving the trial build to production

Every line must be "yes". One "no" means no launch. The founder signs off; the developer confirms the technical lines.

| Area | Check |
|---|---|
| Product | All round 2 feedback marked "blocks" is fixed |
| Product | The page works on a phone at 390 px and on a laptop at 1440 px |
| Product | No dummy trips, no placeholder names or numbers. The meet-up section is labelled as samples. |
| Money | Every published trip passed the money check for every starting city |
| Money | "You pay us ₹0" and "We earn ₹X" show on every trip card |
| Leads | A test request from a phone became a row in production `leads` and the team was alerted |
| Leads | With the database switched off in a test, the form showed an error, not a thank-you |
| Leads | A named person owns new leads, with an agreed response time |
| Privacy | The consent line and privacy notice are on the form, and a lawyer has seen them |
| Privacy | `leads` cannot be read with the anon key (tested) |
| Privacy | The list of people who can open the production database is written down and short |
| Technical | Tests, lint and build pass on the exact version being released |
| Technical | App and database both run in Mumbai (checked, not assumed) |
| Technical | The production database is on a plan with automatic backups, and one restore has been tried |
| Technical | The uptime check is running and its alert reached a real phone |
| Technical | The previous version can be restored in Vercel (tried once on the trial) |
| Operations | The WhatsApp number is answered, and by whom is agreed |
| Operations | Trial leads and test rows are deleted from production |

## 7. P2: accounts, verification, meet-ups

**Goal:** a traveller can sign in with a phone OTP, be ID-verified through a licensed provider, and join a meet-up with other verified travellers on the same route.

**Decided:** everyone who books or joins a meet-up is verified by Aadhaar and phone. Nobody is asked while browsing. No room sharing by default; sharing a stay is opt-in with agreed terms.

Build order:

1. Choose the KYC provider and the SMS provider. A lawyer reviews the verification flow and the consent text. This blocks everything below.
2. Register for business SMS in India if the SMS provider says it is needed (as far as the assistant knows it is: a sender ID and a message template; not verified). Start early; it depends on outside approval.
3. Write migrations for `travellers`, `traveller_verifications`, `meetup_routes` and `meetup_members`, with access rules. A traveller reads only their own record. Verification records cannot be written from the browser.
4. Phone OTP sign-in with Supabase Auth. It appears only when someone books or joins, never on arrival.
5. Verification flow through a server route. Store only status, last 4 digits, the provider's reference and the time.
6. Add a test that fails if a full Aadhaar number could reach the database or the logs.
7. Replace the dummy meet-up list with real `meetup_routes`. Joining requires a verified account.
8. Decide and build what members see of each other. Start with the least, as the schema has it: a display name the traveller chooses, shown only to verified members of the same route.
9. Opt-in stay sharing: both travellers accept the written terms before anything is shared. Build it, and switch it on only when the founder and a lawyer have agreed the terms.
10. Report and block, plus a written team process for complaints. Blocking is setting a verification to `revoked`. Reporting has no table in the schema yet and needs a migration.
11. A way for a traveller to ask for their data to be deleted or sent to them.
12. Turn on stronger backups (point-in-time recovery) before real identity records exist.
13. Security review of the access rules: try to read another traveller's data with the anon key and with a second traveller's login.
14. Trial round with invited travellers. Then open meet-ups on one route first.

**Done when:**

- Sign-in, verification and joining a meet-up work end to end on a phone.
- The database holds no Aadhaar number and no card image, and the test in step 6 proves it.
- The security review found no way to read someone else's record.
- A complaint has a named owner and a written process.

**Founder must supply before it can start:** see section 9.

**Effort:** large. Three outside parties (KYC provider, SMS provider, lawyer) set the pace.

**Confirm with a lawyer:** whether and how a private company may ask for Aadhaar, whether another ID must be offered, what consent wording is needed (Aadhaar Act, DPDP Act 2023), and how long verification records may be kept. This file gives no legal conclusion.

## 8. P3: chatbot hand-off, AI adjustment, bookings

**Goal:** a traveller can move from the site into a WhatsApp conversation that already knows their trip, get a base trip adjusted to their needs, and book.

**Recommended:** build and ship these as three separate pieces, in this order. Each is lower risk than the next.

1. **WhatsApp chatbot hand-off.** Choose the vendor. Pass the trip, city, budget and traveller type into the conversation. Link the chat to the lead.
2. Trial round for the hand-off, then release.
3. **AI adjustment of base trips.** The AI may rearrange or swap parts of a team-built trip. It never produces a price: every amount still comes from `trip_cost_lines` and `trip_travel_fares`.
4. At first, a team member approves each adjusted trip before the traveller sees it.
5. Trial round for adjustments, then release.
6. **Bookings.** Design the `bookings` table in full (outline only today). Only verified travellers can book.
7. Decide how money moves (open, section 10), then build confirmation, cancellation and change rules.
8. Trial round with real bookings on one route, then release.

**Done when:** each piece has passed its own trial round and its own go/no-go.

**Founder must supply before it can start:** see section 9.

**Effort:** large.

## 9. What the founder must supply

| Needed for | Item | Status |
|---|---|---|
| Trial round 1 | 5 to 8 testers and a time to watch three of them | Open |
| Trial round 1 | The WhatsApp number (or accept a marked placeholder) | Open |
| P1 | The cab company's name | Open |
| P1 | The WhatsApp number, and who answers it | Open |
| P1 | Where leads are worked (a CRM or the group's own OS), and who owns them | Open |
| P1 | The launch cities | Open |
| P1 | Real trips: for each, the per-person cost lines and what each partner pays Unraveled Road | Open |
| P1 | The partner list behind those trips | Open |
| P1 | The one or two people who will edit trips in the Supabase dashboard | Open |
| P1 | Lawyer-reviewed consent line and privacy notice for the call-back form | Open |
| P1 | Access to the domain unraveledroad.com, and billing owners for Vercel and Supabase | Open |
| P2 | Choice of KYC provider, and the contract with it | Open |
| P2 | Choice of SMS provider, and the business SMS registration | Open |
| P2 | Lawyer sign-off on the Aadhaar flow and consent | Open |
| P2 | Meet-up rules: what travellers see of each other, the stay-sharing terms, the complaints contact | Open |
| P3 | WhatsApp chatbot vendor | Open |
| P3 | Payment gateway, and the answer to "does traveller money ever pass through us?" | Open |
| P3 | Booking rules: cancellation, changes, who confirms with the partner | Open |

## 10. Open questions

The single merged list for the whole project is in `MEMORY.md`; the product questions keep their numbers in `PRD.md` section 10. These are the ones that block a step in this plan.

1. **Where do leads go once saved?** (PRD OQ-3) Until this is answered, step 9 of P1 cannot be finished. The team should not work leads inside the Supabase dashboard: anyone with dashboard access can read every table.
2. **How is "5–10%" measured?** (PRD OQ-4, OQ-18) On each partner's line, or on the whole trip total? Does the group's own cab leg count as partner earning? The money check needs one answer.
3. **Bookings and "You pay us ₹0".** (PRD OQ-8) If a payment gateway collects the traveller's money, the money passes through Unraveled Road even if none is kept. Is that acceptable, or does the traveller always pay the partner directly?
4. **Is unraveledroad.com already registered,** and who holds the login?
5. **Minimum age and who may join meet-ups** (P2, PRD OQ-16). Not discussed yet.
6. **Launch cities.** Launching with two or three cities and real trips is faster than waiting for all of them. Founder's call.
7. **Public launch after P0 or after P1?** (PRD OQ-19) This plan says after P1. If the founder wants P0 public with labelled sample trips, section 6 still applies, minus the database lines, and a lead webhook must exist first.
