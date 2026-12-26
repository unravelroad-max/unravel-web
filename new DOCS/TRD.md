# TRD — Technical requirements, Unraveled Road

> **Version:** 1.0 · 23 Dec 2026 · Pairs with `PRD.md`. Read `CLAUDE.md` first.

---

## 1. Constraints that decide the stack

| Constraint | Consequence |
|---|---|
| Solo, non-technical founder; no developer hired | Nothing that needs a build server, CI, or a specialist to maintain |
| Hostinger **Premium Web Hosting** already paid to 25 Nov 2027 | Shared hosting: PHP + MySQL/MariaDB + cron + SSL. Treat as **PHP-only**; do not depend on Node on the server |
| Existing `lead.php` + `private_leads/` pattern works | Extend it; don't replace it |
| Deploy is hPanel File Manager upload | Plain files, no build step required to run |
| ≈ 9 days to launch | Fewest moving parts that can ship |
| Bunny prototype is PHP (`chat.php`) | Same runtime, same host |

**Decision:** Gates A and B run on **static-first PHP 8 + MySQL/MariaDB + vanilla JS + one CSS
file** on Hostinger. Re-evaluate the stack only at Gate C (30–50 bookings/month), when a
Next.js/Postgres or Laravel rebuild might be justified and funded.

Rejected for now: Next.js/Vercel/Supabase (new accounts, new deploy model, nobody to
maintain it), WordPress (plugin sprawl, slow, security upkeep), no-code builders (lead data
locked in, hard to add Bunny/quote logic).

## 2. Architecture

```
 Instagram / WhatsApp / Google / referrals
                 │
                 ▼
  ┌────────────────────────────── Hostinger (unraveledroad.com, HTTPS) ──┐
  │ public_html/                                                          │
  │   *.php pages ── include ──► private_lib/ (layout, helpers)           │
  │      │  read                                                          │
  │      ▼                                                                │
  │   private_data/packages.json  (Gate A content source)                 │
  │                                                                       │
  │   assets/js/site.js ── POST ──► api/lead.php                          │
  │                                   │ validate, honeypot, rate limit    │
  │                                   ├──► MySQL: leads, lead_events      │
  │                                   ├──► private_leads/leads.csv (fallback) │
  │                                   └──► SMTP email → adi@unraveledroad.com │
  │                                                                       │
  │   plan-my-trip/chat.php (Bunny, post-launch) ──► Claude API (Haiku)   │
  │   ops/ (Gate B, basic-auth) ──► quotes, bookings, vendors             │
  │   api/razorpay-webhook.php (Gate B) ◄── Razorpay                      │
  └───────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
  Browser opens wa.me/919509155179?text=…  → adi replies from phone
```

No WhatsApp API, no automation on WhatsApp — the 14 Dec logout rule stands. WhatsApp is
reached only by a user-clicked `wa.me` link with prefilled text.

## 3. Directory layout (server)

```
<site root>/                      # hPanel → File Manager; one level above public_html
├── public_html/
│   ├── .htaccess                 # https, clean URLs, security headers, caching
│   ├── index.php                 # home
│   ├── trip.php                  # package page, ?slug= (rewritten from /trips/{slug}/)
│   ├── custom-trip.php
│   ├── how-it-works.php  cancellation-policy.php  payment-terms.php
│   ├── privacy.php  about.php  thank-you.php  404.php
│   ├── api/lead.php              # the only Gate A endpoint
│   ├── plan-my-trip/             # Bunny (index.html + chat.php), gated by access code
│   ├── assets/css/site.css       # ≤ 40 KB
│   ├── assets/js/site.js         # ≤ 20 KB, no framework
│   ├── assets/fonts/*.woff2      # self-hosted, subset Latin
│   ├── assets/img/{slug}/*.webp
│   ├── assets/brand/             # submark.svg, wordmark.svg, og-default.jpg
│   ├── favicon.ico  favicon.svg  apple-touch-icon.png  site.webmanifest
│   ├── sitemap.xml  robots.txt
├── private_config/config.php     # DB creds, SMTP creds, HMAC secret, flags — never public
├── private_lib/                  # db.php, validate.php, mail.php, render.php, partials/
├── private_data/packages.json    # Gate A catalog (also read by Bunny)
├── private_leads/leads.csv       # existing Coming Soon leads + DB-down fallback
└── private_ai/                   # Bunny config, prompt.txt, logs (no phone numbers)
```

