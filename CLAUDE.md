# Unraveled Road: working instructions

Read this before you change anything. The reasons behind these rules are in `BRAIN.md`. What is built, what is waiting and what is next are in `MEMORY.md`.

## What this is

- unraveledroad.com gives door-to-door trip itineraries to Indian travellers: solo, couples and corporate teams.
- Travellers pay Unraveled Road ₹0. The company earns a 5–10% referral margin from hotels and service partners, and shows that amount on every trip.
- A first visit should end in a lead: "Call me back" or a WhatsApp chat. There is no booking on the site yet.

## Current state

| Part | State |
|---|---|
| Front end, phase 0 | In progress, in `site/`. Dummy data, no database, no login. |
| Supabase backend | **Planned, not built.** There is no `supabase/` folder, no database and no accounts. |
| Hosting | Not deployed. Target is Vercel (Mumbai, `bom1`) with Supabase in Mumbai (`ap-south-1`). |

Anything in `docs/` about the backend describes the target, not the present. Check `MEMORY.md` for the dated status before you assume something exists.

## Phases

Build only what the current phase covers. Do not build ahead.

| Phase | Scope |
|---|---|
| P0 (now) | Front end with dummy data. Call-back form and WhatsApp link. Shown on the trial link only. |
| P1 | Trips, cities, partners and leads in Supabase. The call-back form saves a lead. The team edits trips in the Supabase dashboard. No admin UI. The public launch is recommended at the end of P1 (not confirmed by the founder). |
| P2 | Traveller accounts by phone OTP. ID verification through a licensed KYC provider. Route meet-ups between verified travellers. Opt-in stay sharing is built here but stays switched off until the founder and a lawyer have agreed the terms. |
| P3 | AI adjustment of base trips, WhatsApp chatbot hand-off, bookings. |

## Where things live

The project folder name has a space. Always quote paths: `"/home/recruitkr-server/unraveled road"`.

| Path | What it is |
|---|---|
| `site/` | The Next.js app. All front-end code. |
| `site/src/app/` | Pages, layout, global CSS, route handlers. |
| `site/src/lib/types.ts` | The data contract. Change it in `docs/` first, then here. |
| `site/src/lib/pricing.ts` | Totals, earnings, filtering, rupee formatting. Carries the money promise. |
| `site/src/lib/whatsapp.ts` | Builds the prefilled `wa.me` link. |
| `site/src/lib/site.ts` | Site name, domain, labels, "per person" / "per head". |
| `site/src/app/api/callback/` | The call-back route and `validate.ts`, the validator the form and the route share. |
| `site/src/data/` | Dummy cities, trips and meet-ups. Replaced by Supabase in P1. |
| `supabase/migrations/` | SQL migration files. Does not exist yet (P1). |
| `docs/` | Product and architecture documents. See the list at the end. |
| `.superpowers/brainstorm/…/content/` | Source mockups from the design conversation. Read-only reference. |

## Commands

Run from `site/`. Checked against `site/package.json` on 2026-12-19.

```bash
cd "/home/recruitkr-server/unraveled road/site"
npm install      # install dependencies
npm run dev      # local server at http://localhost:3000
npm test         # unit tests (vitest, files named *.test.ts)
npm run lint     # eslint
npm run build    # production build
npm start        # serve the production build
```

Supabase CLI commands (local database, migrations) will be added here when `supabase/` exists.

Environment variables for P0:

| Variable | Used for | If missing |
|---|---|---|
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp links (country code + number) | Links carry no number (`https://wa.me/?text=...`), so WhatsApp asks the person to choose a contact, and the hero and floating button show a "number not set yet" mark |
| `CALLBACK_WEBHOOK_URL` | Where `/api/callback` forwards a call-back request | The API answers 503 and the form says the request was not sent |

Local values go in `site/.env.local`, which is git-ignored (`site/.env.example` lists them). Never commit a key.

