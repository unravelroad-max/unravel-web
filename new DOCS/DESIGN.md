# DESIGN.md — Unraveled Road design system

> **Version:** 1.0 · 23 Dec 2026 · Source of truth for colours, type, spacing, components
> and logo use. Every contrast ratio below was computed (WCAG 2.1 formula), not guessed.
> Brand vibe (adi, 22 Dec): **calm, soothing, offbeat, slow travel, premium, characterful.**

---

## 1. Visual idea in one line

A warm cream sky, layered muted-blue mountains, one blue road winding up toward an
orange sun — with a single **Kinetic Yellow** pop that says "go". Lots of air. Nothing shouts.

## 2. Colour

### 2.1 Palette

| Token | Hex | Role |
|---|---|---|
| `--ur-navy` | `#1A2D4E` | Primary ink: headings, body text, header, footer, outlines |
| `--ur-road` | `#2C86D2` | Brand road blue. **Decorative / large text ≥ 24 px only** |
| `--ur-road-deep` | `#1F64A3` | Links and blue text at any size |
| `--ur-yellow` | `#EBCC28` | Kinetic Yellow. Primary CTA fill, highlights, the vehicle. **Never as text on light** |
| `--ur-sun` | `#E89D24` | Sun orange. Badges, small accents, illustration. **Never as text on light** |
| `--ur-cream` | `#F8EFE2` | Page background ("warm cream sky") |
| `--ur-paper` | `#FFFCF7` | Cards, forms, sheets |
| `--ur-sand` | `#F3E6D3` | Alternate section band (navy text only) |
| `--ur-mist` | `#8FAFC9` | Far mountain layer, dividers on navy. Decorative |
| `--ur-ridge` | `#4F7398` | Near mountain layer. Decorative |
| `--ur-muted` | `#5B6B82` | Secondary text, captions, helper text (on cream/paper/white only) |
| `--ur-success` | `#2F6B4F` | Success text and icons |
| `--ur-error` | `#A3402A` | Error text, invalid field borders |
| `--ur-wa` | `#25D366` | WhatsApp glyph only, on navy |

Colours from the Round 27 logo redraw (road `#2C86D2`, yellow `#EBCC28`, navy `#1A2D4E`,
sun `#E89D24`); cream from the 22 Dec brand spec; the rest derived for UI and contrast.

### 2.2 Approved pairings (WCAG 2.1)

| Foreground on background | Ratio | Use |
|---|---|---|
| navy on cream | **12.06** | Body, headings ✅ |
| navy on paper | **13.42** | Body in cards ✅ |
| navy on sand | **11.16** | Section bands ✅ |
| cream/paper on navy | **12.06 / 13.42** | Header, footer, dark sections ✅ |
| navy on yellow | **8.63** | Primary button label ✅ |
| yellow on navy | **8.63** | Accent text on dark ✅ |
| navy on sun | **6.07** | Badge label ✅ |
| road-deep on cream / paper | **5.41 / 6.02** | Links ✅ |
| white on road-deep | **6.16** | Secondary filled button ✅ |
| muted on cream / paper | **4.76 / 5.30** | Helper text ✅ |
| success on cream | **5.53** | ✅ |
| error on cream | **5.55** | ✅ |
| WhatsApp green on navy | **6.92** | Glyph ✅ |

### 2.3 Forbidden pairings

| Pair | Ratio | Why |
|---|---|---|
| yellow on cream | 1.40 | Invisible |
| sun on cream | 1.99 | Invisible |
| road on cream (body size) | 3.38 | Fails AA for text < 24 px |
| white on road | 3.85 | Fails AA for button text — use road-deep |
| white on WhatsApp green | 1.98 | Fails — glyph goes on navy instead |
| muted on sand | 4.41 | Fails AA — use navy on sand |
| ridge on cream (text) | 4.35 | Decorative only |

### 2.4 Proportion
~70% cream/paper · ~20% navy · ~7% blues (road, mist, ridge) · ~3% yellow + sun.
If yellow covers more than one element per screen, it stops meaning "act here".

## 3. Typography

| Role | Family | Weights | Notes |
|---|---|---|---|
| Display (h1–h2, package titles) | **Fraunces** (serif, OFL) | 500, 600 | Soft, characterful, premium; continues the serif on the Coming Soon page. If the live page's serif differs, match it — continuity wins |
| Text (h3–body–UI) | **Inter** (OFL) | 400, 500, 600 | Readable at small sizes, Hindi names render fine in Latin |
| Wordmark | Poppins Medium, tracked caps | — | **Logo file only.** Never typeset the wordmark in live text |

Self-host woff2, Latin subset, `font-display: swap`; preload Fraunces 600 only.

### Type scale (mobile → desktop, `clamp`)