Rule: every file containing secrets or personal data lives **outside** `public_html`.
Verify with a browser after deploy: `/private_config/config.php` must 404.

## 4. Runtime and libraries

- PHP **8.1+** (set in hPanel → Advanced → PHP configuration). Extensions: pdo_mysql,
  mbstring, curl, json, openssl.
- MySQL 8 / MariaDB 10.6+ (whichever hPanel provides). `utf8mb4`, `utf8mb4_unicode_ci`.
- Vendored (no Composer on server; commit the `vendor/` folder): **PHPMailer** (SMTP).
  Gate B adds **Dompdf** for quote PDFs and **razorpay/razorpay** PHP SDK (or plain cURL).
- Front-end: vanilla JS (ES2018), no jQuery, no React. CSS custom properties from `DESIGN.md`.
- Fonts: self-hosted woff2 (see `DESIGN.md`), `font-display: swap`.

## 5. Content source

- **Gate A:** `private_data/packages.json` is the single source for package pages, homepage
  cards, sitemap and Bunny. adi edits it in File Manager; Claude Code validates it.
- JSON shape = PRD §6.3. Validate on load; a malformed file must show the last good cached
  copy (`private_data/packages.cache.json`), not a blank site.
- **Gate B:** move to the `packages` table (see `DATABASE_SCHEMA.md`) with an `ops/` editor;
  keep a nightly JSON export for Bunny.

## 6. API — Gate A

### `POST /api/lead.php`
Content-Type `application/x-www-form-urlencoded` or `application/json`.

| Field | Rule |
|---|---|
| `type` | `quote` \| `custom` \| `waitlist` |
| `package_slug` | must exist in catalog (or empty for `custom`) |
| `name` | 2–60 chars, letters/spaces/.-' |
| `whatsapp` | normalise to `+91XXXXXXXXXX`; reject if not 10 digits starting 6–9 |
| `travel_month` | `YYYY-MM`, ≥ current month, ≤ +12 months; or `date_from`/`date_to` |
| `pax` | int 1–20 |
| `hub` | `jaipur` \| `delhi` \| `self` |
| `budget_band` | `lt15` \| `15_25` \| `25_40` \| `40_60` \| `60p` |
| `stay_category` | `homestay` \| `3star` \| `4star` \| `boutique` \| `unsure` |
| `note` | ≤ 500 chars, stripped of tags |
| `consent` | must be `1` |
| `utm_source/medium/campaign`, `referrer`, `landing_path` | optional, ≤ 120 chars each |
| `hp_website` | honeypot — must be empty |
| `form_ts` + `form_sig` | HMAC-signed render timestamp; reject if < 3 s or > 2 h old |

Responses:
- `200 {"ok":true,"lead_ref":"UR-2701-0042","wa_url":"https://wa.me/919509155179?text=..."}`
- `422 {"ok":false,"errors":{"whatsapp":"Enter a 10-digit Indian mobile number"}}`
- `429 {"ok":false,"error":"Too many attempts. Message us on WhatsApp instead."}` + `wa_url`
- `500` never shown raw — fall back to CSV + email and still return `200` with `lead_ref`.

Processing order: honeypot → signature/time → rate limit (5 per IP per 10 min, plus the
existing 10 s flood guard) → validate → dedupe (same WhatsApp + package in 24 h → update) →
insert `leads` + `lead_events('created')` → email adi → respond.

