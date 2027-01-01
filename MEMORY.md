# Unraveled Road: project memory

**How to keep this updated.** This file is appended to, not rewritten. In the same piece of work where something is decided, built or found: update "Current status" and its date, add a row to the decision log, and adjust the open questions, placeholders and "Next up". Never edit an old decision row; if a decision changes, add a new row that names the one it replaces. When the founder answers a question, move it to the decision log. Dates are YYYY-MM-DD.

## Current status (2026-12-19)

**Phase: P0, front end with dummy data. In progress.** The front end was being built while this snapshot was taken, so the rows marked "in progress" go stale first. Check the code before you rely on them.

| Area | State on 2026-12-19 |
|---|---|
| Scaffold | Done. Next.js 14.2.35, React 18, TypeScript, Tailwind 3, framer-motion, vitest, in `site/`. |
| Data contract | Done. `site/src/lib/types.ts`. |
| Dummy data | Done. 5 cities, 12 trips (4 solo, 4 couple, 4 corporate), 3 meet-ups, in `site/src/data/`. |
| Money logic | Done and tested. `site/src/lib/pricing.ts`. |
| WhatsApp link | Done and tested. `site/src/lib/whatsapp.ts`. Carries no number until the real one is set, so WhatsApp asks the person to choose a contact. |
| Preferences state (type, city, budget) | Present, with tests. `site/src/lib/prefs.tsx`, `prefsState.ts`. |
| UI parts | Present. Button, Icon in `site/src/components/ui/`. Milestone and RoadSpine were removed in the redesign. Colours, radii, outline and shadows are tokens in `site/src/app/globals.css`. |
| Redesign ("valley bill" with a light neo-brutalist layer) | Built 2026-12-19, replacing the dark yellow "highway signage" look. Spec: `docs/REDESIGN.md` (section 15 for the layer), colours in `docs/PALETTE.md`. Same build: design-review, performance and accessibility fixes (floating WhatsApp button hidden while it would cover a control, top bar wraps with enlarged text, call-back errors clear when corrected, leads carry type, city and budget, no fake WhatsApp number, intro can be skipped before the app loads and ends by itself after 4 s). Checked on the production build in headless Chrome: 83 tests, type check, lint, Lighthouse mobile 100/100/100/100 (LCP 0.8 s, CLS 0), Hallmark linter 3 FAIL, all in the frozen loader. Not checked: a real phone, Safari, Firefox, a screen reader. Evidence in `site/.qa/redesign/`. |
| Page sections | Done and integrated (2026-12-19, later the same day). `page.tsx` composes every section in the order `docs/design.md` gives; no stub is left. Checked in headless Chrome on the production build at 390 px and 1440 px (and 320 px for sideways overflow): first visit, pop-up, switch, slider, empty state, call-back form with no webhook (says "not sent"), corporate view. Screenshots: `site/.qa/`, made by `site/.qa/shots.mjs`. Not checked: real phones, Safari, Firefox, a screen reader. |
| Loader | Done (2026-12-19). `site/src/components/loader/`: the tunnel and snow-valley scene ported from the v6 mockup. Seen running inside the built app: plays about 6 s, then the pop-up opens; Skip, Escape, reduced motion and a second visit in the same session all skip it. `?loader=off` turns it off, `?loaderT=2.1` freezes it on that second. Not checked on a real phone or in Safari. |
| `/api/callback` | Built for P0 (seen 2026-12-19, after the snapshot above). `route.ts` validates with `validate.ts`, forwards to `CALLBACK_WEBHOOK_URL`, answers 503 when it is missing and 502 when the webhook refuses or times out. Not tried against a real webhook: no address has been given, so no lead is delivered anywhere yet. |
| Review fixes | Applied 2026-12-19 (after integration), from two reviews of the built page: centre line, first screen, live trip count in the hero, loader framing on phones, floating button mark, phone trip list, call-back failure focus, focus under the top bar, and nine smaller ones. Checked in headless Chrome on the production build at 390 and 1440 px (also 320, 360, 1024, 1280). Screenshots: `site/.qa/final/`, made by `site/.qa/final-shots.mjs`, which also prints the measurements. `tsc`, `npm test` (77 tests in 7 files), lint and build pass. |
| Supabase backend | Not built. No `supabase/` folder. Planned for P1. The P1 migration and the P2 draft are written out in `docs/DATABASE_SCHEMA.md` and were run on a plain Postgres 15 with stand-in roles, not on a Supabase project. |
| Deployment | None. Nothing is on Vercel. |
| Version control | The project is not a git repository yet. |
| Tests | On 2026-12-19, after integration: `npx tsc --noEmit`, `npm test` (74 tests in 7 files), `npm run lint` and `npm run build` all pass. |
| Documents | All written and checked against each other on 2026-12-19: `docs/design.md`, `PRD.md`, `TRD.md`, `APP_FLOW.md`, `DATABASE_SCHEMA.md`, `BUILD_PLAN.md`, `DEPLOYMENT.md`, plus `CLAUDE.md`, `BRAIN.md` and this file. `DATABASE_SCHEMA.md` wins on names and types. Vendor facts (plans, terms, SMS registration) in them are from memory and unverified. |