| Token | Size | Line height | Font |
|---|---|---|---|
| `--fs-hero` | clamp(2.25rem, 6vw, 4rem) | 1.05 | Fraunces 600 |
| `--fs-h1` | clamp(2rem, 4.5vw, 3rem) | 1.1 | Fraunces 600 |
| `--fs-h2` | clamp(1.5rem, 3vw, 2.25rem) | 1.15 | Fraunces 500 |
| `--fs-h3` | 1.25rem | 1.3 | Inter 600 |
| `--fs-body` | 1.0625rem (17 px) | 1.6 | Inter 400 |
| `--fs-small` | 0.875rem | 1.5 | Inter 400/500 |
| `--fs-eyebrow` | 0.8125rem, `letter-spacing: .12em`, uppercase | 1.4 | Inter 600 |

Body measure 60–72 characters. Never justify text. Never all-caps a sentence.

## 4. Space, shape, depth, motion

- **Spacing scale (px):** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96. Section padding:
  64 mobile / 96 desktop. Generous — calm is mostly whitespace.
- **Grid:** 4 columns mobile (16 px gutters, 20 px edges), 12 columns ≥ 1024 px, max
  content width 1200 px, reading width 720 px.
- **Radius:** 6 (inputs, chips) · 14 (cards, buttons) · 28 (sheets, hero media) · 999 (pills).
  The road is a curve; corners are soft, never sharp.
- **Elevation:** almost flat. Cards: `0 1px 2px rgba(26,45,78,.06), 0 8px 24px rgba(26,45,78,.06)`.
  Bottom sheet: `0 -8px 32px rgba(26,45,78,.12)`. No heavy drop shadows.
- **Motion:** slow and gentle. 200 ms for UI, 400–600 ms for reveals, `cubic-bezier(.2,.7,.2,1)`.
  One signature motion allowed: the road line drawing itself in the hero (SVG stroke).
  Respect `prefers-reduced-motion: reduce` — no motion at all then.
- **Breakpoints:** 360 (design base) · 640 · 1024 · 1280.

## 5. Components

### 5.1 Buttons
| Variant | Style | Use |
|---|---|---|
| **Primary** | yellow fill, navy label, radius 14, 48 px tall, Inter 600 | "Get my quote", "Join the waitlist". One per screen |
| **Secondary** | road-deep fill, white label | "Plan my custom trip" |
| **Ghost** | navy 1.5 px outline, navy label | "See the day-wise plan" |
| **WhatsApp** | navy pill, cream label "Chat on WhatsApp", `--ur-wa` glyph | Sticky (bottom-right, 56 px, label hides on scroll-down) and thank-you |

States: hover darkens fill 6%; focus = 3 px `--ur-road-deep` outline, 2 px offset (always
visible); disabled = 40% opacity + `aria-disabled`. Minimum target 44×44 px.

### 5.2 Package card
Photo (4:5 mobile, 3:2 desktop, radius 14, own/licensed only) → eyebrow (trip type ·
region) → Fraunces title with N/D → one-line promise → row of up to 3 chips → status badge
→ "View trip" ghost link. **No price anywhere.** Whole card is one link.

### 5.3 Badges (pill, Inter 600, 13 px)
| Badge | Colours | Text |
|---|---|---|
| Price | paper bg, navy 1 px border, navy text | "Price on request" |
| Departure | sun bg, navy text | "Departures from Feb 2027" |
| Waitlist | navy bg, yellow text | "Coming Feb–Mar 2027" |
| Verified Stay | success text + check icon on paper | "Verified Stay" — only when adi has personally checked it |

### 5.4 Chips (filters, form choices)
Radius 999, 40 px tall, navy 1 px border on paper. Selected = navy fill, cream text,
check icon. Used for audience entry (Couples · Small groups · Women-first), hub
(Jaipur · Delhi · On my own), budget bands, stay category.

### 5.5 Form fields
Label above (Inter 500, navy), 48 px input, paper bg, 1 px `#D9CBB5` border (decorative
— the label carries meaning), radius 6, focus 2 px road-deep. Helper text muted; error text
`--ur-error` with icon and the field's border in error colour. Errors say what to do:
"Enter a 10-digit mobile number" — not "Invalid input". WhatsApp field has a fixed
"+91" prefix and `inputmode="numeric"`.

### 5.6 Quote form sheet
Mobile: bottom sheet, max 90vh, drag handle, title "Get my quote — {package}". Desktop:
right-side panel 440 px. 2 steps max: (1) when, how many, from where; (2) budget, stay,
name, WhatsApp, consent. Progress shown as "1 of 2".