Lead ref: `UR-{YYMM}-{id zero-padded to 4}`.

Email to adi: subject `New lead UR-2701-0042 · Goa Couple · 2 pax · Feb · Delhi`, body =
all fields + one-tap `wa.me/{customer}` link to reply.

CSV writing: prefix any cell starting with `= + - @` with `'` (formula-injection guard,
already used in Bunny).

## 7. API — Gate B (do not build before 5 paid bookings)

| Endpoint | Purpose |
|---|---|
| `ops/*` | Internal panel behind HTTP basic auth (`.htpasswd` above public_html) + login rate limit. CRUD for leads, quotes, bookings, vendors, rate sheets, departures |
| `ops/quote-pdf.php?id=` | Dompdf render of a quote (good/better/best, inclusions, exclusions + likely extras, cancellation %, 48-hr validity) |
| `POST api/razorpay-webhook.php` | Verify `X-Razorpay-Signature` (HMAC-SHA256 with webhook secret) → on `payment_link.paid` insert `payments`, move booking to `advance_paid`. Idempotent on `razorpay_payment_id` |
| Payment links | Created from `ops/` via Razorpay Payment Links API **only after** the quote is `accepted`. Amount = advance (30–50%). Never a public checkout |

Razorpay KYC needs the business current account — confirm the account exists first.

## 8. Bunny (post-launch track)

- Files from `roadie-ai-trip-finder.zip`: `public_html/plan-my-trip/{index.html,chat.php}`,
  `private_ai/{config.php,packages.json,prompt.txt,data/trip_requests.csv}`.
- Change before go-live: model `claude-haiku-4-5` → **`claude-haiku-5-5`**; Roadie → Bunny;
  point to `private_data/packages.json` instead of its own copy (one catalog).
- Use prompt caching on the system prompt + catalog (≈ ₹0.3/chat vs ≈ ₹1 uncached, ESTIMATE).
- Limits (keep): 40 msgs/visitor/hour, 400/day site-wide, 30/chat, 600 chars/message.
  Anthropic console monthly spend cap: ₹1,500 to start.
- Access code `roadtest2027` until adi sets `access_code = ''`.
- Log `bunny_sessions` (Gate B table) without phone numbers; WhatsApp handoff carries the
  summary.

## 9. Security

- HTTPS forced; HSTS (`max-age=31536000`) after confirming SSL on both domains.
- Headers in `.htaccess`: `Content-Security-Policy` (self + analytics domain + wa.me links),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: DENY`.
- PDO prepared statements only. Escape all output with `htmlspecialchars`.
- Secrets only in `private_config/config.php`; never in JS, Git or chat logs.
- Same-origin check on `api/lead.php` (Origin/Referer must be unraveledroad.com).
- Disable directory listing (`Options -Indexes`).
- Personal data minimum: no Aadhaar, passport or ID numbers on the website, ever.
  Gate B traveller IDs, if a supplier needs them, are collected on WhatsApp and stored
  only as "verified: yes/no".
- DPDP: consent stored with timestamp and policy version; delete-on-request procedure in
  `privacy.php`; leads older than 24 months with no booking are purged by cron.

## 10. Performance budget

| Item | Budget |
|---|---|
| LCP (4G, mid Android) | < 2.5 s |
| Total transfer, homepage | < 1 MB |
| Hero image | ≤ 200 KB WebP, `fetchpriority="high"`, explicit width/height |
| JS | ≤ 20 KB, `defer` |
| CSS | ≤ 40 KB, one file |
| Fonts | ≤ 2 families, ≤ 4 woff2 files, preload the display font |
| Cache | `assets/` 30 days with versioned filenames (`site.v3.css`) |

## 11. SEO

- Canonical host `https://unraveledroad.com`; `.in` 301 → `.com` (verify with `curl -I`).
- One `<h1>` per page; `<title>` ≤ 60 chars; meta description ≤ 155 chars.
- JSON-LD: `TravelAgency` on home (name, url, telephone, email, address Jaipur, sameAs IG);
  `TouristTrip` on each package (no `offers`/price at Gate A); `FAQPage` where FAQs exist.