## Decision log

Decisions from the design conversation carry the date they were written down in `docs/design.md`. "Founder" decisions are fixed. "Assistant" decisions are recommendations and can be changed. The reasoning is in `BRAIN.md`.

| Date | Decision | Decided by |
|---|---|---|
| 2026-12-19 | Travellers pay Unraveled Road ₹0. The traveller pays the partner's normal direct price. The company earns 5–10% from partners. | Founder |
| 2026-12-19 | Every trip card shows the cost breakdown, "You pay us ₹0" and "We earn ₹X from partners". | Founder |
| 2026-12-19 | The group's own cab company does the road travel. | Founder |
| 2026-12-19 | Budgets are door to door and per person, for every traveller type. | Founder |
| 2026-12-19 | First visit: loader, then a closeable pop-up (who, city, budget) over a general homepage. | Founder |
| 2026-12-19 | A pill switch (All / Solo / Couple / Corporate) in the top bar and a budget slider filter trips instantly, with no reload. | Founder |
| 2026-12-19 | No room sharing by default. Solo travellers meet on the route. Sharing a stay is opt-in only, with agreed terms. | Founder |
| 2026-12-19 | Everyone who books or joins a meet-up is verified by Aadhaar and phone. No ID while browsing. | Founder |
| 2026-12-19 | The goal of a first visit is a lead: "Call me back" or WhatsApp. No booking on the site in v1. | Founder |
| 2026-12-19 | The team builds base trips. An AI adjusts them later. v1 uses team-built trips only. | Founder |
| 2026-12-19 | Loader: from behind a kinetic-yellow boxy 4x4 with roof luggage, dark tunnel, snowy Manali valley, then the scene drops and the hero appears. Use the current drawn car. | Founder |
| 2026-12-19 | The backend is Supabase with Postgres. "No backend in v1" now describes phase 0 only. | Founder |
| 2026-12-19 | Stack: Next.js 14 (app router), React 18, TypeScript, Tailwind 3, framer-motion, in `site/`. | Assistant |
| 2026-12-19 | One page (`/`). Type, city and budget are client state, mirrored to the URL and localStorage. | Assistant |
| 2026-12-19 | Call-back form: name, phone, preferred time. It never pretends to succeed. | Assistant |
| 2026-12-19 | Loader rules: once per session, skippable, skipped for reduced motion, about 5.5 s. | Assistant |
| 2026-12-19 | "Highway signage" design system. Dark theme only. Kinetic yellow is the only accent. | Assistant (founder's brief; not yet confirmed) |
| 2026-12-19 | Front end on Vercel, functions in Mumbai (`bom1`). Supabase in Mumbai (`ap-south-1`). | Assistant |
| 2026-12-19 | No separate API server. Browser uses the anon key under RLS. Privileged writes use the service-role key on the server only. | Assistant |
| 2026-12-19 | Row Level Security on every table. | Assistant |
| 2026-12-19 | Three environments: local, trial (Vercel preview + its own Supabase project), production. | Assistant |
| 2026-12-19 | Schema changes only through SQL files in `supabase/migrations/`. | Assistant |
| 2026-12-19 | Phases P0 to P3 (see `CLAUDE.md`). | Assistant |
| 2026-12-19 | Table names: `cities`, `partners`, `trips`, `trip_cost_lines`, `trip_travel_fares`, `leads`, `travellers`, `traveller_verifications`, `meetup_routes`, `meetup_members`, `bookings`. | Assistant |
| 2026-12-19 | Money is whole rupees as integers. Each cost line stores the traveller's price and the partner earning. Totals and "we earn" are derived. | Assistant |
| 2026-12-19 | Never store an Aadhaar number or a copy of the card. Store only verified status, last 4 digits, provider reference, time. Verify through a licensed KYC provider. | Assistant |
| 2026-12-19 | `docs/DATABASE_SCHEMA.md` owns table, column and function names and types. Other documents follow it. | Assistant |
| 2026-12-19 | Leads are saved only through the database function `create_lead()`, which applies two rate limits (per phone, per caller address). `leads.ip_hash` holds a keyed hash of the address, emptied after a day. | Assistant |
| 2026-12-19 | The second environment and its branch are both called "trial". This replaces the `staging` branch name in the first draft of the deployment document. | Assistant |
| 2026-12-19 | P0 is shown on the trial link only. The public launch is recommended at the end of P1. Not confirmed by the founder (Q4). | Assistant |
| 2026-12-19 | Meet-up members see each other's chosen display name only. Opt-in stay sharing is built in P2 and stays off until the terms are agreed (Q27, Q28). | Assistant |
| 2026-12-19 | The call-back request keeps the P0 field names (`name`, `phone`, `time`, `tripId`); P1 adds `consent`, `context` and a trap field. Routes and status codes are in `docs/TRD.md` section 8. | Assistant |
| 2026-12-19 | Point-in-time database recovery is switched on before P2. | Assistant |
| 2026-12-19 | Business metrics carry no target until there is real traffic (Q24). | Assistant |
| 2026-12-19 | Hover styles apply only where a pointer can hover (`hoverOnlyWhenSupported` in `tailwind.config.ts`): on a phone a tapped button otherwise kept its hover colour. `whatsappLink` takes an optional `note` line (used by meet-ups). `tsconfig.json` has `target: ES2017`. | Assistant |
| 2026-12-19 | The meet-up line reads "Own room always. Sharing a stay only if you choose." `docs/design.md` has the shorter "Sharing only if you choose."; the longer one is closer to the founder's words. | Assistant |
| 2026-12-19 | Public data is read with the anon key on the server in P1; the browser starts using that key in P2. This refines the row above that says the browser uses the anon key. RLS "on every table" means RLS enabled: `partners` and `leads` have no policy on purpose. | Assistant |
| 2026-12-19 | Centre line: the full dashed line is drawn from 1280 px up at 40% opacity. Below that, one dash sits on each section boundary. At 1024 to 1279 px the hero headline crosses the centre, so the full line would run through text. This replaces the 7% line on every width. | Assistant |
| 2026-12-19 | On a phone the trip list shows 6 cards and a "Show all N trips" button, and the breakdown is two by two with no icons; there the travel line reads its mode ("Cab", "Flight") in place of "Travel" (screen readers hear both). | Assistant |
| 2026-12-19 | On a trip card "We earn ₹X from partners" is drawn as a ledger row, "We earn from partners" on the left and the amount on the right. The words in the page are still in the founder's order, so it is read out and copied as "We earn ₹X from partners". | Assistant |
| 2026-12-19 | Milestone stones are numbered 01 to 04 (How we earn, Trips, Meet-ups, Trust). The hero has no stone, so starting at 02 looked like a missing section. | Assistant |
| 2026-12-19 | The pop-up carries the promise line "Door to door trips. You pay us ₹0." above step 1, because on a first visit it is the first screen. The hero card shows a live "N trips fit · See them" line under the slider. | Assistant |
| 2026-12-19 | Loader on an upright phone: the scene is fitted to the cruising car (about 80% of the width, 70% at the end of the cruise), the right-hand lane is cropped, and the wordmark is 28 px on a dark plate above the car. Wide screens keep the mockup's framing. While the loader plays the page behind it is `inert`. | Assistant |
| 2026-12-19 | Colours: blue, beige and one loud colour (orange) at about 60:30:10, with calm contrast. Yellow stays only on the car in the loader. This replaces the dark yellow "highway signage" design in `docs/design.md`. | Founder |
| 2026-12-19 | Style: a light neo-brutalist layer, the "a little" strength chosen from a side-by-side preview: 2 px outlines and hard shadows in the text's deep blue (never black), 6 and 4 px corners, one tilted ₹0 sticker. No bento grid. | Founder |
| 2026-12-19 | With no WhatsApp number set, links carry no number, so WhatsApp asks the person to choose a contact. The fake number was removed. | Assistant |
| 2026-12-19 | The floating WhatsApp button is hidden wherever it would cover a control or an amount. Below 1280 px that leaves it visible only near the end of the page. Open for the founder: show it more and accept some overlap. | Assistant |
| 2026-12-19 | The loader folder stays frozen except its inline script: Skip or a tap ends the intro before the app loads, and the intro ends by itself after 4 s if the app has not started. | Assistant |
| 2026-12-28 | In `web/` (the PHP site): plan pages at `/plans/`, 45 plans in 22 places, each opening into a full-screen licensed photo of the place (Wikimedia Commons, credited on the page). The founder asked for every plan, not only the 4–6 the package notes suggest for launch. Drafts until vendors confirm; no prices shown. See `web/README-BUILD.md`. | Founder |
| 2026-12-28 | In `web/`: the home page is rebuilt around a search and photo cards (who, kind of trip, place, weekend) that open the plan pages. MakeMyTrip was the inspiration for the order of things, not its design; no prices, offers or urgency. The drawn road is gone from the home page; the tunnel intro stays. Four colours (green, cream, yellow, coral) on the home and plan pages only. "Plans" is in the header. | Founder |
| 2026-12-28 | In `web/`: the green tint is off every photo; names sit on a cream label under the picture. The four colours now reach every public page through `brand.css`: cream page, yellow main button, green closing band, coral dots. After an audit as an undecided customer: trips and plans link to each other, the quote sheet knows the plan, a shared link shows the place, and the empty "photo of adi" box is off About until there is a photo. | Founder (tint and colours); the rest from the audit |
| 2026-12-28 | In `web/`: an owner's price never goes live by itself. This replaces the 24 Dec "live after 48 hours" rule in `design/STAYS-BACKEND-DESIGN.md`. We approve at the suggested price or set our own. | The founder: the vendor's first price must not go straight onto the website. |
| 2026-12-28 | In `web/`: `/ops/` is the vendor CRM: applications, a four-point check before approval, decline, follow-up day, history, search, and invitations by email. The home page has "Connect your hotel". Needs `db/vendors-crm.sql` on the live database. | The founder asked for a vendor page, verification, and invite or approve. |
| 2026-12-28 | In `web/`: plans are separate for each traveller. Solo and friends see only lesser-known places, honeymooners only honeymoon plans. Four well-known places (Rishikesh, Varanasi, Varanasi and Prayagraj, Amritsar) show only under "Everyone". | The founder: solo travellers and honeymooners must not see each other's trips. |
| 2026-12-29 | In `web/`: both dashboards (`/ops/`, `/partner/`) have their own shell: a side menu, phone tabs, figures, tables, a bell. The RecruitKR CRM was the reference for the layout and the modules, not for its workflow or code. New: who has how many rooms free by night, an availability calendar for owners, a JSON API. See `web/README-BUILD.md`. | Founder |
| 2026-12-29 | In `web/`: the team gets its own logins to `/ops/`. Members work with hotels and see rooms and prices; only a founder approves hotels and prices, sets a stay live or pauses it, and manages the team. Needs `db/vendors-team.sql` on the live database before the new code. | Founder; that a stay's status is founder only was the assistant's choice, because it publishes. |
| 2026-12-29 | In `web/`: the founder, every active team member and the owner are told inside their dashboard when something happens. No new emails. An owner hears only about their own hotel. | Founder; no new emails was the assistant's choice. |
| 2026-12-30 | In `web/`: a second colour version of the public site to compare, built from the founder's main colour `#14534B` (accent `#F2A53A`, light `#93CFC7`, dark `#08201D`). The live colours are unchanged and nothing is switched over. It is `web/tools/palette/`: one stylesheet and a local router. | Founder (main colour, separate version); where each colour goes was the assistant's choice. |
| 2026-12-30 | In `web/`: plan photos move under the pointer or a touch, like the hero lake: water ripples, leaves sway, mist drifts, snow blows, and the tiger turns its head and blinks. The home hero's mountain snow blows too. People in photos are never moved. Reduced motion or data saver keeps the still photo. Shared code, so it is in both colour versions. See `web/README-BUILD.md`, "Moving photos". | Founder (animation on every photo, snow and tiger); keeping people still was the assistant's choice. |
| 2026-12-31 | In `web/`: the photo animations were redone, and replace the row above. Each of the 45 plan photos has its own scene (snowfall and snow slides on the snow mountains, steam from the hill train, prayer flags, the tiger). They also play on the full-screen photo of an opened page, and on phones they start and stop by themselves as the photo comes into and leaves the screen. See `web/README-BUILD.md`, "Moving photos". | Founder (real snowfall, a scene for every photo, autoplay on phones); what moves in each photo was the assistant's choice. |
| 2026-12-31 | In `web/`: the founder's new logo is on the site: header, footer, dashboard, browser icons and share image. The files are `web/public_html/assets/brand/logo.svg` and `logo-on-dark.svg`; the originals are in `design/logo/2026-12-30-new/`. The large footer picture still has the name drawn in the old lettering. Running `web/tools/checks/make-og.mjs` would overwrite the founder's share image. | Founder (logo). |
| 2027-01-01 | In `web/`: the founder's version 4 logo (soft round letters) replaces the one in the row above, in the same files. App and browser icons did not change. Originals: `design/logo/2026-12-31-v4/`. | Founder. |
| 2027-01-01 | In `web/`: the home page has a Bunny AI section with the founder's new 3D rabbit, from their video as an animated WebP. There is no AI key yet, so questions open in WhatsApp and the section says so; with `bunny` on and a key in `config.php` they go to the chat. Left out of the founder's mockup: "190+ countries" (not true), recent trips, attach and microphone (nothing behind them). The chat page still uses the older drawn Bunny. | Founder; the WhatsApp fallback and the omissions were the assistant's choice. |
| 2027-01-01 | In `web/`: new footer. It is the view inside the logo's "o" opened up (sun, hill, road), with the logo large, a jeep that drives in with the scroll, and night when it is night in Jaipur. The old car picture with the old lettering is no longer used. | Founder; the WhatsApp fallback and the omissions were the assistant's choice. |

## Open questions waiting on the founder

This is the single merged list for the whole project, de-duplicated from all nine documents on 2026-12-19. Each document keeps a short list of the questions that touch it and points here. "PRD no." is the number in `docs/PRD.md` section 10, where one exists. When the founder answers a question, move it to the decision log. Nothing below has been decided, and no document assumes an answer.

### Now: before trial round 1

| # | Question | Blocks | PRD no. |
|---|---|---|---|
| Q1 | Are the page layout ("Page, top to bottom" in `docs/design.md`) and the "highway signage" design direction approved: dark theme only, yellow as the only accent, milestone-stone headings, the centre-line spine? `docs/design.md` does not list either under the founder's decisions. | The whole UI | none |
| Q2 | What is the WhatsApp number, and who answers it? | Every WhatsApp button. Until it is set, links carry no number and WhatsApp asks the person to choose a contact. | OQ-2 |
| Q3 | Where do call-back leads go? For P0, the webhook address. From P1: a CRM, the group's own OS, or somewhere else? Who owns new leads, who calls back, in what hours, how are they told a lead arrived, and what call-back time may the success message promise? | The call-back form in P0. The alert step in P1. | OQ-3 |
| Q4 | Does the site go public at the end of P1 (recommended), or earlier with labelled sample trips? | The order of work, and what "launch" means in every document | OQ-19 |
| Q5 | Where does the code live? A private GitHub repository is assumed; the project is not in git today. Should the working folders `.superpowers/` and `graft/` be kept out of it? | The first deployment step | none |
| Q6 | Who holds unraveledroad.com, where is it registered, and does it already receive email? | The trial address and the public site | none |
| Q7 | Which Vercel team and plan does this project use, and who pays? Are paid Vercel and Supabase plans approved for production from P1? | Hosting. The assistant did not check either vendor's current plans or terms. | none |
| Q8 | Who are the 5 to 8 trial testers, and when can three of them be watched using the site? | Trial round 1 | none |
| Q9 | The pop-up: does closing it early count as "seen" (built: yes)? Should a link that already carries choices skip it (not built)? | First-visit behaviour | none |
| Q10 | Are the preferred-time choices on the call-back form right: Morning, Afternoon, Evening, Any time? | The form | none |
| Q11 | Do we measure visits, and with which tool? Should WhatsApp taps be counted anonymously? Does measuring need a consent notice? (confirm with a lawyer) | Every success metric in the PRD. None can be measured today. | OQ-9 |

### Before P1 is built or goes public

| # | Question | Blocks | PRD no. |
|---|---|---|---|
| Q12 | What is the cab company's name, and may the site name it? | The trust section | OQ-1 |
| Q13 | What are the real launch cities, trips, partners and partner rates? Which partners have agreed to 5–10%? Can collecting them start now? Once prices are real: the slider's range and the default budget. | Replacing dummy data. The slowest P1 item. | OQ-5 |
| Q14 | What does "We earn" show on a travel line done by the group's own cab company: does it pay a referral, or is it ₹0? And on train and flight tickets, where there may be no referral? The dummy data assumes 5% on all travel. | The honesty of the number on every card | OQ-4 |
| Q15 | Is 5–10% a hard rule the product should enforce, or the usual range? Is it measured on each line or on the trip total? | A database rule, the money check, and the wording "5–10%" on the site | OQ-18 |
| Q16 | May a visitor see each line's partner earning (as now), from which a percentage per line can be worked out, or only one total per trip? | The data contract in `docs/design.md` and the P1 data shape. Decide before P1 is built. | none |
| Q17 | Who re-checks partner prices against the direct price, and how often? | The "same price as booking direct" promise. A "price checked on" column is added once this is answered. | OQ-7 |
| Q18 | Who may read leads? Which one or two people get Supabase dashboard access to edit trips (they can then read every lead)? Who is the named approver for production releases? | Accounts in P1 | none |
| Q19 | Legal review before real phone numbers are collected (confirm with a lawyer, DPDP Act 2023): the consent wording on the call-back form and whether a tick box is needed; what must be recorded as proof; how long leads are kept; whether a keyed hash of the caller's IP address may be kept for a day; whether a privacy policy and terms page are needed; whether any of this data may leave India (a CRM, the host's logs). | P1 going live | OQ-10 |
| Q20 | Do we move off Next.js 14 before P1 goes live? The assistant believes it is past its security-support window and did not verify that. | P1 going live | none |
| Q21 | Which uptime service, and whose phones get the alert? | Monitoring | none |
| Q22 | Corporate: what is the hero line? Should a corporate enquiry ask for company name and team size (and work email, dates, a note), and in which phase? `leads` has no columns for them. | Corporate view and form | OQ-15 |
| Q23 | When does the team need its own admin screen instead of the Supabase dashboard? | After P1 | OQ-13 |
| Q24 | What targets should the business metrics have (lead rate, reach rate, time to first call, lead-to-trip)? | Judging P1. No baseline exists. | OQ-20 |

