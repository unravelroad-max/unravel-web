# Building pages on the shared foundation

For the page agents (steps B1, B2, B3) and anyone who edits the site later. Read `design/BRIEF.md` and `design/PLAN.md` first; this file is the contract for the shared code.

## Run it

```bash
cd "/home/recruitkr-server/unraveled road/web"
php -S 127.0.0.1:8000 -t public_html public_html/router.php
```

`router.php` exists only for this local server. It does what `.htaccess` does on the host: clean URLs, 404s, security headers, caching, gzip. If you add a route, add it to both.

Checks (server must be up; they default to port 8010, or set `BASE=http://127.0.0.1:8000`):

| Command (from `web/`) | What it does |
|---|---|
| `sh tools/checks/routes.sh [base-url]` | Every route answers 200, 301 or 404 as it should |
| `node tools/checks/behaviour.mjs` | Keyboard, focus, Back, errors, failure states, reduced motion, no JavaScript, anime.js blocked, motion. The endpoint is mocked: nothing is saved |
| `node tools/checks/shared-fixes.mjs` | The shared fixes of the December review, one or more checks each: `site.js` blocked, the send label by entry point, the pinned action row, focus never under the sheet head, the bottom bar or the sticky header, the closing band, shared headings and the outline button on every family, forced colours. Endpoint mocked |
| `node tools/checks/shots.mjs` | Screenshots at 360, 390 and 1440 px into `tools/checks/shots/`. Endpoint mocked |
| `node tools/checks/e2e.mjs` | A real send with and without JavaScript. **Writes test leads** to `private_leads/` |
| `php tools/checks/csp-hash.php` | The script hash in `.htaccess` matches the inline script |
| `BASE=… node tools/checks/intro/check.mjs` | The intro: plays once, covers, Skip in under 300 ms, the switches that turn it off, slow and failed loads. Give it the normal server as `BASE` (its default port is 8024) |
| `php tests/run.php` | The endpoint and its library. No server needed |

Before `node`, run `export PATH="$HOME/.local/bin:$PATH"`. One browser at a time: this machine is short on memory.

## What you may not change

`base.css`, `site.js`, `private_lib/render.php`, `private_lib/site.php`, `private_lib/partials/`, `private_data/packages.json`, `router.php`, `.htaccess`, the fonts and `assets/brand/`. If one of them needs a change, report it. The same goes for the endpoint and its library (`api/`, `validate.php`, `db.php`, `mail.php`, `leads.php`, `formtoken.php`, `private_config/`, `tests/`).

Also fixed:

- No colour value outside `base.css`. Use the tokens.
- Do not restyle a shared component (`.ur-btn`, `.ur-chip`, `.ur-badge`, the header, footer, sheet, form, bottom bar). Lay them out; do not repaint them.
- No inline `<script>` and no inline event handlers (`onclick=`): the Content-Security-Policy blocks them. Put code in your family's `.js` file. Inline `style=""` is allowed; use it only for values that come from data (for example `style="--bearing:271"`).
- No web fonts, scripts, images or requests from other sites. Everything is served from this site.
- One yellow thing per screen. The header button is navy on purpose.

## Who owns which file

| Step | Files |
|---|---|
| B1 | `public_html/index.php`, `thank-you.php`, `404.php`, `private_lib/pages/trip-waitlist.php`, `assets/css/road.css`, `assets/js/road.js` |
| B2 | `public_html/trips.php`, `private_lib/pages/trip-open.php`, `assets/css/compass.css`, `assets/js/compass.js` |
| B3 | `public_html/how-it-works.php`, `about.php`, `cancellation-policy.php`, `payment-terms.php`, `privacy.php`, `custom-trip.php`, `assets/css/person.css`, `assets/js/person.js` |

`public_html/trip.php` is only a switch: it finds the trip, answers 404 for an unknown slug, then includes `trip-waitlist.php` (a trip whose status is `waitlist`) or `trip-open.php` (any other). That split is there so B1 and B2 never edit the same file. Leave `trip.php` alone.

Every page file exists already as a plain first version. Replace the body; keep the shape below. The family `.css` and `.js` files do not exist yet: a missing one is skipped (an HTML comment says so), so create yours and it loads.

## How a page is written

