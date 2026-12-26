# Hand-over: Unraveled Road website

24 Dec 2026. Nothing has been deployed, pushed or published. The site runs on this PC only.

- Preview: `http://localhost:3260/` (the loader plays on the home page, once per browser session; add `?loader=off` to skip it)
- Code: `/home/recruitkr-server/unraveled road/web/`
- The old Next.js site in `site/` is untouched.

## 1. What was built

A PHP 8 + MySQL/MariaDB + plain JavaScript site for Hostinger shared hosting, with no framework.

| Page | Address | Design idea |
|---|---|---|
| Home | `/` | Road: one drawn road runs down the page, a car follows the scroll |
| Thank you | `/thank-you/` | Road |
| Not found | any unknown address | Road |
| Meghalaya waitlist | `/trips/meghalaya/` | Road, night scene |
| All trips | `/trips/` | Compass: a dial that points at each trip from Jaipur or Delhi |
| Goa, Kashmir, Jaisalmer | `/trips/{slug}/` | Compass |
| How it works | `/how-it-works/` | One person on Jaipur time: live reply-hours bar |
| About | `/about/` | One person |
| Payment terms, Cancellation policy, Privacy | `/payment-terms/` etc. | One person |
| Custom trip | `/custom-trip/` | One person, with the form in the page |

Shared by every page: colours, header, footer, buttons, the two-step "Get my quote" form, one closing band, one heading style.

- **The tunnel-and-car loader** is on the home page, ported unchanged from the old site. It plays once per browser session, can be skipped in 0.22 seconds, and is off for reduced motion and data saver. Two things were added from the reviews: the line "Small-group & couple trips across India." under the name, and a softer tunnel-exit flash. The scene, the car and the 4.8 second length are the same.
- **Enquiry endpoint** (`/api/lead.php`): honeypot, rate limit (5 per address per 10 minutes), server-side validation, prepared statements. It saves to the database, falls back to a CSV file if the database is down, emails the founder, and returns a WhatsApp link. It never reports success when nothing was saved or sent.
- **Animation**: anime.js 5.1.0, trimmed to 29.6 KB gzipped. Every page shows all its content with JavaScript off, with reduced motion, and when the animation file fails to load.

## 2. What was tested, with results

All on this PC, in headless Chrome, against the local server.

| Check | Result |
|---|---|
| Server tests (`php tests/run.php`) | 334 pass, 0 fail |
| Same with a real MariaDB 10.11 and `schema.sql` imported as written | 372 pass, 0 fail (run by the back-end agent; the container was removed afterwards) |
| `.htaccess` on a real Apache 2.4 with PHP-FPM | 58 pass, 0 fail (run by the back-end agent) |
| Routes | 40 of 40 |
| Shared behaviour (keyboard, focus, form errors, Back button, script failures) | 71 pass, 0 fail |
| End-to-end sends, with and without JavaScript | 10 pass, 0 fail |
| Loader | 51 pass, 0 fail |
| Road pages | 171 pass, 0 fail (179 with the real form sends, run by the road agent) |
| Compass pages | 64 + 47 pass, 0 fail; 60 frames per second with the CPU slowed four times |
| One-person pages | 405 pass, 0 fail across seven scripts |
| Shared review-fix script | 50 pass, **1 fail** (see section 3) |
| 14 pages at 390, 768, 1024, 1440 and 1920 px | 70 combinations: no sideways scroll, no console errors, nothing left hidden after scrolling |
| Internal links | 13 checked, none dead |
| Text size doubled on a 390 px phone | no sideways scroll on 11 pages |
| Lighthouse mobile, 9 pages | performance 95 to 100, accessibility 100, best practices 100, SEO 100 |

Lighthouse detail: the home page with the loader scored 95 (largest paint at 2.4 s); every other page scored 99 or 100. These numbers come from a local server with no network distance. Real hosting will score lower on performance.

## 3. Known failures and shortfalls

- **Trips page on desktop:** near the bottom, the sticky column's yellow "Get my quote" and the closing band's yellow "Plan my custom trip" are on screen together for a moment. Left as it is.
- **Meghalaya page:** the same two-yellow overlap remains at 1920, 768 and 390 px wide. It is fixed at 1440, 1366, 1280 and 1024.
- **Home page on desktop:** the two road-only gaps were cut from 358 px to 198 and 214 px. The target was half (179 px).
- **Font files have no version stamp.** If a font file ever changes, give it a new file name and change `base.css` and `head.php` together.
- **Accessibility:** the 22 findings of the review were fixed and each has a check, but the review was not run a second time, so "meets WCAG 2.2 AA" is not claimed.