### Before P2

| # | Question | Blocks | PRD no. |
|---|---|---|---|
| Q25 | Which KYC provider, and which method (DigiLocker or Aadhaar offline e-KYC)? May Aadhaar be the only accepted ID, or must another be offered, for example to a foreign national? May the last 4 digits and the provider's reference be stored? (confirm with a lawyer, Aadhaar Act) | Verification | OQ-6 |
| Q26 | Which SMS provider sends the phone OTP? Does it need a business SMS registration, and how long does that take? (The assistant believes it does; not verified.) | Sign-up | none |
| Q27 | In a meet-up, what may verified members see of each other, and when: name, phone, photo? Today: a chosen display name only. How do members contact each other: a team-run WhatsApp group, a one-to-one introduction by the team, or something on the site? Is there a limit on members per route? | Meet-up design | OQ-11 |
| Q28 | When does opt-in stay sharing switch on? What do the "agreed terms" say, who writes them, and who carries the risk if something goes wrong? (founder and lawyer) | Stay sharing. Built in P2, off until answered. | OQ-12 |
| Q29 | Is there a minimum age for joining a meet-up or booking? (confirm with a lawyer) | Sign-up rules | OQ-16 |
| Q30 | Should solo travellers be able to limit meet-ups, for example women-only groups? | Meet-up design | OQ-17 |
| Q31 | Who owns complaints between travellers, and what is the process? A member-to-member report has no table yet. | Report and block | none |
| Q32 | How long are traveller and verification records kept, and how does a person ask for deletion? (confirm with a lawyer) | Accounts | none |

