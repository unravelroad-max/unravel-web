# Unraveled Road: Technical Requirements and Architecture (TRD)

Date: 2026-12-19. Read `docs/design.md` first: it is the founder's brief. On product questions it wins over this file.

One change since that brief: the founder decided the backend is **Supabase with Postgres**. The brief's "no backend, no database" now describes phase 0 only.

**How each statement is marked**

| Mark | Meaning |
|---|---|
| [Founder] | Decided by the founder. Fixed. |
| [Shared] | The assistant's architecture call, common to every project document. Changeable, but then every document changes. |
| [TRD] | The assistant's recommendation, made in this document. |
| [Assumed] | Taken as true without confirmation. Listed again in section 14. |
| [Open] | Not decided. Nothing is built on it. Listed again in section 15. |

## 1. Phases

| Phase | What is live | New technical parts |
|---|---|---|
| P0 (in progress) | One page, dummy trips in `site/src/data/`, WhatsApp link, call-back form that forwards to a webhook. Shown on the trial link only. | None. No database. |
| P1 | Trips, cities, partners and leads in Supabase. The call-back form saves a lead. The team edits trips in the Supabase dashboard. No admin UI. The public launch is recommended at the end of P1 (`docs/BUILD_PLAN.md`; the founder has not confirmed). | Supabase projects, migrations, RLS, `POST /api/callback` writes `leads` through `create_lead()`, `GET /api/health` |
| P2 | Accounts by phone OTP, ID verification through a licensed KYC provider, route meet-ups between verified travellers. Opt-in stay sharing is built here but stays switched off until the founder and a lawyer have agreed the terms. | Supabase Auth, an SMS provider, a KYC provider, tables `travellers`, `traveller_verifications`, `meetup_routes`, `meetup_members` |
| P3 | AI adjustment of base trips, WhatsApp chatbot hand-off, bookings | AI provider, chatbot vendor, payment gateway, table `bookings` |

This document specifies P1 in full, P2 in outline, and P3 as direction only. [Shared]

Names used in every project document: the tables, columns and SQL are owned by `docs/DATABASE_SCHEMA.md`; the three environments are **local**, **trial** and **production**, owned by `docs/DEPLOYMENT.md`.

## 2. System diagram

```
+--------------------------------------------------------------------+
| BROWSER (phone, India)                                             |
| Holds: Supabase URL + anon key (public), WhatsApp number (public). |
| From P2: the traveller's own session cookie.                       |
+--------------------------------------------------------------------+
   | (a) page        | (b) POST /api/*    | (c) P2 only:     | (d) wa.me
   |     HTML/JS     |     JSON           |     OTP, own     |     link
   v                 v                    |     rows         v
+--------------------------------------+  |        +------------------+
| NEXT.JS ON VERCEL                    |  |        | WHATSAPP         |
| Pages: CDN. Functions: Mumbai (bom1) |  |        | P0-P2: our team  |
| Holds: service-role key,             |  |        | P3: chatbot      |
|   lead hash secret,                  |  |        +------------------+
|   P2: KYC key + webhook secret,      |  |
|   P3: AI, chatbot, payment keys      |  |
+--------------------------------------+  |
   | (e) anon key: public reads           |
   | (f) service-role key: private writes |
   v                                      v
+--------------------------------------------------------------------+
| SUPABASE, Mumbai (ap-south-1): Postgres + Row Level Security, Auth |
| Holds: all data. From P2: the SMS provider's credentials.          |
+--------------------------------------------------------------------+

Server to server, from Next.js only:
  P2  Next.js <-> KYC provider    start a check; signed webhook comes back
  P3  Next.js  -> AI provider     adjust a base trip
  P3  Next.js <-> chatbot vendor, payment gateway    signed webhooks
P2  Browser -> the KYC provider's own page. The traveller types the
    Aadhaar number there. It never reaches Next.js or Supabase.
```

**Who holds which key**

| Key | Held by | Reaches the browser? | What it can do |
|---|---|---|---|
| Supabase URL + anon key | Next.js server; the browser from P2 | Yes, by design | Only what RLS allows: read published trips and cities. Cannot read leads, partners or any traveller. |
| Supabase service-role key | Next.js server functions only | Never | Bypasses RLS. Writes leads, reads partner data, writes verification status. |
| Traveller session (P2) | That traveller's browser cookie, issued by Supabase Auth | Their own only | Acts as that traveller under RLS: own profile, own verification status, own meet-ups. |
| Lead hash secret | Next.js server | Never | Turns a caller's IP into a hash for rate limiting. |
| SMS provider credentials (P2) | Supabase Auth settings | Never | Send OTP messages. |
| KYC key + webhook secret (P2) | Next.js server | Never | Start a check; prove a webhook is genuine. |
| AI, chatbot, payment keys (P3) | Next.js server | Never | Call those services. |
| WhatsApp number | Browser | Yes | Public contact number. |