## 4. Not tested

- A real phone, Safari, Firefox, Instagram's in-app browser.
- A real screen reader (NVDA, VoiceOver, TalkBack). Announcements were checked only through Chrome's accessibility tree.
- LiteSpeed, which Hostinger runs. The settings file was tested on Apache only.
- MySQL 8 (MariaDB 10.11 only).
- Real email sending through Hostinger SMTP.
- The loader's flash with PEAT, the reference tool for flashing content. Our own frame measurement put it inside the limit before it was softened.

## 5. Which sites shaped it

The full list is in `design/RESEARCH.md`: 23 sites opened as still screenshots, the principle taken from each, and where it shows. No artwork, code, text or layout was copied. Motion was not seen on any reference site, so every animation is our own decision. Three sites found through one gallery are marked doubtful there.

## 6. Needed from the founder

**Decisions**
1. The loader's car reads as a Suzuki Jimny to two reviewers. The project rule says the logo vehicle must not. Change it when the loader is enhanced, or accept it.
2. Is `design/logo/final` the approved logo? The site uses it.
3. "Shnongpat / Dawki" on the Meghalaya route: a reviewer believes the village is spelled Shnongpdeng.
4. What decides a 30% or a 50% advance? The documents say only "30–50%", so the site says only that.
5. "Reply within 1 hour" and "usually within the hour" both appear. Pick one.
6. The three policy pages are marked as drafts. Confirm the terms; the privacy page needs a lawyer.
7. `DATABASE_SCHEMA.md` says the endpoint checks a `rate_limit_hits` table. The code keeps its rate limit in a file, so it works when the database is down. Correct the document, or ask for the table to be used.

**Content that does not exist yet**
- A photo of the founder, a surname or legal business name, and the business bank account name.
- Real trip content: itinerary, stays, what is included.
- Own or licensed photos. The site has none and says so.