```php
<?php
require __DIR__ . '/../private_lib/render.php';
ur_page_start([
    'title'       => 'How it works | Unraveled Road',   // 60 characters at most
    'description' => '…',                               // 155 characters at most
    'family'      => 'person',                          // road | person | compass
    'path'        => '/how-it-works/',                  // the clean URL, for the canonical link
    'css'         => ['person'],                        // files in assets/css, no ".css"; base.css is always first
    'js'          => ['person'],                        // files in assets/js, no ".js"; anime and site.js are always first
]);
?>
<section class="ur-section">
  <div class="ur-wrap"> … one <h1> per page … </div>
</section>
<?php ur_page_end();
```

`ur_page_start()` prints the head, the icon sprite, the header and `<main id="main">`. `ur_page_end()` closes `main` and prints the quote sheet, the footer, the phone bottom bar and the scripts. Just before `ur_page_end()` goes `ur_closing()`, the closing band (below).

Other settings, all optional:

| Key | Default | Meaning |
|---|---|---|
| `package` | `''` | Slug of the trip this page is about. The sheet, the bottom bar and "Plan my trip" then open for that trip, and WhatsApp links say which trip |
| `form_type` | from `package` | `quote`, `custom` or `waitlist`. Worked out for you: no package is `custom`, a waitlist trip is `waitlist`, any other trip is `quote` |
| `wa_text` | from `package` | Prefilled WhatsApp message for the header, footer and bar links |
| `jsonld` | `[]` | List of arrays printed as JSON-LD. Use `ur_jsonld_agency()` on the home page and `ur_jsonld_trip($trip)` on a trip page (it returns a list; it never includes a price) |
| `noindex` | `false` | `true` for thank-you and 404 |
| `bar` | `true` | `false` to leave out the phone bottom bar (pages that are themselves a form) |
| `intro` | `false` | `true` plays the tunnel intro before the page, once per browser session. The home page sets it and no other page does: a founder requirement. See "The intro" below |
| `image` | `/assets/brand/og-default.png` | Share image, 1200×630 |

Escape everything you print that is not a fixed string: `<?= e($value) ?>`.

### PHP helpers

| Helper | Gives |
|---|---|
| `e($text)` | HTML-escaped text |
| `ur_wa($text)` | `https://wa.me/919509155179?text=…`; with no argument, the default message |
| `ur_icon('wa' \| 'arrow' \| 'close' \| 'check')` | An inline icon, `aria-hidden`. Put real text next to it |
| `ur_packages()` | The trips the public may see, in file order |
| `ur_package($slug)` | One trip, or `null` |
| `ur_trip_length($trip)` | `4 nights · 5 days`, or `''` when not decided |
| `ur_trip_badges($trip)` | `['Price on request', 'Departures from February 2027']`, or `['Coming Feb–Mar 2027']` for a waitlist trip |
| `ur_month_label('2027-02')` | `February 2027` |
| `ur_lead_form([...])` | The enquiry form printed in the page (see below) |
| `ur_closing([...])` | The closing band, once, just before `ur_page_end()` (see below) |
| `ur_flash()` | What the endpoint left for a visitor without JavaScript, or `null` (see below) |
| `ur_not_found()` | Answers 404 with the 404 page and stops. Call it before `ur_page_start()` |
| Constants | `UR_NAME`, `UR_TAGLINE`, `UR_ORIGIN`, `UR_WA_NUMBER`, `UR_WA_DISPLAY`, `UR_EMAIL`, `UR_IG_BRAND`, `UR_IG_FOUNDER`, `UR_BASE_CITY`, `UR_HOURS` |

### Trip data

`private_data/packages.json` is a list of trips shaped as `PRD.md` section 6.3. Only facts from the brief are filled in: `slug`, `title`, `nights`, `days`, `type` (`couple`, `group`), `region`, `status` (`enquiry_only`, `waitlist`), `departures_from` (`2027-02`), `hubs`, `seo`. `summary`, `highlights`, `itinerary`, `included`, `not_included`, `likely_extras`, `stay_category`, `best_season`, `faq` and `images` are empty: show a section only when its data exists, and say so honestly where it does not. Do not invent content. Meghalaya has no nights, days, type or hubs, and its `summary` holds its one fact, "Coming Feb–Mar 2027". Slugs: `goa-couple-getaway`, `kashmir-couple`, `jaisalmer-desert-camp`, `meghalaya`.