Newer Supabase projects label the anon key "publishable" and the service-role key "secret". The roles are the same.

## 3. Tech stack

| Layer | Choice | Reason | Mark |
|---|---|---|---|
| Framework | Next.js 14 (app router), React 18, TypeScript | Same as the group's Recruitkr-Web, so the team knows it. Static pages and server functions in one project. See risk R1. | [Shared] |
| Styling | Tailwind 3 | Same as above. Small CSS output. | [Shared] |
| Motion | framer-motion | Smooth card re-flow when the filter changes; the loader. | [Shared] |
| Hosting | Vercel. Functions pinned to Mumbai (`bom1`). | The group's other sites deploy there. Pages come from a CDN. Functions sit next to the database. | [Shared] |
| Database | Supabase Postgres, Mumbai (`ap-south-1`) | Founder's choice. Users are in India. A past group project was slow with app and database in different regions. | [Founder] product, [Shared] region |
| Access control | Row Level Security on every table | The database decides what a public key may read, not application code. | [Shared] |
| Accounts (P2) | Supabase Auth, phone OTP | Comes with Supabase. RLS can read the signed-in user directly. | [Shared] |
| Database client | `@supabase/supabase-js` on the server in P1. `@supabase/ssr` added in P2 for cookie sessions. | Talks HTTPS, so serverless functions cannot exhaust database connections. Typed from the schema. | [TRD] |
| Schema changes | SQL files in `supabase/migrations/`, applied with the Supabase CLI | Reviewable and repeatable across local, trial and production. | [Shared] |
| Input validation | One hand-written validator module, shared by the form and the server | Three fields do not justify a library. Revisit in P2. | [TRD] |
| Unit tests | Vitest | Already set up in `site/`. | In place |
| Browser tests | Playwright | Real checks at phone and desktop sizes. | [TRD] |
| ID verification (P2) | A licensed KYC provider (DigiLocker or Aadhaar offline e-KYC) | We never handle the Aadhaar number ourselves. | [Shared]; vendor [Open] |
| WhatsApp | `wa.me` link in P0 to P2. Chatbot in P3. | No vendor needed until P3. | Number and vendor [Open] |
| AI (P3), payments (P3) | Not chosen | | [Open] |

## 4. Data flows

### 4.1 Load and filter trips (P1)

1. A team member edits a trip in the Supabase dashboard and marks it published.
2. Next.js builds the page on the server. It reads published trips, their cost lines, travel fares and cities **with the anon key**, so RLS decides what comes back.
3. One server-only module maps the rows to the `Trip` and `City` shapes in `site/src/lib/types.ts`. Components do not change between P0 and P1.
4. The finished HTML, with every trip inside it, sits on Vercel's CDN. It is rebuilt in the background at most once every 5 minutes.
5. The browser gets one HTML response. In P1 the browser makes no call to Supabase.
6. Pill switch, city or slider changes: `filterTrips()` runs in the browser's memory. No network request. The URL and localStorage are updated.
7. If Supabase is down, visitors keep getting the last good page.

What the browser receives per trip: title, days, blurb, traveller type, each line's price and partner earning in rupees, the travel fare per city. It never receives a partner's name, id, contract rate or contact. See risk R2.

P0 difference: step 2 reads `site/src/data/*.ts` instead of Supabase.

### 4.2 Submit a call-back lead (P1)

1. The visitor enters name, phone and preferred time, sees the consent line, and taps send.
2. The browser validates, then sends `POST /api/callback` with the current traveller type, city, budget and trip as context.
3. The route handler (Mumbai) checks the origin and body size, validates again, and normalises the phone to `+91XXXXXXXXXX`.
4. It hashes the caller's IP with a server secret. It calls one database function, `create_lead()` (`docs/DATABASE_SCHEMA.md` section 7), with the service-role key. That function checks the rate limits and inserts into `leads`.
5. Saved: the handler answers `200` and the form says "We will call you." Then, if a notify target is set, the handler pings it. A failed ping does not fail the request, because the lead is already saved.
6. Not saved: the handler answers `400`, `429`, `502` or `503`. The form says what happened and offers WhatsApp. It never shows success for a lead that was not saved (rule from design.md).

P0 difference, as built in `site/src/app/api/callback/` on 2026-12-19: no database, no consent field, no trap field and no rate limit. The form sends `{ name, phone, time, tripId, context: { travellerType, cityId, budget } }`. The handler validates and forwards to `CALLBACK_WEBHOOK_URL`. It answers `200` only when the webhook accepted the lead, `503` (`not_configured`) when the variable is missing, and `502` (`webhook_failed`) when the webhook refused or timed out. Traveller type, city and budget are sent as `context` since 2026-12-19; the handler drops any value it does not know and forwards the three to the webhook (PRD 5.3).

### 4.3 Verify a traveller and join a route meet-up (P2, outline)

