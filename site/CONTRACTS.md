# Contracts: the shared code

**Status, 2026-12-19.** The page is integrated and carries the "valley bill" design with its light neo-brutalist layer (`../docs/REDESIGN.md`, section 15 for the layer; colours and contrast numbers in `../docs/PALETTE.md`). This file describes the shared code as it is now. The earlier dark design with a yellow accent is gone: nothing here, and nothing in the code outside `src/components/loader/`, belongs to it.

## Where things are

| Part | Files |
|---|---|
| Tokens and component classes | `src/app/globals.css`, mapped to Tailwind names in `tailwind.config.ts` |
| Primitives | `src/components/ui/Button.tsx`, `Icon.tsx` |
| Intro | `src/components/loader/` (entry: `Loader.tsx`). Keeps its own dark colours. Not restyled. |
| Top bar, pop-up, hero | `src/components/TopBar.tsx`, `OnboardingDialog.tsx`, `Hero.tsx`, `HeroBudget.tsx` |
| Trips | `src/components/trips/` (entry: `TripsSection.tsx`; the ticket is `TripCard.tsx`) |
| Other sections | `src/components/EarnStrip.tsx`, `MeetUps.tsx`, `Trust.tsx`, `Footer.tsx`, `FloatingWhatsApp.tsx` |
| Call-back | `src/components/CallbackDialog.tsx`, `src/app/api/callback/` (`route.ts`, and `validate.ts`, which the form and the route share) |

Components are prop-less: `page.tsx` renders them as they are. Keep each export name.

## Commands

Run in `site/`. Node is in `~/.local/bin`.

```bash
npx tsc --noEmit
npm test           # vitest, files named *.test.ts
npm run lint
npm run build
```

All four pass. Leave them passing.

When more than one person builds in this folder at the same time, give each build its own output folder and port, for example `NEXT_DIST_DIR=.next-a npm run build` and `NEXT_DIST_DIR=.next-a npm run dev -- -p 3001`. Two builds writing to the same `.next` break each other. A build with `NEXT_DIST_DIR` set adds that folder's `types` path to `tsconfig.json`; if `tsc` reports an error inside a `.next*/types/` folder, that folder is stale: build again and re-check.

## Design tokens

Light only. No dark theme, no toggle. Every colour, radius, outline width and shadow is a CSS custom property in `globals.css`. **No colour value in a component.** No opacity modifier on these colours: use the muted token.

Colours, about 60:30:10 blue, beige and one loud colour:

| Role | Token | Value | Tailwind | Use |
|---|---|---|---|---|
| Page | `--ground` | `#c0d9f3` | `bg-ground` | The sky-blue page |
| Card head | `--ground-alt` | `#e7f1fc` | `bg-ground-alt` | The top of a ticket, hover on the page |
| Beige | `--surface` | `#f6ecd5` | `bg-surface` | Wherever a number is worked out or typed in: panels, the bill, dialogs |
| Beige, pressed | `--surface-sunken` | `#ecdec2` | `bg-surface-sunken` | Hover and the chosen option on beige |
| Deep blue | `--deep`, `--deep-alt` | `#214375`, `#345684` | `bg-deep`, `bg-deep-alt` | Top bar and footer; the switch's track |
| Text | `--ground-ink`, `--surface-ink` | `#203b6e` | `text-ink` | Text, outlines and hard shadows. Never black. |
| Text on deep | `--deep-ink` | `#f9efdb` | `text-ink` inside `.on-deep` | |
| Accent | `--accent` (+ `-hover`, `-pressed`) | `#f97322` | `bg-accent`, `hover:bg-accent-hover`, `active:bg-accent-pressed` | Filled shapes only: the primary button, the ₹0 tag, the slider thumb, the floating button. Never text, a border or a line. |
| Text on accent | `--accent-ink` | `#091938` | `text-accent-ink` | |
| Error | `--danger` | `#a0163e` | `text-danger`, `border-danger` | Errors only |
| Success | `--success` | `#006548` | `text-success` | The sent message |
| Scrim | `--scrim` | `#21437566` | | Behind a dialog: the deep blue at 40% |

Yellow appears only on the car in the intro. `asphalt-900` and `marking` in the Tailwind config are for `src/components/loader/` only.