## The closing band: `ur_closing()`

Every page ends with the same navy band. Call it once, just before `ur_page_end()`, on every page except `/thank-you/`, the 404 and `/custom-trip/`. Do not build your own.

```php
<?php ur_closing();                      // "Not seeing your trip?" + one line + "Plan my custom trip" (a link to /custom-trip/)
ur_closing(['heading' => 'Somewhere else in mind?']);
ur_closing(['heading' => '…', 'text' => '', 'quote' => true, 'package' => $slug]);   // "Get my quote", opens the sheet for that trip
ur_page_end();
```

| Option | Default | Meaning |
|---|---|---|
| `heading` | `Not seeing your trip?` | The `<h2>`. It is the one `h2` set in the family's display face |
| `text` | `Tell us where and when. If we don’t have checked stays there yet, we’ll tell you honestly.` | One line under the heading. `''` leaves it out |
| `quote` | `false` | `true`: the button is "Get my quote" and opens the quote sheet. `false`: "Plan my custom trip", a plain link to `/custom-trip/` |
| `package` | `''` | With `quote`: the trip slug the sheet opens for. Empty uses the page's own |

It prints `<section class="ur-section ur-band--navy ur-closing" id="closing" aria-labelledby="closing-h">`, left-aligned at every width, with the heading, the line, the button, the "Chat on WhatsApp" link (the page's `wa_text`) and the reply-hours line. The button is yellow; on phones, on a page with the bottom bar, it is the outline style, because the bar already holds the yellow button. That switch is in `base.css`: print nothing extra. A family may place things around the band (`body[data-family=road] .ur-closing{padding-top:…}`) but must not repaint it or re-align it.

## The body `data-family` rules

`ur_page_start()` sets `<body data-family="…">` from `family`. It decides the display type, through the variables headings already use:

| Family | `--font-display` | Width | Weight |
|---|---|---|---|
| `road` | Besley | 100% | 600 |
| `person` | Anek Latin | 125% (wide) | 600 |
| `compass` | Anek Latin | 75% (condensed) | 800 |

**Only `h1` follows these**, plus the closing band's heading and each family's own signature object. `h2`, `h3` and `.ur-eyebrow` are the same on every page and are set in `base.css`: Anek Latin at normal width, weight 700 (`h2` `clamp(1.625rem,1.2rem + 2.2vw,2.75rem)`, `h3` 1.3125rem); eyebrow 14 px, weight 600, letter-spacing .08em, capitals. Family CSS must not set `font-family`, `font-size`, `font-weight`, `font-stretch` or `letter-spacing` on `h2`, `h3` or `.ur-eyebrow`; margins and layout are yours. For other display text use `font-family:var(--font-display); font-stretch:var(--display-stretch); font-weight:var(--display-weight)`. Anek Latin has weights 100–800 and widths 75–125%; Besley has weights 400–900 and is preloaded on road pages only. Scope your CSS to your family: `body[data-family=compass] .cp-dial{…}`. Prefix your classes (`rd-`, `ps-`, `cp-`), never `ur-`.

## Tokens (`base.css`)

- Colours: `--ur-navy`, `--ur-road`, `--ur-road-deep`, `--ur-yellow`, `--ur-sun`, `--ur-cream`, `--ur-paper`, `--ur-sand`, `--ur-mist`, `--ur-ridge`, `--ur-muted`, `--ur-success`, `--ur-error`, `--ur-wa`, `--ur-line`. The allowed text pairs are in `BRIEF.md` section 7.
- Spacing: `--ur-s1` to `--ur-s9` = 4, 8, 12, 16, 24, 32, 48, 64, 96 px.
- Radius: `--ur-r-control` 10 px, `--ur-r-card` 16 px, `--ur-r-pill`.
- Widths: `--ur-w` 1200 px, `--ur-w-read` 720 px, `--ur-pad` (page side padding: 16, then 24 from 640 px, 32 from 1024 px).
- Type: `--font-text`, `--font-display`, `--display-weight`, `--display-stretch`, `--display-tracking`.
- `--ur-focus` (focus ring colour; cream inside navy bands), `--ur-ease`.
- `--ur-header-h`: the height of the sticky header. `0px` on phones, where the header scrolls away; `73px` from 1024 px, where it stays on screen. Anything of yours that is `position:sticky` must sit below it: `top:calc(var(--ur-header-h) + var(--ur-s5))`. `html` already has `scroll-padding-top` for it; a `scroll-margin-top` of your own must add it too.
- Breakpoints: 640, 1024, 1280 px, written `@media (min-width:640px)`. Phone first.

## Shared classes

| Class | Use |
|---|---|
| `.ur-wrap` | Content column, 1200 px, with side padding. Add `.ur-read` for the 720 px reading column |
| `.ur-section` | Vertical section padding (48 px, 96 px from 1024 px) |
| `.ur-band--sand`, `.ur-band--paper`, `.ur-band--navy` | Background bands. Navy sets cream text, cream links and a cream focus ring |
| `.ur-lede`, `.ur-eyebrow`, `.ur-muted` | Lead paragraph; small capital label; secondary text (cream or paper grounds only) |
| `.ur-actions` | A row of buttons and links that wraps |
| `.ur-btn` + `--primary` (yellow), `--secondary` (navy), `--ghost` (outline, takes the text colour), `--wa` (navy, green glyph) | Buttons, 48 px tall. Add `--sm` (44 px) or `--block` (full width). Works on `<a>` and `<button>`. The outline button has one size everywhere, 48 px tall with 24 px side padding: `--sm` does not shrink it and family CSS must not resize it |
| `.ur-textbtn` | A button that looks like a link |
| `.ur-wa-link` | "Chat on WhatsApp" text link: `<a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>` |
| `.ur-chips` > `label.ur-chip` > `input` + `span` | Chips. The input is a real radio or checkbox |
| `.ur-badges` > `.ur-badge` | Badges. Add `.ur-badge--soon` for "Coming Feb–Mar 2027" |
| `.ur-card`, `.ur-panel`, `.ur-cards` | Paper card; the same for a form; a simple card grid |
| `.ur-ticks` | A list with green ticks |
| `.ur-standin` | A marked stand-in (no photo yet, draft policy). Put the words in a `<span>`; for a picture add `role="img"` and an `aria-label` that says it is a stand-in |
| `.ur-prose` | Spacing for running text, lists and tables on reading pages |
| `.ur-field`, `.ur-label`, `.ur-input`, `.ur-hint`, `.ur-error`, `.ur-opt`, `.ur-stepper`, `.ur-tel`, `.ur-check`, `.ur-dates`, `.ur-alert` | Form parts, as used in `partials/lead-form.php` |
| `.ur-vh` | Visually hidden, still read aloud |
| `.ur-icon` | Size of an inline icon (1.25 em) |

Shared components you do not print yourself: `.ur-header`, `.ur-footer`, `.ur-sheet`, `.ur-bar`, `.ur-skip`, `.ur-done`, `.ur-closing`.

The header stays on screen from 1024 px (`position:sticky`); on phones it scrolls away and the bottom bar takes over. "Plan my trip" is in the header twice, `.ur-header__plan` (phones, before Menu) and `.ur-header__cta` (from 1024 px, after the links), so that the source order is the order on screen in both layouts. Only one is ever displayed: in a check, pick the one for your width. The bottom bar is a `<nav aria-label="Quick actions">`; on a screen under 480 px tall it is not shown and the sheet's head does not stick.

**The main action is called "Get my quote" everywhere** (the header alone says "Plan my trip"). Where several appear in one list, add the trip in hidden text: `Get my quote<span class="ur-vh"> for <?= e($p['title']) ?></span>`.

## Data attributes

| Attribute | On | Effect |
|---|---|---|
| `data-quote-open` | any link or button | Opens the quote sheet. Write it as `<a href="#quote" data-quote-open>` so it still works without JavaScript (the form is then a section at the foot of the page) |
| `data-package="slug"` | with `data-quote-open` | Opens the sheet for that trip. A waitlist trip opens the waitlist form by itself |
| `data-type="quote\|waitlist\|custom"` | with `data-quote-open` | `custom` opens "Plan my custom trip" with no trip chosen; `waitlist` opens the waitlist form (Meghalaya unless `data-package` says otherwise) |
| `data-bar-after` | the element holding the hero buttons | The phone bottom bar appears once this has scrolled off the top. Without it the bar is always shown |
| `data-reveal` | any block | Comes in (fade and 20 px rise) when it enters the screen. `data-reveal="fade"` fades only |
| `data-reveal-group` | a parent | Its `data-reveal` descendants come in together, staggered 90 ms. Use it for sets that fit one screen |
| `data-rise` | a headline | Its words rise in one after another. Plain text and inline tags only |
| `data-js` / `data-nojs` | anything | Shown only with / only without JavaScript |
| `data-revealed` | set by `site.js` | Do not write it yourself |

An opener with neither `data-package` nor `data-type` uses the page's own `package` and `form_type`.

Do not put `data-reveal` on an element that has its own CSS `transform`, or on anything inside the sheet: the move writes an inline transform while it runs. Wrap it instead.

## The quote sheet and the enquiry form

The sheet (`partials/sheet.php`) is on every page. It is a `<dialog>`: a bottom sheet on phones, a 440 px right panel from 640 px. Focus is trapped while it is open, Esc and the Back button close it, focus returns to the opener, and answers stay when it closes. Without JavaScript the same form is a section before the footer and posts normally.

To put the form **in the page** (custom trip page, Meghalaya page):

```php
<div class="ur-panel">
<?php ur_lead_form(['id' => 'custom', 'type' => 'custom']); ?>
</div>

<?php ur_lead_form(['id' => 'waitlist', 'type' => 'waitlist', 'package' => 'meghalaya']); ?>
```

`id` must be unique on the page and must not be `quote-form` (the sheet's). `site.js` finds every `form[data-ur-form]` and gives it the two steps, the checks, the JSON send and the thank-you state. A waitlist form has one step: preferred month, couple or group, name, WhatsApp number, consent. A form in the page also asks "What kind of place?" for custom trips; the sheet leaves that out to stay short.

What the form does, so you can describe it truthfully in copy:

- Field names are those of `PLAN.md` section 5. "Which trip?" set to "Not sure yet, or somewhere else" sends `type=custom` with no `package_slug`.
- With JavaScript it posts JSON. Only a `200` with `ok` and `lead_ref` shows "You’re done. Got it, {name}. Your request: UR-…" and "Continue on WhatsApp". `422` puts each message beside its field. Anything else shows the server's message or "Couldn’t send. Your details are safe in this form — try again, or message us on WhatsApp.", a "Try again" button where trying again can help (not after a 429 or a 403), and a WhatsApp link that carries the typed answers (after a 503 the server's own link is used instead).
- The send button reads "Send — get my quote in 24 hours" whenever a trip is chosen or the sheet was opened as a quote. It reads "Send — plan my custom trip" only when the visitor came through a custom-trip control (`data-type="custom"`, or the form on `/custom-trip/`) or has filled "Where do you want to go?" with no trip chosen. Back is an arrow button; on phones the Back / Next / Send row stays at the foot of the sheet.
- What the server does with a send (`api/lead.php`), so that copy and checks match it: a send within 3 seconds of the page being made, or from a page left open for more than 2 hours, is answered `422` with a fresh `form_ts` and `form_sig`, which `site.js` puts in the form so that the next send goes through; a missing or forged token gets no fresh one. One address may send 5 times in 10 minutes: the sixth is answered `429`. A send that fills the honeypot field is answered like a saved one and kept as spam, with no email. A name is 2 to 60 characters: letters, numbers, spaces and `. , ' - & ( )`.
- Without JavaScript the endpoint answers with a redirect: to `/thank-you/?ref=UR-…` when saved, or back to the same page with `?form=err` when not. The first form on that page then shows the reasons with the typed answers kept.
- After 9 PM or before 9 AM in Jaipur the thank-you state adds "It's late — expect us by 10 AM."
- The form fires `ur:lead-sent` on itself (it bubbles) with `detail: {ref, type}` when the server has saved a lead.

`ur_flash()` returns what the endpoint left for a no-JavaScript visitor, or `null`: on the thank-you page `['ok' => true, 'lead_ref' => …, 'wa_url' => …, 'name' => …]`. `name` is the visitor's own text: print it with `e()`. It is there for one page load only. `thank-you.php` shows how to use it.

## Motion: the `UR` API

Scripts load in this order, all with `defer`: `anime.v1.min.js`, `site.js`, then your page files. Start a page script like this:

```js
(function () {
  if (!window.UR) return;              // site.js did not run: the page is already complete without us
  UR.onReady(function (UR, anime) {
    // things that are not motion (a real clock, a toggle) go here, always
    UR.motion(function (anime) {
      // motion goes here: it runs only when motion is on
    });
  });
})();
```

| Member | What it is |
|---|---|
| `UR.motionOn` | `true` when anime.js loaded, the visitor has not asked for reduced motion, and data saver is off. Read it at the time you need it: it can turn `false` |
| `UR.painted` | `true` when the page was already on screen before the scripts ran (a slow first visit). Then do not hide and re-show what is in view: start from the visible state, or skip the entrance |
| `UR.onReady(fn)` | Calls `fn(UR, anime)` now. If it throws, motion is switched off and the page stays whole. `anime` is `undefined` when anime.js did not load |
| `UR.motion(fn)` | Calls `fn(anime)` only while motion is on. If it throws, `UR.motionOff()` runs |
| `UR.motionOff()` | Removes `html.motion` and shows everything. Call it if your own motion fails in a way you catch yourself |
| `UR.inView(el, enter, opts)` | Calls `enter(el)` when `el` comes on screen. `opts.once` (default `true`); with `once:false`, `opts.leave(el)` is called when it goes off screen, so you can pause work there; `opts.margin` is an IntersectionObserver `rootMargin`. Returns the observer |
| `UR.reveal(els)` | Gives an element, array or NodeList the standard reveal now, staggered. For content your script adds |
| `UR.openQuote({package, type})`, `UR.closeQuote()` | Open or close the sheet from code |
| `UR.wa(text)` | A `wa.me` link with a prefilled message |
| `UR.jaipur()` | `{h, m, open}`: the time in Jaipur now and whether it is inside 9 AM–9 PM |

`site.js` already does: headline words (`data-rise`), reveals (`data-reveal`), the sheet opening and closing, the step change, the error shake, the thank-you tick, the chip spring, the menu, the bottom bar. Do not redo these.

If `site.js` never runs (blocked, lost on the way, or broken), the one inline script in `<head>` takes the `js` class off `<html>` when the page has loaded, and the visitor has the no-JavaScript page: the form in the page, the menu as links. `site.js` says it ran by setting `window.UR_JS` as its last line. So `html.js` means "site.js is expected", and after `load` it means "site.js ran".

### Count-ups

Never count up a refund percentage or an age range. Any other count-up starts within 10% of its final value, and the real value stays readable the whole time: animate an `aria-hidden` copy and keep the true text beside it in a `.ur-vh` span.

## The intro

A page with `'intro' => true` (the home page) is covered, on the first visit of a browser session, by the tunnel-and-car scene for 4.8 seconds; then the scene slides away. It is a fixed founder requirement: do not change its drawing, vehicle, colours or length. Files: `partials/intro.php` (the overlay), `intro-gate.js` (in `<head>`, decides whether it plays), `intro.js` (the scene, fetched only when it plays), `intro.css`.

- `<html data-intro>` is `wait` (covered, scene not here yet), `play`, `out` (leaving), then removed. When it is removed the event `ur:intro-end` fires on `document`. A page script that has its own entrance should show its final state when the intro has played, and play its entrance only when there was no intro.
- It does not play with reduced motion, data saver, no JavaScript, `?loader=off`, or a second time in the session. If `intro.js` is slow the cover goes by itself after 4 seconds.
- Skip ("Skip intro"), a tap, a click or Escape clears the cover in about 0.2 seconds, at any moment. Skip disappears the moment the exit starts.
- The name plate, and the line under it ("Small-group & couple trips across India."), stay hidden until their font is ready or 300 ms have passed.
- `?loaderT=2.1` holds the scene on that second for screenshots. It works on `localhost` and `127.0.0.1` only.

### The safety rules (PLAN section 6), and how to keep them

1. **Content is visible with no JavaScript.** A hidden starting state may exist only under `html.motion`, the class `site.js` adds when `UR.motionOn` is true. Write `html.motion .rd-sun{opacity:0}`, never `.rd-sun{opacity:0}`.
2. **A throw shows everything.** Put motion inside `UR.motion()`. If you hide something with your own class, make sure `html:not(.motion)` shows it.
3. **Nothing waits for scripts.** No content is created by script that a visitor needs.
4. **Animate `transform` and `opacity` (and SVG stroke offsets) only.**
5. **Nothing loops for more than 5 seconds, and nothing runs off screen.** Use `UR.inView(el, start, {once:false, leave: pause})`.
6. **Never hijack scrolling.** Scroll-linked motion reads the native scroll position (`anime.onScroll`); it never sets it.
7. **Motion never blocks a tap.** Buttons work from the first paint; never cover them with an animating layer.

Check with: reduced motion on, JavaScript off, and `anime.v1.min.js` blocked. In all three every word of the page must be visible. `tools/checks/behaviour.mjs` shows how to test each.

### anime.js here is 5.1.0, not the version you remember

The global `anime` has exactly: `animate`, `createTimeline`, `stagger`, `onScroll`, `utils`, `createSpring`, `createDrawable`, `createMotionPath`, `splitText`. **Check every call against the type files in `tools/anime/node_modules/animejs/dist/modules/` (`.d.ts`) before you use it.** Calls that `site.js` uses and that are checked against those files:

```js
anime.animate(els, { opacity: { from: 0, to: 1 }, translateY: { from: 20, to: 0 }, duration: 700, delay: anime.stagger(90), ease: 'outCubic', onComplete: function (anim) { anime.utils.cleanInlineStyles(anim); } });
anime.animate(el, { scale: { from: 0.9, to: 1 }, ease: anime.createSpring({ stiffness: 380, damping: 13 }) });
anime.animate(el, { translateX: [{ to: -7 }, { to: 6 }, { to: 0 }], duration: 380 });                 // keyframes
anime.createTimeline({ onComplete: fn }).add(a, { translateY: { from: '100%', to: '0%' }, duration: 520, ease: 'outExpo' }).add(b, { opacity: { from: 0, to: 1 } }, 140);
anime.animate(anime.createDrawable(svgPaths), { draw: { from: '0 0', to: '0 1' }, duration: 600 });  // a line draws itself
var split = anime.splitText(el, { words: { class: 'ur-word' } });  // split.words, split.chars; split.revert() puts the HTML back
```

Differences from older versions that bite: it is `ease`, not `easing`; `onComplete`, not `complete`; eases are named `outCubic`, not `easeOutCubic`; there is no `anime({targets: …})` and no `anime.timeline()`. When a move ends, call `anime.utils.cleanInlineStyles(anim)` so no inline style is left behind. To add an export, edit `tools/anime/entry.js`, run `npm run build` there, and record the new size.

## Budgets

| Thing | Now | Limit |
|---|---|---|
| `base.css` | 22.0 KB (6.2 KB gzipped) | `base.css` + your family file ≤ 40 KB on any page, so about 18 KB for you |
| `site.js` | 31.9 KB (10.2 KB gzipped) | — |
| The intro (home page, first visit of a session only) | `intro-gate.js` 4.3 KB, `intro.css` 4.1 KB, `intro.js` 35.2 KB (10.8 KB gzipped) | — |
| `anime.v1.min.js` | 78.9 KB (29.5 KB gzipped) | — |
| Fonts | Anek Latin 103.8 KB, Besley 36.6 KB | Two families, two files. Add none |
| Page HTML | about 21–31 KB (6 KB gzipped), most of it the form | Home page under 1 MB in all |

## Rules from the brief that pages break most easily

- No prices: no rupee amount outside the form's budget bands. Every trip says "Price on request".
- No "GST" anywhere. No date before February 2027. No reviews, counts, awards or urgency.
- No photos exist. Use drawn illustration or `.ur-standin`. The founder photo and the policy texts are stand-ins and must look like it.
- The logo is used as the files are: never redraw it, recolour it or typeset the name as if it were the logo. Smallest size 120 px wide.
- Body text at least 16 px, targets at least 44 px, one `<h1>` per page, headings in order, decorative SVG `aria-hidden="true"`.

## Stays, owners and the founder's panel (added 24 Dec 2026)

Design and the founder's decisions: `design/STAYS-BACKEND-DESIGN.md`. Built: owner sign-up and dashboard, the founder's panel, the public stays pages. Not built: booking, payment, showing the address after a booking.

| Address | File | Who |
|---|---|---|
| `/stays/`, `/stays/{code}/` | `public_html/stays.php`, `stay.php`, `private_lib/pages/stays-public.php`, `stays.css`, `stays.js` | Anyone |
| `/partners/` | `public_html/partners.php` | Owners: what we offer, sign-up |
| `/partner/…` | `public_html/partner.php`, `private_lib/partner.php`, `private_lib/partner/*.php`, `partner.css` | A logged-in owner |
| `/ops/…` | `public_html/ops.php`, `private_lib/ops.php`, `private_lib/ops/*.php`, `ops.css`, `ops.js` | The founder only |

Shared by all three: `db/stays.sql` (tables), `private_lib/stays.php` (the price rule and the ONLY code public pages may use to read stays), `private_lib/auth.php` (logins, form tokens, the guess limiter).

Rules that must hold:

- Public pages never read the table `stay_private` and never print an owner's own room name, a vendor name or a room count. `tests/stays-pages.php` searches every public page for them.
- A stay is public only when: status `live`, visited within 12 months, a public title, a live room with a public name and a live price, and at least one photo.
- The traveller's price is `ur_stay_sell()`: the owner's price ÷ 0.90, up to the next ₹50, never above the owner's regular price. A proposal is live when approved, or 48 hours after it was made if nobody declined it. Change the numbers only in the constants at the top of `private_lib/stays.php`.
- Every form in `/partner/` and `/ops/` that changes something goes through `ur_auth_post_ok()`. Every owner query is limited by the `vendor_id` from `ur_auth_owner()`, through `ur_partner_own()`.
- Links in emails use the site's real address, never the Host header of the request (only PHP's local server does).
- Photos are re-encoded with GD before they are kept. No GD: the upload is refused.