- `sitemap.xml` generated from `packages.json`; `robots.txt` blocks `/ops/`, `/api/`,
  `/plan-my-trip/` (until public).
- OG image per package (1200×630, own photo + wordmark).

## 12. Analytics

- GA4 (or Umami if adi prefers no Google): page views + events `lead_submitted`,
  `whatsapp_click` (with `location`: sticky/thank-you/package), `waitlist_joined`,
  `hub_selected`, `form_error`.
- Source of truth for the funnel is the **database**, not GA4: each lead stores UTM,
  referrer and landing path. Status changes (`contacted`, `quoted`, `won`, `lost`) are
  logged in `lead_events` by adi (Gate A: via a protected one-page status updater or a
  weekly CSV import; Gate B: `ops/`).
- Weekly funnel query in `DATABASE_SCHEMA.md` §6.

## 13. Environments, versioning, deploy

| Env | Where | Notes |
|---|---|---|
| Local | adi's Mac, `php -S localhost:8000 -t public_html` | **Free disk space first** — the workspace failed to start |
| Staging (optional) | `staging.unraveledroad.com` subdomain, basic auth, `noindex` | Only if a change touches forms or payments |
| Production | unraveledroad.com | |

- Version control: a Git repo of the site folder on the Mac (private GitHub optional).
  `private_config/config.php` is in `.gitignore`; commit `config.sample.php` instead.
- Deploy: zip changed files → hPanel File Manager → upload → extract over `public_html`
  (or replace files). **Never** delete and re-create the site (wipes private folders).
- Before every deploy: download `private_leads/leads.csv` and export the DB (phpMyAdmin →
  Export) to the back-office Google Drive.
- Release tag in the footer comment: `<!-- build 2026-12-30.1 -->`.

## 14. Testing and acceptance (Gate A)

Must all pass before 1 Jan:

- [ ] Every page renders at 360 px, 768 px, 1280 px; no horizontal scroll.
- [ ] Quote form: valid submit → DB row + email + thank-you with ref + WhatsApp opens with
      prefilled text (test on Android Chrome, iPhone Safari, **Instagram in-app browser**).
- [ ] Invalid inputs show inline errors; honeypot filled → silently dropped; 6th submit in
      10 min → 429 with WhatsApp fallback.
- [ ] DB credentials wrong (simulate) → lead lands in CSV and email still sends.
- [ ] `/private_config/config.php`, `/private_leads/leads.csv` → 404/403 from the web.
- [ ] Footer shows @adityalohia_100, adi@unraveledroad.com, +91 95091 55179; no @unraveledchandu
      anywhere (`grep -ri unraveledchandu` = 0 results).
- [ ] No ₹ amount anywhere on the public site (`grep -rn "₹" public_html` reviewed).
- [ ] No "GST" text on public pages. No departure date before Feb 2027 (except an approved
      Republic Day exception).
- [ ] Favicon recognisable at 16 px; submark holds in one colour.
- [ ] Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
- [ ] `curl -I http://unraveledroad.in` → 301 to `https://unraveledroad.com/`.
- [ ] Old Coming Soon leads imported (test row skipped).

## 15. Operations

- Cron (hPanel): daily 02:00 IST DB export to `private_backups/` (keep 14), monthly
  purge job (DPDP retention), daily "stale lead" email to adi (leads in `new` > 1 hour
  during 9 AM–9 PM, or `quoted` with no follow-up on day 2 / day 5).
- Uptime: free monitor (UptimeRobot / Better Stack) on `/` and `/api/lead.php?health=1`.
- Hosting renewal review: before **25 Nov 2027** (renews at ₹449/mo).