Context aliases. Components use these names, and the class on an ancestor decides what they mean:

| Alias | Tailwind | Meaning |
|---|---|---|
| `--ink`, `--ink-muted` | `text-ink`, `text-ink-muted` | Text and secondary text |
| `--edge` | `border-edge` | The outline. It is the context's ink. |
| `--line` | `border-line` | A decorative 1 px rule |
| `--hover` | `bg-hover` | Hover fill |
| `--ring` | | Focus ring colour |
| `--lane`, `--lane-alpha` | | The dashed divider |

| Context class | Where |
|---|---|
| `on-ground` | The page (set once in `page.tsx`) |
| `on-ground-alt` | The pale-blue top of a ticket |
| `on-surface` | Anything beige. `.panel` and `.ur-dialog` carry it themselves. |
| `on-deep` | Top bar, footer, the skip link |

Shape, the neo-brutalist layer:

| Token | Value | Tailwind | Use |
|---|---|---|---|
| `--border-control` | 2 px | `border-control` | THE outline, with `border-ink` or `border-edge` |
| `--radius-card` | 6 px | `rounded-card` | Tickets, panels, dialogs, the switch track |
| `--radius-control` | 4 px | `rounded-control` | Buttons, fields, option rows, chips, the switch block |
| `--shadow-card` | `4px 4px 0` ink | `shadow-card` | Tickets, panels |
| `--shadow-float` | `6px 6px 0` ink | `shadow-float` | Dialogs |
| `--shadow-control` | `3px 3px 0` ink | `shadow-control` | The primary button, option rows, the floating button, the headline tag |
| `--press` | 3 px | `active:translate-x-[var(--press)] active:translate-y-[var(--press)]` | How far a pressed block moves |
| `--ring-width`, `--ring-offset` | 3 px, 3 px | | The focus ring |

Type scale (`text-display`, `text-section`, `text-title`, `text-figure`, `text-price`, `text-amount`, `text-lead`), spacing (`--gutter`, `--section-gap`, `--split-gap`, `--grid-gap`, `--bar-h`) and motion (`duration-micro` 120 ms, `duration-short` 200 ms, `duration-long` 300 ms, `ease-out`) are tokens too; the comments in `globals.css` give each size.

Fonts, loaded with `next/font`:

- `font-display`: Barlow Condensed 600/700. Headings, numbers, buttons.
- `font-sans`: Barlow 400/600. Body. This is the default; `font-medium` (500) is not loaded, use `font-semibold`.
- Sentence case everywhere. No capitals with letter-spacing.

Three custom variants in `tailwind.config.ts`:

| Variant | Matches | Used for |
|---|---|---|
| `bar:` | 1024 px and up, and at least 60em wide | The one-row top bar. Use it instead of `lg:` in `TopBar.tsx`. |
| `tight:` | Under 20em wide: a phone with its text size raised | The switch as two rows of two; the pop-up's wrapping rows |
| `short:` | A phone on its side (height 480 px or less) | The shorter top bar |

## The neo-brutalist rules

1. **Outline.** 2 px, in the context's ink, round every card, panel, dialog, button, field and the ₹0 tag. One width everywhere, so a border never changes width between states. Never black.
2. **Hard shadow.** An offset down and right with no blur, in the same ink: 4 px on tickets and panels, 6 px on dialogs, 3 px on the primary button, option rows, the floating button and the headline tag (2 px on the slider thumb). Nothing else has a shadow. No soft shadow anywhere.
3. **Corners.** 6 px on cards, panels and dialogs; 4 px on controls. Only the floating button and the ticket's two notches are round.
4. **Press.** A pressed block moves 3 px into its shadow and the shadow goes: `transform` and `box-shadow` only, never layout. The quiet button has no shadow and nudges 1 px down. Hover changes colour only: no lift.
5. **Focus.** One style, set once on `:focus-visible`: a 3 px ring, 3 px clear of the outline, in the context's ink. A focused block lies flat (`focus-visible:shadow-none`). Do not remove outlines. Where the real control is visually hidden (the switch's radios, the call-back time chips) or the ring would crowd its neighbours (the slider), the ring is drawn on the visible part instead.
6. **One sticker.** The ₹0 tag in the hero headline is tilted 3 degrees and has a hard shadow (`tag-zero tag-zero-sticker`). It is the only tilted thing on the site. No sticker that carries no fact.
7. **No bento grid.** No mosaic of unequal tiles. Trips are equal columns of the identical ticket; every other section is one column, or a heading beside one list.
8. **The dashed line is the only divider.** `.lane`, and the line `.section` draws on each section boundary. No dashed line after the last row of a list.
9. Also avoid: a label above a heading, numbered sections, cards inside cards, a coloured stripe down one side of a box, icons in coloured circles, gradients as decoration, a hover lift, emoji as icons.