Tests (the database name must contain "test"; it is emptied):

| Command (from `web/`) | Result on 24 Dec 2026 |
|---|---|
| `php tests/run.php` | 334 passed |
| `UR_TEST_DB='host=…;port=…;name=ur_test;user=…;pass=…' php tests/stays.php` | 64 passed |
| `UR_TEST_DB='…name=ur_test_partner…' php tests/partner.php` | 232 passed |
| `UR_TEST_DB='…name=ur_test_ops…' php tests/ops.php` | 282 passed (the real photo re-encode runs only where PHP has GD) |
| `UR_TEST_DB='…name=ur_test_public…' php tests/stays-pages.php` | 152 passed |
| `UR_TEST_DB='…' node tools/checks/partner/check.mjs` | 49 passed |
| `UR_TEST_DB='…' node tools/checks/ops/screens.mjs` | all passed |
| `BASE=… ROOT=… node tools/checks/stays/behaviour.mjs`, `frames.mjs` | 128 passed; 60 fps at CPU×4 |

Demo data for the preview: `php tools/dev/seed-stays.php` (refuses any database without "dev" or "test" in its name). The pictures `public_html/assets/stays/demo-*.jpg` and `e2e-*.jpg` are drawings for the preview. Never upload them.

## Bunny, the AI guide (`/plan-my-trip/`)

Off until `'bunny' => ['on' => true, 'key' => '...']` is in `private_config/config.php` (every setting is explained in `config.sample.php`). Off means: the page is a 404 and the home page does not mention it.

- **What it knows:** `private_data/bunny/*.md|txt|csv|json` (copy `_TEMPLATE.md`), `private_data/packages.json` and the live stays. `php tools/bunny-data.php` lists what is read and warns about phone numbers and supplier words. Anything in those files can be repeated to a visitor.
- **Code:** `private_lib/bunny.php` (rules, limits, price guard), `public_html/api/bunny.php`, `assets/js/bunny.js`, `assets/css/bunny.css`, pictures in `assets/img/bunny/`.
- **No key yet:** `php -S 127.0.0.1:3261 tools/dev/bunny-fake.php` pretends to be the AI. The local config points at it with `'url'`; delete that line when the real key goes in.
- **Tests:** `php tests/bunny.php`.
- WhatsApp numbers are checked for shape only, not by OTP.