### Before P3

| # | Question | Blocks | PRD no. |
|---|---|---|---|
| Q33 | Which WhatsApp chatbot vendor, and which AI provider? | Chatbot hand-off, AI adjustment | OQ-2 |
| Q34 | At booking, does the traveller pay each partner directly, or once through the site? If through the site: which gateway, and does money passing through Unraveled Road change the "You pay us ₹0" wording? | Bookings. The `bookings` table waits on this. | OQ-8 |
| Q35 | For a corporate booking, is every team member verified, or only the person who books? | Corporate bookings | OQ-14 |
| Q36 | Booking rules: cancellation, changes, and who confirms with the partner. | Bookings | none |

## Known placeholders in the code

Every one is marked with a `PLACEHOLDER` comment. Search with `grep -rn PLACEHOLDER site/src`.

| File | Placeholder | Replace with |
|---|---|---|
| `site/src/lib/site.ts` | `cabCompany: '[Cab company name]'` | The cab company's real name |
| `site/src/lib/whatsapp.ts` | No number when `NEXT_PUBLIC_WHATSAPP_NUMBER` is not set (the fake number was removed on 2026-12-19). Links are `https://wa.me/?text=...` and WhatsApp asks the person to choose a contact. | The real number, set in the environment |
| `site/src/data/cities.ts` | Delhi, Chandigarh, Mumbai, Bengaluru, Jaipur | The real departure cities |
| `site/src/data/trips.ts` | 12 dummy trips. Every title, price and partner rate is invented. | The team's real base trips and partner prices (Supabase in P1) |
| `site/src/data/meetups.ts` | 3 dummy meet-ups. Routes, dates and counts are invented. | Real meet-ups (P2) |
| `site/src/components/trips/TripsSection.tsx` | Visible line "Sample trips and prices. Not real offers yet." | Remove when real trips land |
| `site/src/components/MeetUps.tsx` | Visible line "Sample routes for now. Ask us which routes are open." | Remove when real routes land |
| `site/src/components/FloatingWhatsApp.tsx`, `Hero.tsx` | A dashed ring round the floating button (since 2026-12-19; it replaced the "Placeholder no." tag, which sat over page content on a phone) and a line under the hero buttons, shown only while `NEXT_PUBLIC_WHATSAPP_NUMBER` is unset. | Nothing to edit: both go once the number is set |
| `site/src/components/loader/` | The round "40" speed-limit signs in the tunnel. Not a checked fact about the Atal Tunnel. | Confirm or change the number |