1. The traveller chooses to join a meet-up. Only now is identity asked for. Nobody is asked while browsing. [Founder]
2. Phone OTP: the browser calls Supabase Auth with the anon key. Supabase sends the SMS. On success the browser holds a session cookie and a `travellers` row exists.
3. "Verify ID": the browser calls `POST /api/verification/start`. The server asks the KYC provider for a session with the server-held key and returns the address of the provider's page.
4. The traveller completes the check on the provider's page. The Aadhaar number is typed there.
5. The provider calls `POST /api/webhooks/kyc`. The handler checks the signature and keeps only: result, last 4 digits, provider reference, time. It writes `traveller_verifications` with the service-role key. Every other field in the payload is dropped before any log or storage.
6. Back on the site, the traveller's own status is read under RLS (own row only).
7. Join: `POST /api/meetups/{routeId}/join` with the display name the traveller chose. The server checks the session and the verified status, then inserts into `meetup_members` as that traveller, so the database's own policy also refuses an unverified member, as a second lock.
8. The public page shows only a count of verified travellers per route (`open_meetups()`). Member rows are never readable without a session. Verified members of one route see each other's display name and nothing else. One traveller can never read another's phone number.
9. Opt-in stay sharing: `POST /api/meetups/{routeId}/share-stay` after the traveller has accepted the terms. The server writes the choice and the time of consent with the service-role key; the browser has no right to write those two columns. Off until the terms exist. [Founder: opt-in only]

## 5. Security model

### 5.1 Two keys, one rule

The rule: the browser, and any server code whose output lands in public HTML, uses the anon key. Only route handlers that write or read private data use the service-role key. [Shared]

- RLS is on for every table. The default is deny: a table with RLS on and no policy is readable only by the service-role key. That is how `partners` and `leads` are closed, on purpose.
- The anon key may select: published `trips` with their `trip_cost_lines` and `trip_travel_fares` (named columns only), active `cities`, the view `trip_prices`, and in P2 open `meetup_routes` and the member count from `open_meetups()`. No insert, update or delete anywhere.
- No anon policy at all on `partners`, `leads`, `travellers`, `traveller_verifications`, `meetup_members`, `bookings`.
- The service-role client lives in one file, `site/src/lib/supabase/admin.ts`, which imports `server-only`. A browser component that imports it fails the build. [TRD]
- Public reads use the anon key even on the server. A careless query then cannot publish a private column. [TRD]
- CI fails if any table in the `public` schema has RLS off, or if the built browser files contain the text `SUPABASE_SERVICE_ROLE_KEY`. [TRD]
- The Supabase dashboard is the only admin tool in P1. Anyone with a dashboard login can read every table, leads included. So: named accounts, two-factor sign-in, as few people as possible. See risk R4. [TRD]

### 5.2 Input validation on the lead endpoint

Validated twice with the same module (`site/src/app/api/callback/validate.ts`, already in place): in the browser for speed, on the server for safety. Database constraints are the third line, and are looser on purpose (a name of 1 to 80 characters). [TRD]