**New wording to read and approve**
- Home: "We're new. First departures are from February 2027, so there are no reviews yet. What protects you: you pay only to the business account, you get a numbered invoice, and your voucher comes within 2 hours of confirmation or you get a full refund."
- Trips: "Three trips open. A fourth on the way."
- Loader: "Small-group & couple trips across India."
- Captions on Payment terms, Privacy and About (listed in `design/REVIEW-FIXES.md` and the agents' reports).

## 7. Going live (only after a clear yes)

**Upload**
- Everything in `web/public_html/` except the items below, into the host's `public_html/`.
- `web/private_lib/`, `web/private_data/packages.json`, `web/private_config/load.php` and `config.sample.php`, and an empty `private_leads/` with its `.htaccess`, all one level above `public_html/`.

**Do not upload**
- `private_config/config.php` (the local test settings). Create the real one on the host from `config.sample.php`.
- Anything in `private_leads/` except `.htaccess`: it holds 34 made-up test enquiries, 34 test emails and the rate-limit file.
- `private_data/packages.cache.json`.
- `public_html/router.php` (local server only) and `public_html/graft/` (a tool's cache).
- `tests/`, `tools/`, `graft/`, `README-BUILD.md`.

**Never**
- Never overwrite the host's existing `leads.csv`. If it has other columns, new fallback rows go to `leads-v2.csv` beside it.
- Never use Hostinger's "delete site and re-create": it wipes `private_leads/`.

**On the host**
1. Create `private_config/config.php`: a 64-character hex secret, the database details, the SMTP details, and no `transport` line.
2. Import `schema.sql` into the database.
3. Open `/api/lead.php?health=1`. It should say `"db":"up"` and `"mail":"smtp"`.
4. Check: `/about.php` gives 404; `/private_config/config.php` gives 404 or 403; `http://` and `www.` redirect once to `https://unraveledroad.com`; a page carries `Cache-Control: no-cache`.
5. Send one real test enquiry and confirm the row, the email and the WhatsApp link.
6. If Cloudflare is in front: use Full SSL, not Flexible (Flexible loops), and turn off any feature that rewrites scripts (it breaks the page's one allowed inline script).
7. Turn on HSTS last.

## 8. Still on this PC

- Preview servers started in this session: the new site on port 3260, the old site on 3240, the five prototypes on 3250.
- **A public Cloudflare link to the old "₹0" site is still live.** Say if it should be closed.
- The MariaDB test image (461 MB) is still on disk; `docker rmi mariadb:10.11` removes it.
- Leftover build folders `site/.next-n1` and `site/.next-n2`.
- The root `CLAUDE.md`, `BRAIN.md`, `MEMORY.md` and `docs/` still describe the old product and contradict `new DOCS/`.

## 9. Where things are

| File | What it is |
|---|---|
| `design/PLAN.md` | The build plan and the founder decisions it rests on |
| `design/RESEARCH.md` | The sites looked at |
| `design/REVIEW-FIXES.md` | Every review finding that was fixed, and what was left alone |
| `web/README-BUILD.md` | How the site is put together, for whoever edits it next |
| `web/tools/checks/` | Every check script and the screenshots |

## 10. Stays, owner dashboard and founder's panel (added 24 Dec 2026)

Built on top of the site above, in the same `web/` folder. Design and decisions: `design/STAYS-BACKEND-DESIGN.md`. Developer notes: the last section of `web/README-BUILD.md`.

**What exists**

- `/stays/` and `/stays/{code}/`: budget slider, people, kind, region, dates; stay page with photos, rooms, prices, the "Visited by our team" badge. The name and address are never shown. "Request this stay" opens the existing enquiry form.
- `/partners/`: what we offer an owner, draft partner terms, sign-up (with optional GST number, checked).
- `/partner/`: owner login, rooms, price proposals, sold-out dates, profile.
- `/ops/`: the founder's panel: approve owners, set up a stay, upload visit photos, approve, change or decline prices.

**Not built:** online booking, payment, showing the address after a booking, payouts.

**Tested:** see the table in `web/README-BUILD.md`. One full journey (owner signs up, confirms email, founder approves, owner proposes a room and a price, founder names the room and approves, the stay shows on `/stays/` without any hidden fact) ran in a browser on the local preview. The new addresses were also tried on a real Apache 2.4. An independent security review found 11 points: 8 are fixed, 2 are reduced and 1 is left; the open ones are listed below. Also open: a robot that throws away cookies can pile up session files (they now clean themselves after 30 minutes).

**Not tested:** MySQL 8 (only MariaDB 10.11), LiteSpeed and Hostinger themselves, real email, a real phone, a screen reader, a real camera photo (only made-up files).

**Known open points**

- An owner who is approved can still send many price proposals one after another (capped at 5 waiting per room). Each one emails the founder. Suspend the account if it is abused.
- The emailed confirm link is used up when it is first opened. Some mail scanners open links; the owner then uses "Forgot password", which also confirms the email.
- The enquiry form that "Request this stay" opens is still worded for trips ("Which trip?", a trip budget).
- `/ops/` pages show the public header and footer.
- The guard that keeps a property's name out of public text catches the whole name, any telling word of it, phone numbers, PINs, links and handles. It cannot catch a nickname or a description only a local would recognise. Read public text before setting a stay live.

**Extra steps to go live with stays (only after a clear yes)**

1. In phpMyAdmin, import `new DOCS/schema.sql` if not done, then `web/db/stays.sql` once.
2. In `private_config/config.php` on the host add `'ops' => ['user' => …, 'pass_hash' => …]` (how to make the hash is in `config.sample.php`). Leave `'stays_nav' => false` until the first real stay is live.
3. In hPanel check that PHP has the `gd` and `exif` extensions on, and that `upload_max_filesize` is 8M and `post_max_size` 9M (`public_html/.user.ini` asks for this; some plans ignore it).
4. Make sure SSL is on before anyone logs in: the login cookie is only sent over https.
5. Do NOT upload: the local `private_config/config.php` and `config.php.bak-before-stays`, `private_leads/` (test enquiries, test emails, sessions), `public_html/assets/stays/demo-*.jpg` and `e2e-*.jpg`, `tests/`, `tools/`.
6. After upload: sign up as a made-up owner, confirm, approve, upload one photo, propose a price, and check `/stays/`.

**Decisions still needed from the founder**

- Confirm: 10% share, 48 hours, "never above the owner's regular price".
- Approve the wording: `/partners/` and its draft terms, the owner emails, the stays pages, the new privacy section.
- A CA or lawyer to check section 12 of the design file before the first paid booking.
- Record the two changed rules (prices shown for stays; we are the seller) in `new DOCS/CLAUDE.md`.