## Known gaps between the code and the documents

Seen in `site/` on 2026-12-19. The code was still being written, so check before relying on this list.

| Gap | Document | Code today |
|---|---|---|
| A missing WhatsApp number must not open a wrong chat. | PRD 5.12 | Fixed on 2026-12-19: links carry no number, so no wrong chat can open. The hero and the floating button show a "number not set yet" mark. Not checked on a real phone. |
| A call-back lead carries the traveller type, city and budget. | PRD 5.3 | The form sends `name`, `phone`, `time` and `tripId` only. The webhook receives no type, city or budget. |
| A link that already carries choices does not open the pop-up. | APP_FLOW section 1 | The pop-up opens for any first-time visitor. |
| An unknown trip on a lead is dropped, not refused. | TRD 5.2 (P1) | The P0 route answers 400 for an unknown `tripId`. |
| The loader plays the tunnel scene. | `docs/design.md` | Closed 2026-12-19: the loader is built and plays. |
| `/api/callback` is safe to expose. | Decision log: the rate limits arrive with `create_lead()` in P1 | P0 has no rate limit, captcha or body-size cap. Fine on the trial link, not for public traffic. |
| A member can report another member. | PRD 6.8 | Not designed. The schema has no table for it. |
| Each line has a "price checked on" date. | TRD risk R6 | Not in the schema. Waits on Q17. |

