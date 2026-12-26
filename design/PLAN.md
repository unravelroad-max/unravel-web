# Build plan: Unraveled Road website

Written 23 Dec 2026. Read `design/BRIEF.md` first, then this. The founder's specifications are in `new DOCS/` (`PRD.md`, `TRD.md`, `APP_FLOW.md`, `UI_UX_DESIGN_WORKFLOW.md`, `DESIGN.md`, `DATABASE_SCHEMA.md`, `schema.sql`). Where this plan and those files disagree, this plan wins, because it records the founder's later instructions.

The root `CLAUDE.md`, `BRAIN.md`, `MEMORY.md`, `docs/` and `site/` describe an older design and product. Ignore them. Never edit or delete them.

## 1. Founder decisions this plan rests on

| Date | Decision |
|---|---|
| 23 Dec | Redesign from the documents in `new DOCS/`. |
| 23 Dec | Do not pick one design direction. Use every idea, each on the pages it suits, "at peak design and animated", with anime.js done properly. |
| 23 Dec | PHP installed on this machine so the enquiry form can be tested locally. |
| 23 Dec | **Fixed rule: the tunnel-and-car intro never leaves the site.** The home page may change; the intro stays and will be enhanced later. Ported unchanged to plain JavaScript (`intro.js`), once per browser session, skippable, off for reduced motion and data saver. It is the one exception to motion rule 7 in section 6. |

Deviations from `new DOCS/` that follow from those decisions:

| Document says | This plan does | Why |
|---|---|---|
| JavaScript at most 20 KB | Trimmed anime.js (79 KB, 29.5 KB gzipped) plus site scripts | Founder asked for anime.js |
| Calm, one signature motion | Rich motion on every page, inside the safety rules in section 6 | Founder asked for peak animation |
| One CSS file, at most 40 KB | `base.css` plus one file per page family; at most 40 KB loaded on any page | Lets page families be built in parallel |
| Fraunces and Inter | Besley and Anek Latin (section 3) | Chosen by the design directions; the brief left type open |
| Logo: circle, blue road, yellow vehicle | The "UR" logo set in `design/logo/final/` | Newer files in the project. **Not yet confirmed by the founder.** |
| "No GST text" (TRD) against "say no GST is charged" (UI workflow) | No GST text anywhere | The stricter rule |

## 2. Three ideas, one brand

Five prototypes were made (`design/directions/`). They hold three ideas:

| Idea | Prototypes | In one line |
|---|---|---|
| **The road** | direction-1, -2, -3 | One drawn road runs down the page; sections are stops on it; the unopened trip is on a dotted road |
| **One person, on Jaipur time** | direction-4 | The promise is the picture: a giant "1", the founder, a bar showing the time in Jaipur against reply hours, the figures the company can be held to |
| **The compass** | direction-5 | The four trips lie in four directions from Jaipur; a dial points at each; place names set very large are the pictures |

Each idea gets the pages it suits. Everything else is shared, so the site reads as one company: palette, fonts, header, footer, buttons, chips, badges, form, focus style, spacing scale.

| Page | Path | Idea | Take from |
|---|---|---|---|
| Home | `/` | The road | Structure of direction-2 (road runs the whole page and ends in the navy closing band); hero scene-in-a-circle of direction-1; direction-3's pairing of each "How it works" step with a "Why travel with us" line |
| Trips | `/trips/` | The compass | direction-5 |
| Trip page (Goa, Kashmir, Jaisalmer) | `/trips/{slug}/` | The compass | direction-5, with a small dial that points at this place |
| Meghalaya waitlist | `/trips/meghalaya/` | The road, not open yet | direction-1's dotted road, on navy |
| How it works, About, Payment terms, Cancellation policy, Privacy | `/how-it-works/` etc. | One person, on Jaipur time | direction-4 |
| Custom trip | `/custom-trip/` | One person, on Jaipur time | direction-4 manner, form as a full page |
| Thank-you, 404 | `/thank-you/`, 404 | The road | A small road moment |

## 3. Shared system

**Colours:** exactly the table in `BRIEF.md` section 7, as CSS custom properties named `--ur-navy`, `--ur-road`, `--ur-road-deep`, `--ur-yellow`, `--ur-sun`, `--ur-cream`, `--ur-paper`, `--ur-sand`, `--ur-mist`, `--ur-ridge`, `--ur-muted`, `--ur-success`, `--ur-error`, `--ur-wa`, `--ur-line` (`#D9CBB5`). No colour value outside `base.css`. One yellow thing per screen.