P1 adds `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `LEAD_HASH_SECRET`. `docs/TRD.md` section 5.4 owns the names.

## Rules that must never be broken

| # | Rule | In practice |
|---|---|---|
| 1 | Travellers pay Unraveled Road ₹0. | Never add a fee, markup or service charge to a traveller's price. The traveller's price is the partner's normal direct price. |
| 2 | The earning shown comes from data. | "We earn ₹X from partners" is the sum of the partner earnings stored on the trip's cost lines and travel fare. Never hard-code, round up or estimate it in the UI. |
| 3 | Totals are derived, never typed. | Use `tripTotal` and `tripEarning` (later, the database equivalent). No total is stored and edited by hand. Money is whole rupees as integers. |
| 4 | No room sharing by default. | Solo travellers meet on the route and keep their own room. Sharing a stay is opt-in only, with agreed terms. |
| 5 | Never store an Aadhaar number or a copy of the card. | Store only: verified status, last 4 digits, the provider's reference, the time. This covers the database, logs, analytics and error reports. |
| 6 | No ID while browsing. | Verification happens only when someone books or joins a meet-up. |
| 7 | The service-role key never reaches the browser. | Use it only in server code (route handlers in P1). Never give it a `NEXT_PUBLIC_` name. Public data is read with the anon key, on the server in P1 and also in the browser from P2, and that key sees only what Row Level Security allows. |
| 8 | Row Level Security on every table. | A table without RLS enabled does not ship. RLS enabled with no policy is how a table is closed to the public key: `partners` and `leads` are like that on purpose. |
| 9 | Schema changes only by migration. | Add an SQL file in `supabase/migrations/`. Never change tables or columns in the dashboard. (Editing trip rows in the dashboard is fine. That is data, not schema.) |
| 10 | Leads and phone numbers are personal data. | Collect with consent. Only server code writes them (in P1 through the database function `create_lead()`). Limit who can read them. Never log a name, a phone number or an IP address. |
| 11 | Never pretend to succeed. | If a lead cannot be delivered, the form says so. Dummy values are marked `PLACEHOLDER`. |
| 12 | Mobile first. | Design at 390 px wide first, then 1440 px. Touch targets at least 44 px. Visible focus. WCAG AA contrast. |
| 13 | Keep the "valley bill" design system and its neo-brutalist layer. | See below. |

Where Indian law matters (Aadhaar Act, DPDP Act 2023), the documents say "confirm with a lawyer". Do not write legal conclusions into code comments or copy.

## Design system: "valley bill", with a light neo-brutalist layer

Full description in `docs/REDESIGN.md` (section 15 for the layer); colours and every contrast number in `docs/PALETTE.md`. The parts you must not drift from:

| Item | Rule |
|---|---|
| Palette | Blue, beige and one loud colour, about 60:30:10. Sky-blue page `#c0d9f3` with pale-blue card heads `#e7f1fc`. Beige `#f6ecd5` wherever a number is worked out or typed in. Deep blue `#214375` for the top bar and footer, `#203b6e` for text, outlines and hard shadows. Kit-bag orange `#f97322` with dark text `#091938` on it. Crimson `#a0163e` for errors only. |
| Tokens | Colours, radii, the outline width and the shadows are tokens in `globals.css`. No colour value in a component. |
| Accent | Orange is the only accent, and only ever a filled shape: the primary button, the ₹0 tag, the slider thumb, the floating WhatsApp button. Never text, a border or a line. |
| Yellow | Only on the car in the loader. |
| Contrast | Calm on purpose: nothing on the page is much lighter or darker than the page. No near-black, no pure white. Outlines and shadows are the text's own blue, never black. Text meets WCAG AA. |
| Outline | 2 px, in the text's blue, round every card, panel, dialog, button, field and the ₹0 tag. One width everywhere. |
| Shadow | Hard only: an offset down and right with no blur, in the same blue. 4 px on cards and panels, 6 px on dialogs, 3 px on the orange button, option rows, the floating button and the headline tag. Nothing else has a shadow. No soft shadow anywhere. |
| Shape | 6 px corners on cards, panels and dialogs; 4 px on controls. Only the floating button and the ticket's notches are round. |
| Press and focus | A pressed block moves 3 px into its shadow (`transform` only). Focus is a 3 px ring, 3 px clear of the outline, and the focused block drops its shadow. |
| Theme | Light only. No dark theme, no toggle. |
| Brand detail | Every trip is a ticket: the trip and its total on top, a perforation with two notches, then a beige bill that ends in "You pay us" with the orange ₹0 tag and "We earn from partners" with the amount. The same tag sits in the headline, tilted 3 degrees: the only tilted thing on the site. The dashed line is the only divider. |
| Layout | No bento grid: no mosaic of unequal tiles. Trips are equal columns of the identical ticket; every other section is one column, or a heading beside one list. |
| Type | Barlow Condensed for headings, numbers and buttons, Barlow for body, loaded with `next/font`. Sentence case everywhere: no capitals with letter-spacing. Prices use tabular figures. |
| Motion | 120 to 300 ms and purposeful. The loader is the only decorative animation. Honour `prefers-reduced-motion`. |
| Avoid | A label above a heading, numbered sections, cards inside cards, a coloured stripe down one side of a box, icons in coloured circles, gradients, more than one tilted element, moving strips, stickers that carry no fact, a hover lift on cards, stock-photo heroes, emoji as icons (use inline SVG). |
| Loader | `site/src/components/loader/` keeps its own dark colours and is not restyled. |