| Field | Rule | Stored as |
|---|---|---|
| `name` | Trimmed. 2 to 60 characters. Letters in any script, spaces, dots, apostrophes, hyphens. | Text |
| `phone` | Strip spaces, dashes and a leading `+91`, `91` or `0`. Then exactly 10 digits, the first one 6 to 9. | `+91XXXXXXXXXX` |
| `time` | One of `morning`, `afternoon`, `evening`, `anytime` (the form's values, in `validate.ts`) | `leads.preferred_time` |
| `consent` | Must be `true` | Time of consent and the version of the wording shown |
| `tripId`, `context` (type, city, budget) | Optional. An unknown value is dropped, not rejected, so a stale page never blocks a lead. (The P0 handler still rejects an unknown `tripId`; P1 changes that.) | Ids and an integer |
| `website` | Hidden trap field. Must be empty, else `400`. Not a silent drop: browser autofill can fill it for a real person. | Not stored |

Body over 2 KB: `413`. Anything but `POST` with JSON: `405` or `415`. `Origin` must be our own site.

### 5.3 Rate limiting on the lead endpoint

| Limit | Starting value | Reason |
|---|---|---|
| Per phone number | 3 saved leads in 24 hours | A person may retry. More is a script. |
| Per IP hash | 10 in 1 hour | Indian mobile networks put many users behind one address, so this cannot be tight. |

- Enforced inside `create_lead()`, the database function that also inserts the lead. One round trip, no extra service. [TRD]
- It counts recent rows by `leads.phone` and by `leads.ip_hash`, using `leads.created_at`.
- Only a keyed hash of the IP is stored (HMAC-SHA256 with `LEAD_HASH_SECRET`, as 64 hex characters), never the IP itself. The hash is emptied after a day.
- Over a limit: `429`. Values are starting points, to be tuned from the logs.
- No CAPTCHA in P1: it costs real users time on slow phones. Add one if spam appears. [TRD]

### 5.4 Secrets and environment variables

| Variable | Secret? | Read by | Lives in | From |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | No | Server; browser from P2 | Vercel env (one value per environment), `site/.env.local` | P1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No, public by design | Same | Same | P1 |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Route handlers only | Vercel env marked Sensitive, different value for Preview and Production; `site/.env.local` | P1 |
| `LEAD_HASH_SECRET` | Yes | `/api/callback` | Vercel env, `site/.env.local` | P1 |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | No | Browser | Vercel env, `site/.env.local` | P0 (already in code) |
| `CALLBACK_WEBHOOK_URL` | Yes, the address works like a password | `/api/callback` | Vercel env | P0. In P1 it becomes the optional notify target. |
| `KYC_BASE_URL`, `KYC_API_KEY`, `KYC_WEBHOOK_SECRET` | Yes | Verification handlers | Vercel env | P2. Names provisional until a vendor is chosen. |
| SMS provider credentials | Yes | Supabase Auth | Supabase dashboard (Auth settings). Not in Vercel. | P2 |
| `AI_API_KEY`, `WHATSAPP_BOT_TOKEN`, `WHATSAPP_WEBHOOK_SECRET`, payment keys | Yes | P3 handlers | Vercel env | P3. Provisional. |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID` | Yes | The migration job only | CI secret store, one set per environment (see `docs/DEPLOYMENT.md`) | P1 |

Rules: anything named `NEXT_PUBLIC_` ships to the browser, so never put a secret there. `.env.local` is git-ignored (already so). No secret in the repository, in these documents or in chat. The trial and production never share a key. If the service-role key is ever pasted somewhere it should not be, rotate it the same day.

### 5.5 Personal data

| Data | Rule | Mark |
|---|---|---|
| Aadhaar number, card image, e-KYC file | Never collected, logged or stored by us. The check happens on the provider's page. | [Shared] |
| Verification record | Only: verified status, last 4 digits, provider reference, time. | [Shared] |
| Phone, name (leads and travellers) | Collected with consent. Readable only through the service-role key or by the traveller themselves. Never in a URL, a log or a browser-readable table. | [Shared] |
| Caller IP | Stored only as a keyed hash (`leads.ip_hash`), for rate limiting. Emptied after a day. | [TRD] |

**Confirm with a lawyer** before P1 goes live (leads) and again before P2 (identity). This document gives no legal conclusion on any of them.
- The consent wording on the call-back form, and what we must record to prove consent (DPDP Act 2023).
- How long leads and traveller records may be kept, and how a person asks for deletion.
- Whether a keyed hash of the caller's IP address may be kept for a day for rate limiting.
- Whether storing the last 4 digits and the provider reference is acceptable, and what the KYC provider's contract must say (Aadhaar Act).
- Whether data may leave India at any step (a CRM, an AI provider, a chatbot vendor hosted abroad).

### 5.6 Other controls [TRD]

- HTTPS only. Security headers set in `next.config.mjs`: HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`, and a Content Security Policy.
- The URL carries only traveller type, city and budget. Never a name or phone.
- Webhooks (P2, P3): verify the signature, refuse old timestamps, and treat a repeated provider reference as already done.
- Cookie-authenticated handlers (P2) check `Origin`, and cookies are `SameSite=Lax`, `Secure`, `HttpOnly`.
- OTP requests (P2) get Supabase Auth's own rate limits plus a CAPTCHA, because each fake request costs an SMS.

## 6. Rendering and performance

Target: the site "feels alive and responds fast" [Founder] on a budget Android phone on mobile data.

### 6.1 What renders where

| Part | Produced by | From |
|---|---|---|
| Whole page: top bar, hero, how we earn, every trip card, meet-ups, trust, footer | Static HTML built on the server. Rebuilt in the background every 5 minutes (`revalidate = 300`). In P0, built once per deploy. | P0 / P1 |
| Filtering by type, city and budget; the trip count; the empty state | The browser, in memory | P0 |
| URL (`?for=&from=&budget=`) and localStorage | The browser, after load | P0 |
| Loader and onboarding pop-up | The browser only | P0 |
| `POST /api/*` | A function in Mumbai. Never cached. | P0 / P1 |
| Signed-in views | Rendered per request. Never stored on the CDN. | P2 |

### 6.2 Rules [TRD]

- The page component must not read `searchParams` on the server. Doing so turns off static generation and puts a server round trip behind every visit. The browser reads the URL after load; `useSearchParams` sits inside a `Suspense` boundary.
- URL updates use `history.replaceState`, not `router.push`. Moving the slider must never cause a server request.
- First paint shows the default view (All, default city, top budget). Saved choices apply right after load. Accepted cost: a returning visitor may see the list re-flow once.
- The slider filters on every movement. URL and localStorage writes wait until 250 ms after the last change (as built in `site/src/lib/prefs.tsx`).
- Animate only `transform` and `opacity`. Card re-flow takes 150 to 300 ms (design.md). `prefers-reduced-motion` is respected.
- Only interactive parts are client components. Static sections stay server components and ship no JavaScript.
- supabase-js is not in the browser bundle in P1. In P2 it loads only when a traveller starts to sign in.
- The loader never waits for data. The page is already rendered beneath it, so skipping it shows a ready page.
- When to change approach: if trip data passes about 60 KB compressed, or about 300 trips, move filtering to the server with paging. Not before.

### 6.3 Caching

| What | Cache |
|---|---|
| Page HTML | CDN. Refreshed every 5 minutes. If a rebuild fails, the previous page keeps being served. |
| JS, CSS, fonts | Hashed file names, cached for a year (Next.js default) |
| `/api/*` | `Cache-Control: no-store` |
| Anything with personal data | Never cached outside that person's own browser |

A trip edit therefore shows on the site within about 5 minutes. That is acceptable while the site only collects leads, because the team confirms the price on the call. Instant publishing can be added later with one webhook.

### 6.4 Images and fonts

- Fonts load through `next/font`: self-hosted, no request to a font service at run time, `display: swap`. Two families at most, only the weights used.
- Check that the rupee sign (U+20B9) is in the loaded subset of the display face. It usually sits in `latin-ext`, not `latin`. If it is missing, every price falls back to a system font.
- Prices use tabular figures (design.md).
- The loader and all icons are drawn (SVG or canvas). No photo above the fold.
- Any later photo: `next/image`, explicit width and height, AVIF or WebP, lazy below the fold, at most 100 KB at phone size.

### 6.5 Performance budget [TRD]

Measured with Lighthouse mobile settings on the trial build, with the loader skipped. These are targets to measure against, not results.

| Measure | Budget |
|---|---|
| Largest Contentful Paint | 2.5 s or less |
| Interaction to Next Paint | 200 ms or less |
| Cumulative Layout Shift | 0.1 or less |
| Filter change to updated cards | 100 ms or less, with zero network requests |
| JavaScript on first load of `/` | 180 KB compressed or less |
| HTML including trip data | 60 KB compressed or less |
| Fonts | 3 files, 100 KB in total, or less |
| `POST /api/callback`, server time, warm | 800 ms or less for 95 of 100 requests |
| Lighthouse mobile performance score | 90 or more |

## 7. How the price maths stays honest

The promise on every card is "You pay us ₹0" and "We earn ₹X from partners". [Founder] The system must make a wrong X hard to produce.

1. **Stored:** for each cost line and each travel fare, the traveller's price and the partner earning, as whole-rupee integers. [Shared]
2. **Never stored:** a trip total, a total earning, a percentage. They are always computed. [Shared]
3. **One module:** `site/src/lib/pricing.ts` (`tripTotal`, `tripEarning`, `filterTrips`, `formatINR`). The page, the filter and the WhatsApp message all call it. No component adds rupees itself.
4. **One mapper** from database rows to `Trip`. It refuses a value that is not a whole number, a negative price, or an earning below zero or above its price. It fails the build rather than publish a wrong number. [TRD]
5. **A missing travel fare** hides the trip for that city. It is never priced as free travel. `tripTotal` already throws in that case.
6. **Database constraints** repeat rule 4 (`0 <= partner_earning <= amount <= 10,00,000`), so a typing mistake in the dashboard is refused when saved. [TRD]
7. **When SQL needs a total** (a lead notification, bookings in P3), it reads the view `trip_prices`, never a typed column. One test checks that the view equals `tripTotal` and `tripEarning` for every seeded trip. [TRD]
8. **Display** goes through `formatINR` only: whole rupees, Indian grouping (₹1,00,000).
9. **The "5 to 10%" claim** is tested: a test fails if any line's earning falls outside 5 to 10% of its price. It runs on the dummy data today and on the seed data in P1. Whether the database should also refuse such a line is [Open].
10. **Bookings (P3):** the amount is recomputed on the server from the database at booking time. An amount sent by the browser is ignored.

Tests that exist now in `site/src/lib/pricing.test.ts`: totals per city, earnings per city, the budget boundary (equal passes, one rupee over fails), a missing city throws, Indian number format, and the 5 to 10% band on all data.

What code cannot guarantee: that a stored price still equals the partner's direct price today. That needs a "price checked on" date per line and a routine for re-checking. The schema has no such column yet; it is added by migration once the founder says who re-checks and how often. See risk R6.

## 8. API surface

Route handlers are used throughout P1. [TRD] All answer JSON. None echoes personal data back.

### 8.1 P1

**`POST /api/callback`** (public, rate limited)

Request:
```json
{
  "name": "Asha",
  "phone": "98765 43210",
  "time": "evening",
  "tripId": "solo-rishikesh",
  "consent": true,
  "context": { "travellerType": "solo", "cityId": "delhi", "budget": 25000 },
  "website": ""
}
```

| Status | Body | Meaning |
|---|---|---|
| `200` | `{ "ok": true }` | Lead saved. |
| `400` | `{ "ok": false, "error": "invalid", "fields": ["phone"] }` | Fix and resend. `fields` names the wrong fields; the form holds the messages. |
| `429` | `{ "ok": false, "error": "rate_limited" }` with a `Retry-After` header | Too many requests for this phone or address. |
| `502` | `{ "ok": false, "error": "save_failed" }` | The database refused or did not answer. Not saved. The form offers WhatsApp. |
| `503` | `{ "ok": false, "error": "not_configured" }` | The server has no database settings. Not saved. Should only happen on a wrongly set up environment. |

The request and response keep the shape the P0 form already uses (`name`, `phone`, `time`, `tripId`; `fields` as a list), so P1 adds fields and changes none.

**`GET /api/health`** (public, not cached). Reads one row of `cities` with the anon key. `200 { "ok": true }` when the database answered, `503` when it did not. No personal data. The uptime check calls it (`docs/DEPLOYMENT.md` section 11).

The page itself (`GET /`) is static and takes no parameters on the server.

### 8.2 P2 (outline; shapes are provisional)

| Call | Who may call | Request | Response |
|---|---|---|---|
| Phone OTP: Supabase Auth from the browser (`signInWithOtp`, `verifyOtp`) | Anyone | Phone, then the code | Session cookie |
| `POST /api/verification/start` | Signed-in traveller | None | `200 { "redirectUrl": "..." }`, `401` |
| `POST /api/webhooks/kyc` | The KYC provider, signed | Provider's payload | `200`; `401` on a bad signature |
| Own verification status | Signed-in traveller, own row under RLS | | `{ "status": "verified", "verifiedAt": "..." }` |
| `POST /api/meetups/{routeId}/join` | Signed-in, verified traveller | `{ "displayName": "..." }` | `200 { "ok": true }`, `401`, `403 { "error": "not_verified" }`, `409` |
| `DELETE /api/meetups/{routeId}/join` | A member | None | `200 { "ok": true }` |
| `POST` and `DELETE /api/meetups/{routeId}/share-stay` | A member, after accepting the terms | `{ "acceptedTerms": true }` | `200 { "ok": true }`, `401`, `403`. Switched off until the terms exist. |
| My account page (`/account`, path provisional) | Signed-in traveller | | Rendered per request from the traveller's own rows under RLS. The first page beyond `/`. |
| `POST /api/account/delete` | Signed-in traveller | None | `202`. The rules behind it need the lawyer's answer. |

### 8.3 P3 (direction only)

- AI adjustment: the AI may re-arrange and choose among cost lines that exist in the database. It never writes a price. The server recomputes totals with the pricing module. No phone or ID data goes into a prompt.
- Chatbot hand-off and payments: signed webhooks into route handlers. Shapes depend on vendors not yet chosen.

## 9. Error handling and logging

### 9.1 What the visitor sees

| Situation | Visitor sees | Logged as |
|---|---|---|
| Invalid input | A message under the field. Typed values are kept. | `lead_invalid`, field names only |
| Over a rate limit | "Too many requests. Nothing new was saved. Try again later, or message us on WhatsApp." The same text for both limits, because under the address limit nothing of this person's was saved. | `lead_rate_limited`, which limit |
| Database or network failure | "We could not save your request. Message us on WhatsApp." with the link | `lead_save_failed`, error code |
| Notify failed after a save | Success, because the lead is saved | `lead_notify_failed`, lead id |
| Supabase down during a rebuild | Nothing: the last good page keeps being served | Build error |
| Unexpected error in the browser | A plain message and the WhatsApp link | Nothing personal |

### 9.2 Logging rules [TRD]

1. Never log a request body, a name, a phone, an IP address or any Aadhaar digit.
2. One helper, `logEvent(name, fields)`. `fields` is a fixed type: request id, lead id, status, error code, duration. No free-form objects.
3. Log database error **codes**, never error messages. A Postgres message can quote the row, for example `Key (phone)=(+91...)`.
4. Never put a phone in a query string. Supabase's API logs record request paths and query strings. Any lookup by phone goes in a POST body, through a database function.
5. If support needs to recognise a number, show the last 2 digits only.
6. No error-tracking service in P1; Vercel and Supabase logs are enough. If one is added later, turn off body capture and default personal-data capture first.
7. No analytics or session-replay script that records what is typed into a form.
8. A unit test asserts that the logged output of a lead submission contains no run of 10 or more digits.

## 10. Testing strategy

| Level | Tool | What it proves | Runs |
|---|---|---|---|
| Unit | Vitest (in place) | Pricing maths, WhatsApp message, lead validator, phone normaliser, row-to-`Trip` mapper, log redaction | Every change |
| Integration | Vitest against local Supabase (`supabase start`, `supabase db reset` applies all migrations and seed data) | With the anon key: published trips are readable; `leads`, `partners`, `travellers`, `traveller_verifications`, `meetup_members` are not; no write succeeds. `POST /api/callback` inserts exactly one row. The rate limits trip. Bad values are refused by the database. | Changes under `supabase/` or `site/src/app/api/` |
| Browser | Playwright at 390x844 and 1440x900 | First visit (loader, skip, pop-up, choice, filtered trips). Pill switch and slider update cards with no network request. The URL mirrors the state and a reload restores it. Lead form: success, validation error, and an honest failure on `503`. Reduced motion skips the loader. Keyboard focus is visible. Automated accessibility scan. | Against the trial build before each release |
| Performance | Lighthouse on the trial build | The budget in 6.5 | Before each release |

Rules: test data uses obviously fake names and numbers. Production data is never copied to the trial or to a laptop. A migration reaches production only after it has run on the trial project.

## 11. Non-functional requirements

| Area | Requirement | Mark |
|---|---|---|
| Speed | The budget in 6.5 | [TRD] |
| Availability | The page keeps being served from the CDN if Supabase or the functions are down. The lead form then fails honestly and points to WhatsApp. No uptime figure is promised in P1. | [TRD] |
| Devices | 390 px to 1440 px wide (design.md). Android Chrome and Samsung Internet from the last 3 years, iOS Safari 15 and later. | [Assumed] for browser versions |
| Accessibility | WCAG AA contrast, 44 px touch targets, visible focus (design.md). Form errors are announced to screen readers. | [TRD] for the last item |
| Privacy | Personal data sits in Supabase Mumbai, plus wherever leads are worked [Open]. Collected with consent. Retention period [Open]. | [Shared] |
| Data safety | Daily database backups (needs a paid Supabase plan). Point-in-time recovery from P2, before identity records exist. Details in `docs/DEPLOYMENT.md` section 10. | [TRD] |
| Scale | P1 load is small. The static page scales on the CDN; leads are a few writes a minute at most. No scaling work until measurements ask for it. | [Assumed] |
| Monitoring | Vercel and Supabase logs, an uptime check on `/api/health`, an alert when `lead_save_failed` appears | [TRD] |
| Maintainability | Types generated from the schema (`supabase gen types`). One pricing module, one data-access module. Lint, type check and tests on every change. | [TRD] |
| Cost | No paid service in P1 beyond Vercel and Supabase | [TRD] |
| Region | Functions and database both in Mumbai | [Shared] |

## 12. Architecture decisions

| # | Decision | Rejected alternative | Why rejected | Mark |
|---|---|---|---|---|
| 1 | Next.js talks to Supabase. No separate API server. | An Express or NestJS API on its own host | A second thing to host, secure and keep in the same region. At this size it does nothing route handlers cannot. | [Shared] |
| 2 | Functions and database both in Mumbai | Platform default regions | Every database call would cross an ocean. A past group project was slow for exactly this reason. | [Shared] |
| 3 | Static page, filtered in the browser | Filtering on the server for each request | Every slider movement would wait on the network. That fails "feels alive" on slow mobile data. | [TRD] |
| 4 | Public trip data is read with the anon key, on the server | Reading with the service-role key and choosing columns by hand | One careless query would publish private columns. With the anon key the database is the gate. | [TRD] |
| 5 | Leads are written only by a route handler using the service-role key | Letting the browser insert under an insert-only RLS policy | No reliable validation or rate limiting. An open door for spam. | [Shared] |
| 6 | Rate limiting inside Postgres | A Redis rate-limit service; an in-memory counter | Redis is a second vendor and bill for a few requests a minute. In-memory counters do not work on serverless: each instance has its own memory. | [TRD] |
| 7 | supabase-js over HTTPS, no ORM | Prisma or Drizzle on direct connections | Needs connection pooling on serverless, keeps a second copy of the schema beside the SQL migrations, and bypasses RLS. | [TRD] |
| 8 | Whole-rupee integers; totals derived by one module | A stored total per trip; decimal amounts | A stored total can drift from its lines. Prices are whole rupees, so decimals add only rounding risk. | [Shared] |
| 9 | ID check on the provider's page; we keep status, last 4, reference, time | Collecting the Aadhaar number or a card photo ourselves | We would hold data we must never hold. Breach and legal exposure (lawyer to confirm). | [Shared] |
| 10 | Supabase Auth for phone OTP | Our own OTP code and session system | Security-sensitive code to write and maintain. RLS depends on Supabase's user identity anyway. | [Shared] |
| 11 | Page refresh on a 5-minute timer | Instant refresh from a database webhook | One more endpoint and secret, for a speed nobody has asked for yet. Easy to add later. | [TRD] |
| 12 | A separate Supabase project for the trial environment | One project with test and real rows side by side | Test data mixed with real leads; a bad migration hits real data first. | [Shared] |
| 13 | Route handlers for P1 writes | Server actions | The lead endpoint already exists in the brief as `/api/callback`, is easy to test with a plain request, and webhooks need route handlers anyway. One mechanism is enough for P1. | [TRD] |

## 13. Technical risks

| # | Risk | Effect | Response |
|---|---|---|---|
| R1 | Next.js 14 is, as far as the assistant knows, past its security-support window (two newer major versions exist). Verify on the Next.js support policy page. | A public site that stores phone numbers would run on a framework that no longer gets security fixes. | Kept, as it is a shared decision. Recommendation: move to a supported version before P1 goes live. |
| R2 | Each line's partner earning is in the page data. Anyone can work out the percentage per line. | A partner's rate could be guessed from a trip. | The page never carries partner names or ids. If the founder wants only the total shown, the server sums before sending. [Open] |
| R3 | An RLS mistake exposes `leads` | Phone numbers readable with the public key | Default deny, no anon policy on private tables, integration tests that try to read them, the CI check in 5.1 |
| R4 | The Supabase dashboard is the admin tool in P1 | Anyone with a login reads all leads and can mistype a price | Few named accounts, two-factor sign-in, database constraints, a draft/published flag on trips. An admin UI with roles comes later. |
| R5 | Spam on the lead form | The team wastes calls | Limits in 5.3, origin check, trap field. CAPTCHA if needed. |
| R6 | Stored partner prices go stale | "Same price as booking direct" becomes untrue | A "price checked on" date per line (not in the schema yet) and a re-check routine. Owner [Open]. |
| R7 | The loader holds the first screen for up to 5.5 s, and may stutter on a weak phone | A slow first impression for exactly the budget audience | Founder's decision, kept. It is skippable, runs once per session, and the page is ready beneath it. Test on a real low-end phone. |
| R8 | OTP by SMS in India (P2) | As far as the assistant knows, business SMS needs a registered sender and message template, which takes time; this was not verified, so ask the SMS provider. Fake requests cost money | Start vendor and registration early. CAPTCHA and rate limits on OTP. Vendor [Open]. |
| R9 | The KYC webhook may carry more than we may keep | Aadhaar data in our logs or database by accident | The handler copies named fields only. The body is never logged. Tested with a full sample payload. |
| R10 | As far as the assistant knows, a free Supabase project pauses when idle and Vercel's free plan does not allow commercial use. Neither was checked against current terms. | Production goes dark, or breaks the terms | Check both vendors' current terms. Paid plans for production from P1 are recommended. Plans [Open]. |
| R11 | Once leads are worked elsewhere, they live in two places | Two copies of personal data to protect and delete | `leads` in Supabase stays the record. Send the other system only what it needs. Destination [Open]. |
| R12 | The lead function starts cold after idle time | The first submission of the hour is slow | Measure on the trial build. The form shows progress and never double-submits. |

## 14. Assumptions

- The `supabase/` folder sits at the project root, next to `site/`. Vercel's root directory is `site/`.
- Indian mobile numbers only in P1.
- The number of trips stays in the low hundreds, so filtering in the browser holds.
- The data shapes in `site/src/lib/types.ts` stay as the seam between data and components. Swapping dummy files for Supabase changes one module.
- The four `time` values in 5.2 are the ones the P0 form ships with. The founder has not confirmed the choices.
- The site is in English only.
- A trip edit showing on the site within 5 minutes is fast enough for P1.
- Checks run in CI as set out in `docs/DEPLOYMENT.md`, which owns the environments and the release steps.

## 15. Open questions for the founder

These are the technical ones. The single merged list for the whole project is in `MEMORY.md`.

| # | Question | Blocks | Same as PRD |
|---|---|---|---|
| 1 | Where are leads worked: a CRM or the group's own OS? Who is told when a lead arrives, and how? | The notify step in P1 | OQ-3 |
| 2 | The WhatsApp number. Later, the chatbot vendor. | Going live (P0); P3 | OQ-2 |
| 3 | Should the site show each line's partner earning, or only the total per trip? (R2) | The P1 data shape |  |
| 4 | Is 5 to 10% a hard limit that the database should enforce, or a usual range? | A constraint in P1; the wording on the site | OQ-18 |
| 5 | Who on the team may read leads? How long are they kept? | Dashboard accounts in P1; lawyer |  |
| 6 | The consent wording on the call-back form | P1 go-live; lawyer |  |
| 7 | Paid Vercel and Supabase plans for production from P1? (R10) | P1 go-live |  |
| 8 | Who keeps partner prices current, and how often? (R6) | The honesty of the price promise | OQ-7 |
| 9 | The cab company's name; the real cities, trips and partner rates | Real content in P1 | OQ-1, OQ-5 |
| 10 | The KYC provider, and the SMS provider for OTP | P2 | OQ-6 |
| 11 | How do verified travellers on one route contact each other: a WhatsApp group made by the team, or something on the site? | P2 design | OQ-11 |
| 12 | Do we want visit analytics, and which tool? | Nothing yet | OQ-9 |
| 13 | The payment gateway and the AI provider | P3 | OQ-8 |
| 14 | Approve moving off Next.js 14 before P1? (R1) | P1 go-live |  |