**Type:** two families, two variable woff2 files, self-hosted, both SIL OFL 1.1.

| Family | Source file | Used for |
|---|---|---|
| Besley (variable) | `design/directions/direction-3/fonts/` | Headings on road pages |
| Anek Latin (variable, with width axis 75–125) | `design/directions/direction-4/fonts/anek-latin-var.woff2` | All text and interface everywhere; wide (125%) headings and thin big figures on "one person" pages; condensed (75%) heavy place names and small measured facts on compass pages |

Each page sets `data-family="road"`, `"person"` or `"compass"` on `<body>`; `--font-display` and heading width follow from it. The zero must not be slashed. Anek's Latin subset lacks ₹ and ★: those fall back to the system font, which is accepted.

**Shape:** buttons and inputs radius 10 px, cards and sheets 16 px, chips 999 px. Buttons at least 48 px tall. Spacing scale 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Content width 1200 px, reading width 720 px. Design at 360–390 px first; breakpoints 640, 1024, 1280.

**Components in `base.css`** (class prefix `ur-`): header (logo, Trips, How it works, About, WhatsApp link, "Plan my trip"; on phones logo, "Plan my trip" and a Menu disclosure), footer (navy, contents in `BRIEF.md` section 5), buttons (primary yellow, secondary navy, ghost outline, WhatsApp), chips as real radio or checkbox inputs, badges ("Price on request", "Departures from February 2027", "Coming Feb–Mar 2027"), form fields with errors, the quote sheet (bottom sheet on phones, right panel 440 px on desktop), a phone bottom bar ("Get my quote" and WhatsApp) that appears after the hero buttons scroll away, skip link, focus ring (3 px road-deep, 2 px offset).

**Logo:** copy from `design/logo/final/svg/` and `web-icons/` into `web/public_html/assets/brand/` and the web root. Use the files as they are. Minimum clear sizes as in `design/logo/final/logo-guide.pdf` if it states them.

## 4. Stack and folders

As `new DOCS/TRD.md`: PHP 8 pages that include shared partials and read `private_data/packages.json`; plain JavaScript; MySQL/MariaDB through PDO; no framework and no build step on the server.

```
web/
├── public_html/
│   ├── index.php  trips.php  trip.php  custom-trip.php  how-it-works.php  about.php
│   ├── cancellation-policy.php  payment-terms.php  privacy.php  thank-you.php  404.php
│   ├── router.php            # local only: maps clean URLs for `php -S`; .htaccess does it on the host
│   ├── .htaccess
│   ├── api/lead.php
│   └── assets/css/{base,road,person,compass}.css
│       assets/js/{anime.v1.min.js,site.js,road.js,person.js,compass.js}
│       assets/fonts/  assets/brand/  assets/img/
├── private_lib/              # render.php, partials/, validate.php, db.php, mail.php, leads.php
├── private_data/packages.json
├── private_config/config.sample.php   # config.php is never committed
├── private_leads/            # leads.csv fallback
└── tools/anime/              # recipe for the trimmed anime.js; not deployed
```

Local preview: `cd web && php -S 127.0.0.1:8000 -t public_html public_html/router.php`.

**Trip content:** `packages.json` follows `PRD.md` section 6.3. Only what the founder has given is filled in. A trip page shows a section only when its data exists. Where it does not, the page says so honestly, for example "We're checking the day-by-day plan with our local partners. Ask for it with your quote." No invented itineraries, stays or inclusions.

## 5. The enquiry form contract

One endpoint, `POST /api/lead.php`, exactly as `TRD.md` section 6: field names `type`, `package_slug`, `name`, `whatsapp`, `travel_month` or `date_from`/`date_to`, `pax`, `hub`, `budget_band`, `stay_category`, `note`, `consent`, `utm_source`, `utm_medium`, `utm_campaign`, `referrer`, `landing_path`, `hp_website`, `form_ts`, `form_sig`; for the waitlist also `preferred_month` and `party`; for custom trips also `destination_idea` and `vibe`. Responses as in that section.

- With JavaScript: `site.js` posts as JSON and shows the thank-you state in the sheet, with the reference and "Continue on WhatsApp".
- Without JavaScript: the same `<form method="post" action="/api/lead.php">` submits normally and the endpoint redirects to `/thank-you/?ref=…`.
- A lead is never lost: if the database is unreachable, append to `private_leads/leads.csv` and still answer with a reference.
- Never log a name or phone number outside the database, the CSV and the notification email.

## 6. Motion