## Component classes (`globals.css`)

| Class | What it is |
|---|---|
| `container-road` | Page width (max 72rem) and side padding. Wrap every section's content in it. |
| `section` | Vertical padding for a `<section>`, and a dashed lane line on the boundary with the section before it. The scroll offset for the sticky bar is `scroll-padding-top` on `html`. |
| `lane` | The dashed divider, 2 px tall. Give it `aria-hidden="true"`. |
| `panel` | The beige surface: outline, 6 px corners, 4 px hard shadow. Add your own padding. Never inside another panel or a ticket. |
| `h-display`, `h-section`, `h-title` | `<h1>`, section heading, card title |
| `label` | A field label or a short note above a value. 14 px, sentence case. |
| `price` | Rupee amounts: display face, tabular figures. Add a size, e.g. `price text-price`. |
| `muted` | Secondary text |
| `tag-zero` | The orange ₹0 tag, outlined. It takes the size of the text it sits in. Add `tag-zero-row` at the end of a bill row, `tag-zero-sticker` for the one in the headline. |
| `field` | Text input or select: 48 px tall, 16 px text, outlined. A `select.field` draws its own arrow. Set `aria-invalid="true"` for the crimson border. |
| `budget-range` | The budget slider: a 44 px hit area, an outlined track that fills with the ink, an orange square thumb with a 2 px hard shadow. |
| `ur-dialog` | Look for a native `<dialog>`: beige, outlined, 6 px hard shadow, scrolls inside itself, deep-blue scrim. |

Also global: CSS transitions and animations are switched off for `prefers-reduced-motion`.

Layers: top bar `z-30`, floating WhatsApp `z-40`, intro `z-50`. Dialogs use native `<dialog>` and need no z-index.

## Primitives (`src/components/ui/`)

```tsx
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
```

`Milestone` and `RoadSpine` no longer exist. A section heading is a plain `<h2 className="h-section">`; there are no section numbers and no line down the page.

**Button**

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `'primary' \| 'secondary'` | `'primary'` | Primary is the orange block. One primary per view. Secondary is the quiet outline. |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 44 px (top bar only), 48 px and 52 px tall. |
| `href` | `string` | none | With `href` it renders an `<a>` and takes anchor props. `target="_blank"` gets a safe `rel`. |
| `className` | `string` | `''` | Appended, e.g. `w-full`. |
| rest | button or anchor props | | Without `href` it is `<button type="button">`; pass `type="submit"` in forms. |

The two recipes:

| Variant | At rest | Hover | Pressed | Focused | Disabled or `aria-disabled` |
|---|---|---|---|---|---|
| primary | Orange fill, dark text, 2 px ink outline, 3 px hard shadow | Darker orange | Moves 3 px into the shadow, shadow gone | Ring, lies flat | 55% opacity, flat, no press |
| secondary | No fill, 2 px outline and text in the context's ink, no shadow | `bg-hover` | 1 px down | Ring | 55% opacity, no press |

Secondary takes its colours from the nearest context class, so it works on the page, on beige and on the deep bar.

```tsx
<Button size="lg" href={whatsappLink({ travellerType, cityId, budget })} target="_blank">
  <Icon name="whatsapp" /> Plan on WhatsApp
</Button>
<Button variant="secondary" onClick={() => openCallback()}><Icon name="phone" /> Call me back</Button>
```