## Next up

1. Done 2026-12-19: the P0 page sections.
2. Done 2026-12-19: the loader port.
3. Set `CALLBACK_WEBHOOK_URL` once the founder says where leads go (Q3), and try the call-back form against it. Close the gaps listed above that belong to P0.
4. Done 2026-12-19 in headless Chrome: 390 px and 1440 px, reduced motion, tests, lint, build. Still to do by hand: a real Android phone and an iPhone (loader frame rate, slider drag), keyboard-only pass, a screen reader.
5. Put the project in git and create the Vercel project (`bom1`). The `trial` branch is the trial build (`docs/DEPLOYMENT.md` section 7).
6. Get the founder's answers to the questions under "Now" (Q1 to Q11).
7. Left from the review of 2026-12-19, not done: send traveller type, city and budget with a call-back lead (the PRD 5.3 gap above; it changes the validator, the route and their tests), and hide the default trip list until saved choices load (a reload in the same session shows 12 cards for about 150 ms; not done because hiding the list also hides it from a browser without JavaScript).
8. P1: create `supabase/`, create the first migration from `docs/DATABASE_SCHEMA.md` section 7 (six tables, the view `trip_prices`, the function `create_lead()`, with RLS), read trips from Supabase, save leads from the call-back form. Order of work: `docs/BUILD_PLAN.md` section 5.