anime.js 5.1.0, trimmed, exposed as the global `anime` by `assets/js/anime.v1.min.js`. It exports `animate`, `createTimeline`, `stagger`, `onScroll`, `utils`, `createSpring`, `createDrawable`, `createMotionPath`, `splitText`. **Check every call against the type files in `web/tools/anime/node_modules/animejs/dist/modules/` before using it; version 5 differs from older versions you may remember.** To add an export, edit `web/tools/anime/entry.js`, run `npm run build` there, and record the new size.

**Safety rules, all pages:**

1. Content is visible and usable with no JavaScript. Hidden starting states exist only under `html.motion`, a class `site.js` adds when all of these hold: anime.js has loaded, the visitor has not asked for reduced motion, and `navigator.connection.saveData` is not set.
2. If anything throws while starting motion, remove `html.motion` so everything shows.
3. `anime.v1.min.js` and the scripts load with `defer`, after the content. Nothing waits for them.
4. Animate `transform` and `opacity` (and SVG stroke offsets). No layout properties.
5. Nothing loops for more than 5 seconds. Stop work for elements that are off screen.
6. Never hijack scrolling. Scroll-linked motion follows the native scroll position.
7. Motion never blocks a tap: the buttons work from the first paint.

**Shared motion (`site.js`):** headline words rise in on load; elements marked `data-reveal` come in as they enter the screen, staggered inside `data-reveal-group`; the quote sheet opens and closes as one timeline, its step change slides, errors shake once, and the thank-you tick draws itself; chips spring when chosen; the phone bottom bar slides in. Page-to-page: the CSS `@view-transition { navigation: auto; }` rule only.

**Road pages (`road.js`):** the road draws itself in step with scrolling; a small yellow vehicle rides the road as the page scrolls (it must not look like a Suzuki Jimny, and it is the only yellow thing besides the button on any screen it shares); each stop springs in as the road reaches it; the hero scene's sun and ridges settle on load; the Meghalaya stretch stays dotted.

**Compass pages (`compass.js`):** dial ticks stagger in; the needle swings with a spring to the place under the pointer, keyboard focus or, on touch screens, the ledger row in view; bearings and distances count up from within 10% of their real value, with the true value always readable to screen readers; switching the starting city between Jaipur and Delhi re-aims everything; large place names come in letter by letter; Meghalaya's name stays unfilled.

**One-person pages (`person.js`):** the giant "1" draws on; the Jaipur time bar fills to the real current time and the "now" dot settles; the big figures (9–9, 24 hours, 30–50%, 2 hours) no longer count up (removed 24 Dec after review: a counting refund percentage or age range shows a wrong figure); "How it works" steps arrive in order.

## 7. Order of work and who owns what

| Step | Work | Owns |
|---|---|---|
| A1 | Foundation: folders, fonts, logo, `base.css`, header and footer partials, `render.php`, `router.php`, `.htaccess`, `packages.json`, quote sheet markup, `site.js` with the shared motion, a plain styled page for every route so nothing 404s | `base.css`, `site.js`, `private_lib/render.php`, `partials/`, `packages.json`, `router.php`, `.htaccess` |
| A2 | `api/lead.php` and its library, `config.sample.php`, tests | `api/`, `private_lib/{validate,db,mail,leads}.php`, `private_config/`, `tests/` |
| B1 | Home, thank-you, 404, Meghalaya waitlist | `index.php`, `thank-you.php`, `404.php`, the Meghalaya branch of `trip.php`, `road.css`, `road.js` |
| B2 | Trips and trip pages | `trips.php`, `trip.php`, `compass.css`, `compass.js` |
| B3 | How it works, About, Payment terms, Cancellation policy, Privacy, Custom trip | those `.php` files, `person.css`, `person.js` |
| C | Four independent reviews (design, accessibility, code and security, first-time visitor), fixes, tests at 390, 768, 1024, 1440 and 1920 px, Lighthouse | — |

A1 and A2 run together. B1, B2 and B3 start when A1 is done and run together. An agent changes only the files it owns; a needed change elsewhere is reported, not made.

## 8. Done means

- Every route renders at 360, 390, 768, 1024, 1440 and 1920 px with no sideways scroll.
- The form works end to end with and without JavaScript, by keyboard only, and the Back button closes the sheet.
- With reduced motion, with JavaScript off, and with anime.js blocked, every page shows all its content.
- No rupee amount outside the form's budget bands; no "GST"; no date before February 2027; no reviews or numbers that do not exist.
- Lighthouse on a phone, production-like local server: performance 90 or more, accessibility 95 or more. A miss is reported as a miss.
- Stand-ins (founder photo, policy drafts) are visibly marked.