### 5.7 Trust block
Four tiles, icon + one line each: "One person on WhatsApp, reply within 1 hour" ·
"Stays we've checked ourselves" · "What's included, what's not, what extras cost — before
you pay" · "Pay only to our business account, with a numbered invoice". Plus founder face
+ name + one-sentence story.

### 5.8 Itinerary
Vertical road: a 2 px road-blue line with a node per day; day title in Inter 600, body
in Inter 400. Drive hours shown per day ("~4 hr drive"). Collapsible after day 2 on mobile.

### 5.9 Included / not included / likely extras
Three columns desktop, three stacked lists mobile; icons: check (success), cross (muted),
coin (sun). Extras listed by name without ₹ at Gate A ("Gondola tickets", "Lunches").

## 6. Logo usage

- **Two-tier system:** full badge (merch, stickers, banners) and **simplified submark**
  (navbar, favicon, app icon, mobile nav). The website uses the submark + a wordmark lockup.
- **Submark:** navy circle border, winding blue road, minimal yellow vehicle silhouette.
  Drop roof rack and ladder below 32 px.
- **Acceptance tests — reject the file if it fails:**
  1. Recognisable at **16 px** (favicon).
  2. Holds as **solid one colour** (black and white).
- Clear space = height of the vehicle on every side. Minimum wordmark width 120 px.
- Never redraw, recolour, stretch, add effects, or set the name in live text.
- **Do not let the vehicle read as a Suzuki Jimny** (round twin lamps, squared arches,
  clamshell bonnet). Use the Round 27 original overlander cues. Trademark risk.
- Before trademark filing: written copyright assignment from whoever drew the reference.

## 7. Imagery

- Own or licensed photos only, with `credit` and `license` recorded. No stock passed off
  as our trips. No photos of identifiable people without consent.
- Look: natural light, real scale, people seen from behind or mid-moment, misty ridges,
  roads, homestay interiors. Slightly warm grade. No heavy filters, no drone-everything.
- Every image: WebP, ≤ 200 KB, explicit width/height, meaningful `alt` ("Living root bridge
  at Nongriat in morning mist"), never "image".
- Illustrations: flat layered mountains in mist/ridge/navy with the road — reuse the logo
  language, don't invent a second style.

## 8. Voice and copy

| Do | Don't |
|---|---|
| "Price on request — we quote for your exact dates in 24 hours." | "Best price guaranteed!!" |
| "8–10 travellers. Slow days, local stays." | "Epic party trip with 40 people" |
| "Lunches aren't included — budget about this much." (when priced) | Hide exclusions in a PDF |
| "We reply 9 AM–9 PM, usually within the hour." | "24×7 support" (not true for one person) |
| "Departures from February 2027." | Fake countdowns, "only 2 seats left" without data |

Simple English, second person, short sentences. Hinglish allowed in Instagram and Bunny,
not in policy pages.

## 9. CSS tokens (paste into `site.css`)

```css
:root{
  --ur-navy:#1A2D4E; --ur-road:#2C86D2; --ur-road-deep:#1F64A3;
  --ur-yellow:#EBCC28; --ur-sun:#E89D24;
  --ur-cream:#F8EFE2; --ur-paper:#FFFCF7; --ur-sand:#F3E6D3;
  --ur-mist:#8FAFC9; --ur-ridge:#4F7398; --ur-muted:#5B6B82;
  --ur-success:#2F6B4F; --ur-error:#A3402A; --ur-wa:#25D366; --ur-line:#D9CBB5;

  --font-display:"Fraunces", Georgia, "Times New Roman", serif;
  --font-text:"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;

  --fs-hero:clamp(2.25rem,6vw,4rem); --fs-h1:clamp(2rem,4.5vw,3rem);
  --fs-h2:clamp(1.5rem,3vw,2.25rem); --fs-h3:1.25rem;
  --fs-body:1.0625rem; --fs-small:.875rem; --fs-eyebrow:.8125rem;

  --s-1:4px; --s-2:8px; --s-3:12px; --s-4:16px; --s-5:24px;
  --s-6:32px; --s-7:48px; --s-8:64px; --s-9:96px;

  --r-sm:6px; --r-md:14px; --r-lg:28px; --r-pill:999px;
  --shadow-card:0 1px 2px rgba(26,45,78,.06),0 8px 24px rgba(26,45,78,.06);
  --shadow-sheet:0 -8px 32px rgba(26,45,78,.12);
  --ease:cubic-bezier(.2,.7,.2,1); --t-fast:200ms; --t-slow:500ms;
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
body{background:var(--ur-cream);color:var(--ur-navy);font:400 var(--fs-body)/1.6 var(--font-text)}
a{color:var(--ur-road-deep)}
:focus-visible{outline:3px solid var(--ur-road-deep);outline-offset:2px}
```