An option row that is not a `Button` (the pop-up's choices) follows the primary's press and focus with its own fill: outline, `shadow-control`, moves into the shadow when pressed, and the chosen one stays pressed.

Section ids are fixed: `how-we-earn`, `trips`, `meet-ups`, `trust`. The hero has none; it holds the `<h1>` (`hero-title`).

**Icon**

| Prop | Type | Default | Notes |
|---|---|---|---|
| `name` | `IconName` | required | `whatsapp`, `phone`, `cab`, `bed`, `food`, `hike`, `check`, `close`, `alert`, `user`, `users`, `briefcase`, `pin` |
| `size` | `number` | `20` | Pixels. |
| `title` | `string` | none | Only for an icon with no text beside it. Without it the icon is hidden from screen readers. |
| `className` | `string` | | Colour comes from the text colour. |

No emoji as icons, and no icon in a coloured circle. If you need an icon that is not here, draw it inline (24x24, 2 px round stroke, `currentColor`).

## Types and data

```ts
import type { TravellerType, TravellerFilter, City, CostLine, TravelLeg, Trip, MeetUp } from '@/lib/types';
// TravellerFilter = 'all' | TravellerType

import { cities, DEFAULT_CITY_ID, cityName } from '@/data/cities'; // cityName(cityId: string): string
import { trips } from '@/data/trips';       // Trip[]: 12 dummy trips, 4 per type
import { meetups } from '@/data/meetups';   // MeetUp[]: 3 dummy route meet-ups; from/to are ISO dates
```

Every trip has `Stay`, `Food`, `Activities` lines in that order and a `travel` entry for all five cities (`delhi`, `chandigarh`, `mumbai`, `bengaluru`, `jaipur`). The card's "Travel" line is `trip.travel[cityId]` (it has `amount`, `partnerEarning`, `mode`).

## Pricing (`src/lib/pricing.ts`)

```ts
tripTotal(trip: Trip, cityId: string): number    // lines + travel from that city, per person
tripEarning(trip: Trip, cityId: string): number  // partner earnings on lines + travel
filterTrips(trips: Trip[], filter: { type: TravellerFilter; cityId: string; budget: number }): Trip[]
formatINR(n: number): string                     // 100000 -> "₹1,00,000"
```

- `filterTrips` keeps a trip whose total equals the budget, keeps data order, and skips trips with no travel from that city.
- `tripTotal` and `tripEarning` throw for a city the trip has no travel from. With the shared prefs this cannot happen.
- Never add up or format money yourself. "We earn ₹X from partners" is `formatINR(tripEarning(trip, cityId))`. "You pay us ₹0" is `formatINR(0)`.

## Site constants (`src/lib/site.ts`)

```ts
SITE.name        // 'Unraveled Road'
SITE.domain      // 'unraveledroad.com'
SITE.cabCompany  // '[Cab company name]'  PLACEHOLDER: show it as it is
TRAVELLER_LABEL: Record<TravellerFilter, string>   // All / Solo / Couple / Corporate
perPerson(type: TravellerFilter): 'per person' | 'per head'   // 'per head' for corporate
```

## Preferences (`src/lib/prefs.tsx`), client components only

```ts
import { usePrefs, BUDGET_MIN, BUDGET_MAX, BUDGET_STEP } from '@/lib/prefs';
// BUDGET_MIN = 5000, BUDGET_MAX = 100000, BUDGET_STEP = 1000

const {
  travellerType,     // 'all' | 'solo' | 'couple' | 'corporate'   (default 'all')
  cityId,            // string, always a valid city id            (default 'delhi')
  budget,            // number, rupees per person, door to door   (default 100000)
  setTravellerType,  // (type: TravellerFilter) => void
  setCityId,         // (cityId: string) => void
  setBudget,         // (budget: number) => void   snaps to the step and range
  hasOnboarded,      // boolean
  setOnboarded,      // (value?: boolean) => void  default true
  ready,             // boolean: false on the server and first client render
} = usePrefs();
```

- The provider is already in `layout.tsx`. Any component that calls `usePrefs()` needs `'use client'`.
- State is mirrored to the URL (`?for=solo&from=delhi&budget=25000`) with `history.replaceState` and saved in `localStorage` under `ur:prefs`, 250 ms after the last change. You do not touch the URL or storage yourself.
- The URL wins over saved values. Invalid values are ignored. While all three values are at their defaults the URL has no query.
- The server and the first client render always use the defaults, then the real values arrive. This avoids hydration errors. Use `ready` only if a flash of defaults matters to you. Never read `window`, `localStorage` or the URL during render.
- Bind the slider straight to `budget` and `setBudget`. It is safe to call on every `input` event.

## Dialogs and the intro (`src/lib/ui.tsx`), client components only

```ts
import { useUI } from '@/lib/ui';

const {
  callbackOpen,     // boolean
  callbackTrip,     // Trip | null: the trip the call-back is about
  openCallback,     // (trip?: Trip) => void   use onClick={() => openCallback()} or openCallback(trip)
  closeCallback,    // () => void
  onboardingOpen,   // boolean
  openOnboarding,   // () => void              the "Personalise" control calls this
  closeOnboarding,  // () => void              also sets hasOnboarded to true
  introDone,        // boolean
  finishIntro,      // () => void
} = useUI();
```

How the first visit is wired:

1. **`Loader` must call `finishIntro()`** when the intro ends, when it is skipped, and when it decides not to play (reduced motion, or already played this session). If it never calls it, the onboarding pop-up never opens.
2. Before the app has loaded, the intro's inline script (in `Loader.tsx`) is in charge: it ends the intro on Skip or a tap, and by itself after 4 s, so scripts that are slow or never arrive leave the readable page and not a dark screen. The app then finds the intro already over and goes straight to the page.
3. The provider then sets `onboardingOpen` by itself, once, if `hasOnboarded` is false.
4. `OnboardingDialog` shows when `onboardingOpen` is true. On a first visit it waits 400 ms after the intro before it opens, so the page is seen first; from "Personalise" it opens at once. It calls `closeOnboarding()` on finish and on every way of closing. Closing counts as onboarded, so it does not come back.
5. `CallbackDialog` shows when `callbackOpen` is true. Everyone else only calls `openCallback()`.

Both dialogs: use a native `<dialog className="ur-dialog">`, open it with `showModal()` in an effect when the flag turns true, and call the close function from the dialog's `onClose` so Escape and the close button behave the same. Give it a visible close button (`<Icon name="close" title="Close" />`). The scrim is the deep blue at 40%, so the page stays readable behind it.

## WhatsApp (`src/lib/whatsapp.ts`)

```ts
import { whatsappLink, WHATSAPP_NUMBER, WHATSAPP_IS_PLACEHOLDER } from '@/lib/whatsapp';

whatsappLink({ travellerType, cityId, budget, trip?, note? }): string
// https://wa.me/<number>?text=<prefilled message with trip, traveller type, city, budget>
// with no number set: https://wa.me/?text=...
// note: one extra last line, e.g. the meet-up being asked about
```

The number comes from `NEXT_PUBLIC_WHATSAPP_NUMBER`. If it is unset there is no stand-in number: `WHATSAPP_NUMBER` is `''`, every link is `https://wa.me/?text=...` (WhatsApp then asks the person to choose a contact) and `WHATSAPP_IS_PLACEHOLDER` is true. Open links with `target="_blank"`.

## Call-back (`src/app/api/callback/`)

`POST /api/callback` validates the name, the phone and the preferred time with `validate.ts`, the same validator the form uses, and forwards the request to `CALLBACK_WEBHOOK_URL`. It answers 503 if the variable is missing, and the form then says the request was not sent. Never show success unless the webhook accepted it.

The request also carries `context: { travellerType, cityId, budget }`, the visitor's choices on the page. The server validates each one and drops a value it does not know; a bad context never loses the lead.

## Motion

`framer-motion` is installed. `providers.tsx` wraps the app in `MotionConfig` with `reducedMotion="user"` and a default transition of 0.2 s ease-out. Keep UI motion between 120 and 300 ms, with a purpose. The intro is the only decorative animation. Nothing moves in a strip, and cards do not lift on hover.

## Notes for each part

**Intro**
- A fixed, full-screen layer at `z-50`, 4.8 s. Skippable by tap, Skip and Escape. Plays once per browser session (`sessionStorage`, key `ur:intro`). Does not play for `prefers-reduced-motion`. It keeps its own dark colours.
- It calls `finishIntro()` on every path (see above).

**Top bar, pop-up, hero**
- Top bar: `sticky`, `z-30`, on the deep blue. Wordmark, the switch bound to `travellerType` (a radio group; the beige block slides to the chosen option), "Personalise" (calls `openOnboarding()`) and "Call me back". On a phone the wordmark row scrolls away and only the switch row stays stuck; each option is 44 px tall. When row one does not fit, the wordmark takes two lines inside its own height first, and only then does the row wrap. Under 20em (a phone with its text enlarged) the switch is two rows of two, button labels may wrap, and the bar scrolls away with the page instead of staying stuck. On desktop the switch comes before the actions in the Tab order, as it does on screen.
- Hero keeps the `<h1>` "Door to door trips. You pay us ₹0." with the tilted tag. The supporting line changes for corporate. The city select and the budget slider sit in one beige panel, bound to prefs, with the live value through `formatINR`.
- "Plan on WhatsApp" is the primary button. "Call me back" is secondary.

**Trips**
- `filterTrips(trips, { type: travellerType, cityId, budget })`, then the count line, the grid and the empty state with a nudge to raise the budget.
- The status line ("12 trips fit your budget") holds its text for 400 ms after the last slider movement, so a screen reader hears one count and not every step. It also carries visually hidden text naming the traveller type and the city, so a change that leaves the count the same is still announced.
- Every trip is the identical ticket: the trip and its total on the pale-blue top, a perforation with two notches, then the beige bill (Travel, Stay, Food, Activities) that ends in "You pay us" with the ₹0 tag and "We earn from partners" with `formatINR(tripEarning(trip, cityId))`. Then the WhatsApp button (`whatsappLink({ ..., trip })`) and the call-back button (`openCallback(trip)`), side by side from 360 px.
- Cards in one list are one height. In narrow columns the "per person" caption sits on its own line under the total.
- Corporate cards say "per head": use `perPerson(trip.type)`.
- Cards re-flow when the filter changes (framer-motion `layout` and `AnimatePresence`).

**How we earn, meet-ups, trust, footer, floating WhatsApp**
- `MeetUps` returns `null` when `travellerType` is `couple` or `corporate`. It keeps the line "Own room always. Sharing a stay only if you choose."
- `Trust` uses `SITE.cabCompany`.
- `FloatingWhatsApp`: `fixed bottom-4 right-4 z-40`, 56 px, round, links to `whatsappLink` with the current prefs. It sits in an `<aside aria-label="WhatsApp">` in `page.tsx`. Below 1280 px it is hidden (opacity and visibility, so it takes no tap and no focus) while the hero, How we earn, Trips or Meet-ups is in view: those have their own WhatsApp button or show amounts it would cover. From 1280 px it stands in the page margin and is always shown. The footer keeps bottom padding, and from 640 px its links stand clear on the right, so the button never covers them.

## Placeholders still in the code

| Where | Placeholder | Needs from the founder |
|---|---|---|
| `src/lib/whatsapp.ts` | `WHATSAPP_NUMBER` is empty until `NEXT_PUBLIC_WHATSAPP_NUMBER` is set; links carry no number | The real WhatsApp number |
| `src/lib/site.ts` | `SITE.cabCompany = '[Cab company name]'` | The cab company's name |
| `src/data/cities.ts` | Five departure cities | The real city list |
| `src/data/trips.ts` | 12 dummy trips, prices and partner rates | Real trips and partner prices |
| `src/data/meetups.ts` | 3 dummy meet-ups | Real routes (later phase) |
| `.env.example` | `CALLBACK_WEBHOOK_URL` empty | Where call-back leads should go |
| `src/components/trips/TripsSection.tsx` | The line "Sample trips and prices. Not real offers yet." | Remove when real trips land |
| `src/components/MeetUps.tsx` | The line "Sample routes for now. Ask us which routes are open." | Remove when real routes land |
| `src/components/Hero.tsx`, `FloatingWhatsApp.tsx` | The "WhatsApp number not set yet" line, the "(number not set yet)" label and the dashed ring inside the floating button, shown while the WhatsApp number is unset | Goes by itself once `NEXT_PUBLIC_WHATSAPP_NUMBER` is set |