## Conventions

- **TypeScript** everywhere. `@/` is an alias for `site/src/`.
- **Money**: integers in whole rupees. Display only through `formatINR` (Indian grouping, ₹1,00,000). Prices read "per person"; corporate trips read "per head" (`perPerson()` in `site.ts`).
- **Tests**: money logic and anything that builds a link or a lead gets a unit test, in a `*.test.ts` file next to the code.
- **State**: traveller type, city and budget are client state, mirrored to the URL (`?for=solo&from=delhi&budget=25000`) and saved in localStorage. Filtering never reloads the page.
- **Copy**: plain, direct, short. No marketing language.
- **Placeholders**: start the comment with `PLACEHOLDER` and add a row to the table in `MEMORY.md`.
- **Table names** (fixed; `docs/DATABASE_SCHEMA.md` owns the columns, types and SQL, and wins if another document differs): `cities`, `partners`, `trips`, `trip_cost_lines`, `trip_travel_fares`, `leads`, `travellers`, `traveller_verifications`, `meetup_routes`, `meetup_members`, `bookings` (P3, outline only).
- **Supabase access**: the Next.js app talks to Supabase directly. There is no separate API server. Privileged writes (leads, partner rates, verification status) go through server code.
- **Environments**: local (Supabase CLI), trial (the `trial` branch on Vercel, with its own Supabase project), production (`main`, unraveledroad.com). Use these three names; do not write "staging".
- **When you finish a piece of work**: update `MEMORY.md` (status, decision log, placeholders, next up). If you changed a decision, record why in `BRAIN.md`.

## Documents

| Document | Read it for |
|---|---|
| `docs/design.md` | The founder's decisions from the design conversation, the page top to bottom, the design direction, the data contract. Founder decisions there are fixed. |
| `docs/PRD.md` | What the product must do, by phase, and the numbered product questions (OQ-1 onwards, section 10). |
| `docs/APP_FLOW.md` | Every path a person takes through the site, screen by screen. |
| `docs/TRD.md` | How it is built: keys and security, data flows, routes (`/api/...`), environment variable names, performance budget, tests. |
| `docs/DATABASE_SCHEMA.md` | Every table, column, index and access policy, with the full SQL for P1 and the draft for P2. It wins on names and types. |
| `docs/BUILD_PLAN.md` | The order of work from P0 to P3, the trial build and its two rounds, the go/no-go checklist for launch. |
| `docs/DEPLOYMENT.md` | Where it is hosted, the three environments, first-time setup, releases, rollback, backups, who gets access. |
| `BRAIN.md` | Why each major decision was made and what was rejected. Read before reopening a decision. |
| `MEMORY.md` | Dated status, decision log, the single merged list of open questions for the founder, placeholders in the code, gaps between the code and the documents, next up. |
