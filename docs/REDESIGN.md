# Redesign spec: "Valley bill"

Status: design decided on 2026-12-19. Not applied to the code yet. This is the spec two front-end developers build from.

It replaces the "highway signage" design system (the `Design system` section and rule 13 of `CLAUDE.md`, and the design direction in `docs/design.md`). Everything else in `CLAUDE.md` still holds: the ₹0 promise, totals from data, placeholders marked, mobile first.

| Read this | For |
|---|---|
| Sections 1 and 2 | What was decided and why |
| Section 3 | Tokens to paste, and the Tailwind mapping |
| Sections 4 and 5 | Every section at 390 px and 1440 px, and every state |
| Sections 6 and 7 | What must not change, and three functional fixes that ride along |
| Section 8 | What the build must pass |
| Sections 9 and 10 | What happens to each review finding, and every line of copy that changes |
| Section 11 | The text that replaces `CLAUDE.md`'s design section |
| Section 12 | Who edits which file |
| Sections 13 and 14 | Where the two skills were overridden, and what is not verified |

Companion files: `docs/PALETTE.md` (the colours, with every contrast number) and the preview at `.superpowers/brainstorm/2637402-1797662431/content/redesign-preview-v2.html`.

---

## 1. The read and the picks

### 1.1 Founder decisions this is built on

1. Use Hallmark and Impeccable. Calmer, less contrast. Test for phones with Lighthouse.
2. Blue and beige are the two main colours, plus one loud colour, at 60:30:10. Yellow only on the car in the loader.
3. Unchanged: the loader; the closeable pop-up (who, city, budget); the All / Solo / Couple / Corporate switch that changes the whole page; the budget slider that responds at once; a door-to-door price per person on every trip with its breakdown, "You pay us ₹0" and "We earn ₹X from partners"; solo travellers meet on the route and keep their own room; ID verification; "Call me back" and WhatsApp as the two actions.

What "too much contrast" was taken to mean: the first proposal put light sand cards on a near-black navy page (a lightness gap of 0.642) with a saturated orange on top. This design keeps the gap between the page and anything on it at 0.070, and tells surfaces apart by warmth, a soft shadow and a dashed line.

### 1.2 The read (Hallmark, four lines)

1. **What it is for.** Indian travellers on phones, many on tight budgets, deciding whether to message a company they have not heard of. The one action is "Plan on WhatsApp"; "Call me back" is the second.
2. **What works and stays.** The headline that says the product and the ₹0 promise in one read. A breakdown that adds up to the total. The switch and the slider that change the page at once. Honest empty and not-sent states. The loader.
3. **What reads as generated.** A near-black page with one neon accent. Tracked capitals on every label and button (gate 67, eight places). Numbered "KM" stones doing the job of headings, at 16 px under a 68 px headline (54, 78). Three equal tiles in Trust (3). A hero that ends at 543 px of a 900 px screen (44c).
4. **What is broken.** No `overflow-x: clip` on `html` and `body` (34). An icon with no text alternative (33, `Icon.tsx:76`). Seventeen colour values written outside the tokens (48). No pressed state anywhere (26b). The "not sent" box can land off-screen. Shift+Tab hides the focused control under the sticky bar. Focus is lost after "Show my trips".

### 1.3 The picks (Hallmark)

**Hallmark · v2.0.0**

- **Redesign** · full · 1 page (`/`)
- **Before** · Floor 29 FAIL · Reflex 5 · 2 WARN, recorded on 2026-12-19 in `.hallmark/before.txt` · a near-black signage page with one neon yellow; the headline, the breakdown that adds up and the live filter are clear and stay
- **Keeps** · all 26 links, 11 fields and 22 handlers on record in `.hallmark/before.json` · every id, form field name and URL parameter · every price, fact and label meaning · the loader, untouched
- **Files** · edit: `site/tailwind.config.ts`, `site/src/app/globals.css`, `layout.tsx`, `page.tsx`, `icon.svg`, `components/ui/Button.tsx`, `ui/Icon.tsx`, `TopBar.tsx`, `Hero.tsx`, `HeroBudget.tsx`, `HeroBudget.module.css`, `OnboardingDialog.tsx`, `EarnStrip.tsx`, `FloatingWhatsApp.tsx`, `trips/TripsSection.tsx`, `trips/TripCard.tsx`, `MeetUps.tsx`, `Trust.tsx`, `Footer.tsx`, `CallbackDialog.tsx`, `site/CONTRACTS.md` · create: none · delete: `components/ui/Milestone.tsx`, `components/ui/RoadSpine.tsx`
- **Shape** · kept: the founder's sequence (hero, how we earn, trips, meet-ups, trust, footer) in a new composition · genre editorial · job: message us, with the action in the hero, on every trip and floating
- **Theme** · `brand`: the founder's blue, beige and one loud colour. The dealt themes (Manifesto, Garden, Sport) were set aside: none is blue and beige, and Sport's accent is yellow-green · Valley: sky-blue paper, a beige bill, kit-bag orange, Barlow Condensed over Barlow, 14 px corners, a soft shadow
- **Chrome** · nav: a deep-blue bar with the wordmark, the traveller switch and one quiet action · footer: deep blue, the wordmark over one sentence, three links
- **Hero** · Counter: the headline on the left, the working budget panel on the right; stacked on a phone
- **Signature** · the zero bill: every trip is a ticket whose beige stub is a bill that ends in "You pay us" and an orange ₹0 tag. The same tag sits in the headline.
- **Sections** · Hero (the budget panel) · How we earn (a three-line bill) · Trips (tickets) · Meet-ups (dated rows) · Trust (three ruled reasons) · Footer
- **Material** · real: the ₹0 promise, the 5–10% margin, door-to-door totals, the cost lines · sample, and marked so on the page: trips, prices, meet-ups, the WhatsApp number, the cab company name · pictures: none; the loader's scene is the only image · absent: photos, reviews, logos, counts
- **Sweep** · preview only so far: 0 FAIL, 0 Reflex, 1 WARN, 1 note on the standalone copy (both because a specimen sheet is not a page). The site sweep runs after the build (section 8).

### 1.4 Impeccable record

- Mode: Persuade (a public page whose job is one message to the company).
- Concept seed: none. The launcher that rolls it was not run (it calls an outside service), so the skill's "launcher unavailable" path was followed and the project's own files were read instead.
- Scene sentence: a budget traveller on an inexpensive Android phone, outdoors or in transit, in daylight, comparing prices. That scene asks for a light page.
- Colour strategy: Committed. Blue carries the page; beige is the second surface; one accent.

---

## 2. Direction and signature

**Direction.** The loader ends in a snow valley under a blue sky. The page is that valley in daylight: a light sky-blue page, snow-pale trip cards, deep blue for text and for the bars at the top and bottom. It is calm because nothing on the page is much darker or lighter than the page itself.

**Signature: the zero bill.** Every trip is a ticket. The top is the trip and its one total. Below a perforation is a beige bill: four lines that add up, a rule, then "You pay us" with an orange ₹0 tag, and "We earn from partners" with the exact rupees. The tag is the only loud thing on the card, and the same tag sits in the headline. A traveller should remember "the site where every trip came with a bill that said I pay them zero".

**How it connects to the loader.** Sky blue is the loader's sky. The pale card heads are its snow. The orange is the duffel on the car's roof rack. The dashed line is its road. The yellow car stays in the loader.

### 2.1 The road idea: what is kept, changed and dropped

The road (the dashed centre line, the milestone stones, the all-caps signage type) was the first builder's idea, not the founder's. Judged on merit:

| Part | Decision | Why |
|---|---|---|
| Dashed line | **Kept, moved.** It becomes the one divider on the site: the perforation on a ticket, the line between sections, the line between rows in a list and inside the budget panel. | It was the best part of the idea and it is what the loader's road looks like. Running down the page behind text it was invisible (7 to 9% opacity) or looked like a fault. |
| Milestone stones with "01 KM" | **Dropped.** Sections get a real heading at section size. | A small label above a heading, a section number and tracked capitals are each named by both skills as marks of a generated page (Hallmark 54, 67; Impeccable's bans). The stones also made section headings 16 px under a 68 px headline. The yellow cap cannot stay under the founder's colour rule. |
| All-caps signage type | **Dropped.** Sentence case everywhere. | Capitals at 14 to 18 px with letter-spacing are harder to read on a small phone and are the largest single source of "harsh" after colour. The condensed face stays, so numbers and headings keep their character. |
| Full-height centre line (`RoadSpine`) | **Dropped.** | See the first row. |
| White "plate" tags (SOLO, CABS, ID CHECK) | **Dropped.** The trip type is plain words in the card's first line. | Decorative labels; the white plate was the highest-contrast object on the old card. |
| Yellow side stripe on the "You pay us" band | **Dropped.** The orange tag does that job. | A coloured stripe down one side of a box is a named reflex in both skills. |

### 2.2 Photos

The founder supplied none, and none are used. No stand-in images were made or downloaded. The page is built from type and numbers, which also keeps it fast on a phone.

If the founder supplies photos later, these are the two places they would earn their weight, in this order:

1. **Trust section.** One real photo of the group's own cab, and one of the team. This is proof, which words cannot give. About 640 px wide, AVIF or WebP, under 40 KB each.
2. **Trip cards**, once the trips are real. One photo per trip at the top of the ticket, 16:9, about 640 px wide, under 40 KB, lazy-loaded below the first row.

Not recommended: a photo behind the headline. It would be the largest element on a phone's first screen and would cost the speed targets.

---

## 3. Tokens

### 3.1 CSS custom properties

Paste into `site/src/app/globals.css`, after the stamp lines in section 8.3 and outside any `@layer`. Colours are the Valley palette; `docs/PALETTE.md` has the contrast of every pair.

```css
:root {
  /* ---- colour roles: A. Valley (recommended) ---- */
  --ground: #c0d9f3;                /* oklch(0.875 0.045 250) */
  --ground-alt: #e7f1fc;            /* oklch(0.955 0.018 250) */
  --ground-ink: #203b6e;            /* oklch(0.36 0.095 262) */
  --ground-ink-muted: #3f597f;      /* oklch(0.46 0.07 258) */
  --ground-line: #94adca;           /* oklch(0.74 0.05 252) */
  --ground-edge: #5776a0;           /* oklch(0.56 0.075 256) */
  --surface: #f6ecd5;               /* oklch(0.945 0.032 86) */
  --surface-sunken: #ecdec2;        /* oklch(0.905 0.04 84) */
  --surface-ink: #203b6e;           /* oklch(0.36 0.095 262) */
  --surface-ink-muted: #485b7d;     /* oklch(0.47 0.06 262) */
  --surface-line: #d6c5a7;          /* oklch(0.83 0.045 82) */
  --surface-edge: #8c7755;          /* oklch(0.58 0.055 78) */
  --deep: #214375;                  /* oklch(0.385 0.095 258) */
  --deep-alt: #345684;              /* oklch(0.45 0.085 256) */
  --deep-ink: #f9efdb;              /* oklch(0.955 0.028 86) */
  --deep-ink-muted: #bed4eb;        /* oklch(0.86 0.04 250) */
  --deep-line: #4a6a97;             /* oklch(0.52 0.08 256) */
  --deep-edge: #8aa8ca;             /* oklch(0.72 0.06 252) */
  --accent: #f97322;                /* oklch(0.705 0.185 46) */
  --accent-hover: #ea630c;          /* oklch(0.66 0.185 45) */
  --accent-pressed: #db5d16;        /* oklch(0.63 0.175 44) */
  --accent-ink: #091938;            /* oklch(0.22 0.065 262) */
  --danger: #a0163e;                /* oklch(0.46 0.17 12) */
  --success: #006548;               /* oklch(0.45 0.095 165) */
  --shadow-near: #203b6e1f;
  --shadow-far: #203b6e2e;
  --scrim: #21437599;

  /* ---- context aliases. Components use these; the .on-* classes below repoint them. ---- */
  --ink: var(--ground-ink);
  --ink-muted: var(--ground-ink-muted);
  --line: var(--ground-line);
  --edge: var(--ground-edge);
  --hover: var(--ground-alt);
  --ring: var(--ground-ink);
  --lane: var(--ground-line);

  /* ---- type ---- */
  --text-display: clamp(3rem, 14vw + 0.25rem, 4.5rem);      /* h1 second line: 54 px at 360, 59 px at 390 */
  --text-section: clamp(2rem, 2.5vw + 1.25rem, 3.25rem);    /* h2: 32 px on a phone, 52 px at 1440 */
  --text-title: 1.5rem;                                     /* h3, trip title: 24 px */
  --text-figure: clamp(2.875rem, 1.5vw + 2.5rem, 3.75rem);  /* the live budget: 46 px to 60 px */
  --text-price: 2.875rem;                                   /* a trip total: 46 px */
  --text-amount: 1.1875rem;                                 /* a ledger amount: 19 px */
  --text-lead: clamp(1.0625rem, 0.3vw + 1rem, 1.25rem);     /* hero sentence: 17 px to 20 px */
  --text-body: 1rem;                                        /* 16 px. Never smaller for body text. */
  --text-small: 0.875rem;                                   /* 14 px: labels, notes. The smallest size on the site. */

  /* ---- space. Everything else uses Tailwind's 4 px scale: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16. ---- */
  --gutter: 1rem;          /* page side padding */
  --section-gap: 3.5rem;   /* between two sections; each section pads by half of it */
  --split-gap: 4rem;       /* between the two columns of a split section (hero, how we earn, trust) */
  --grid-gap: 1.5rem;      /* between cards and between list columns */
  --bar-h: 4rem;           /* height of what stays stuck at the top: the switch row on a phone */

  /* ---- shape ---- */
  --radius-control: 8px;   /* buttons, inputs, chips, the small rupee-zero tag */
  --radius-card: 14px;     /* tickets, panels, dialogs */
  --radius-pill: 999px;    /* the switch, the floating button */
  --border-hair: 1px;      /* decorative rules, with a *-line colour */
  --border-control: 1.5px; /* control borders, with a *-edge colour */
  --border-strong: 2px;    /* selected option, error field, focus ring, lane dashes */
  --shadow-card: 0 1px 2px var(--shadow-near), 0 12px 28px -16px var(--shadow-far);
  --shadow-float: 0 2px 6px var(--shadow-near), 0 18px 36px -14px var(--shadow-far);

  /* ---- motion ---- */
  --dur-micro: 120ms;      /* hover and press */
  --dur-short: 200ms;      /* the switch pill, cards entering and leaving */
  --dur-long: 300ms;       /* a dialog opening */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}

@media (min-width: 640px) {
  :root { --gutter: 1.5rem; --section-gap: 5rem; }
}
@media (min-width: 1024px) {
  :root {
    --gutter: 2rem;
    --section-gap: 7.5rem;   /* 120 px, the least Hallmark gate 59 accepts at 1440 */
    --text-display: clamp(4.5rem, 6vw + 0.75rem, 6.5rem);  /* 73 px at 1024, 98 px at 1440 */
    --bar-h: 4.25rem;
  }
}

/* Where a component sits decides its ink, border, hover fill and focus ring. */
.on-ground     { --ink: var(--ground-ink);  --ink-muted: var(--ground-ink-muted);  --line: var(--ground-line);  --edge: var(--ground-edge);  --hover: var(--ground-alt);      --ring: var(--ground-ink);  --lane: var(--ground-line);  color: var(--ink); }
.on-ground-alt { --ink: var(--ground-ink);  --ink-muted: var(--ground-ink-muted);  --line: var(--ground-line);  --edge: var(--ground-edge);  --hover: var(--ground);          --ring: var(--ground-ink);  --lane: var(--ground-line);  color: var(--ink); }
.on-surface    { --ink: var(--surface-ink); --ink-muted: var(--surface-ink-muted); --line: var(--surface-line); --edge: var(--surface-edge); --hover: var(--surface-sunken);  --ring: var(--surface-ink); --lane: var(--surface-edge); color: var(--ink); }
.on-deep       { --ink: var(--deep-ink);    --ink-muted: var(--deep-ink-muted);    --line: var(--deep-line);    --edge: var(--deep-edge);    --hover: var(--deep-alt);        --ring: var(--deep-ink);    --lane: var(--deep-line);    color: var(--ink); }
```

### 3.2 The two alternates

Not applied. To try one, add the block and set `data-theme="mist"` or `data-theme="dusk"` on `<html>`. Nothing else changes.

```css
/* B. Mist: the quietest. Almost-white blue page. */
[data-theme="mist"] {
  --ground: #dceaf8;                /* oklch(0.93 0.024 248) */
  --ground-alt: #f1f7fc;            /* oklch(0.972 0.01 248) */
  --ground-ink: #263e6c;            /* oklch(0.37 0.085 262) */
  --ground-ink-muted: #485f80;      /* oklch(0.48 0.06 258) */
  --ground-line: #b0c3d7;           /* oklch(0.81 0.035 250) */
  --ground-edge: #637c9e;           /* oklch(0.58 0.06 256) */
  --surface: #f7eed8;               /* oklch(0.95 0.03 86) */
  --surface-sunken: #eee0c6;        /* oklch(0.912 0.038 84) */
  --surface-ink: #263e6c;           /* oklch(0.37 0.085 262) */
  --surface-ink-muted: #4d5e7d;     /* oklch(0.48 0.055 262) */
  --surface-line: #d8c9ae;          /* oklch(0.84 0.04 82) */
  --surface-edge: #8c785a;          /* oklch(0.585 0.05 78) */
  --deep: #294875;                  /* oklch(0.4 0.085 258) */
  --deep-alt: #3b5981;              /* oklch(0.46 0.075 256) */
  --deep-ink: #f9f1df;              /* oklch(0.96 0.025 86) */
  --deep-ink-muted: #c4d7eb;        /* oklch(0.87 0.035 250) */
  --deep-line: #516d94;             /* oklch(0.53 0.07 256) */
  --deep-edge: #8fabca;             /* oklch(0.73 0.055 252) */
  --accent: #f97322;                /* oklch(0.705 0.185 46) */
  --accent-hover: #ea630c;          /* oklch(0.66 0.185 45) */
  --accent-pressed: #db5d16;        /* oklch(0.63 0.175 44) */
  --accent-ink: #091938;            /* oklch(0.22 0.065 262) */
  --danger: #a0163e;                /* oklch(0.46 0.17 12) */
  --success: #006548;               /* oklch(0.45 0.095 165) */
  --shadow-near: #263e6c1a;
  --shadow-far: #263e6c29;
  --scrim: #29487599;
}

/* C. Dusk: the deepest. Dusty mid-blue page with light text. */
[data-theme="dusk"] {
  --ground: #46658e;                /* oklch(0.5 0.075 256) */
  --ground-alt: #3e5b87;            /* oklch(0.47 0.08 258) */
  --ground-ink: #faf3e3;            /* oklch(0.965 0.022 86) */
  --ground-ink-muted: #d4e5f7;      /* oklch(0.915 0.03 250) */
  --ground-line: #6383aa;           /* oklch(0.6 0.07 254) */
  --ground-edge: #a6c1dd;           /* oklch(0.8 0.05 250) */
  --surface: #c8b795;               /* oklch(0.785 0.05 84) */
  --surface-sunken: #beaa85;        /* oklch(0.745 0.055 82) */
  --surface-ink: #11254b;           /* oklch(0.27 0.075 262) */
  --surface-ink-muted: #2e3f60;     /* oklch(0.37 0.06 262) */
  --surface-line: #a99470;          /* oklch(0.675 0.055 80) */
  --surface-edge: #675131;          /* oklch(0.45 0.055 76) */
  --deep: #233c67;                  /* oklch(0.36 0.08 260) */
  --deep-alt: #38537c;              /* oklch(0.44 0.075 258) */
  --deep-ink: #faf3e3;              /* oklch(0.965 0.022 86) */
  --deep-ink-muted: #c0d3e8;        /* oklch(0.86 0.035 250) */
  --deep-line: #48658b;             /* oklch(0.5 0.07 256) */
  --deep-edge: #8ca7c7;             /* oklch(0.72 0.055 252) */
  --accent: #ff7e2d;                /* oklch(0.73 0.18 48) */
  --accent-hover: #f1701e;          /* oklch(0.69 0.18 47) */
  --accent-pressed: #e26516;        /* oklch(0.65 0.175 46) */
  --accent-ink: #0c1d40;            /* oklch(0.24 0.07 262) */
  --danger: #7f002c;                /* oklch(0.38 0.153 12) */
  --success: #004c35;               /* oklch(0.37 0.078 165) */
  --shadow-near: #0c1d4033;
  --shadow-far: #0c1d4047;
  --scrim: #233c6799;
}
```

### 3.3 Tailwind mapping (`site/tailwind.config.ts`)

Replace the `colors` block and add the rest under `theme.extend`. Keep `future.hoverOnlyWhenSupported` and `content` as they are.

```ts
colors: {
  ground:  { DEFAULT: 'var(--ground)',  alt: 'var(--ground-alt)' },
  surface: { DEFAULT: 'var(--surface)', sunken: 'var(--surface-sunken)' },
  deep:    { DEFAULT: 'var(--deep)',    alt: 'var(--deep-alt)' },
  // Context colours: they follow the nearest .on-* class.
  ink:     { DEFAULT: 'var(--ink)', muted: 'var(--ink-muted)' },
  line:    'var(--line)',
  edge:    'var(--edge)',
  hover:   'var(--hover)',
  accent:  { DEFAULT: 'var(--accent)', hover: 'var(--accent-hover)', pressed: 'var(--accent-pressed)', ink: 'var(--accent-ink)' },
  danger:  'var(--danger)',
  success: 'var(--success)',
  scrim:   'var(--scrim)',
  // Loader only (site/src/components/loader/ uses text-marking and bg-asphalt-900). Do not use anywhere else.
  asphalt: { 900: '#0d0f12' },
  marking: '#f1f3f5',
},
fontFamily: {   // unchanged
  display: ['var(--font-display)', 'Arial Narrow', 'Roboto Condensed', 'sans-serif'],
  sans: ['var(--font-body)', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
},
fontSize: {
  display: ['var(--text-display)', { lineHeight: '0.98', letterSpacing: '-0.01em' }],
  section: ['var(--text-section)', { lineHeight: '1.05' }],
  title:   ['var(--text-title)',   { lineHeight: '1.1' }],
  figure:  ['var(--text-figure)',  { lineHeight: '1' }],
  price:   ['var(--text-price)',   { lineHeight: '1' }],
  amount:  ['var(--text-amount)',  { lineHeight: '1.2' }],
  lead:    ['var(--text-lead)',    { lineHeight: '1.5' }],
},
borderRadius: { control: 'var(--radius-control)', card: 'var(--radius-card)' },   // rounded-full stays for pills
borderWidth:  { control: 'var(--border-control)' },                               // border, border-2 stay
boxShadow:    { card: 'var(--shadow-card)', float: 'var(--shadow-float)' },
transitionDuration: { micro: 'var(--dur-micro)', short: 'var(--dur-short)', long: 'var(--dur-long)' },
transitionTimingFunction: { out: 'var(--ease-out)' },
```

Rules for using the mapping:

- No opacity modifiers on these colours (`text-ink/70` will not work with a CSS variable, and is not allowed: use `text-ink-muted`).
- `kinetic`, `snow`, `taillight` and `asphalt-800/700` are removed. After the build, `grep -rn "kinetic\|taillight\|asphalt-[78]\|snow" site/src --include=*.tsx --include=*.css` must return nothing outside `components/loader/`.
- `text-marking` and `bg-asphalt-900` must return nothing outside `components/loader/`.

### 3.4 Global classes (`site/src/app/globals.css`)

Replace the current `@layer base` and `@layer components` content with these. Class names that exist today keep their names where the job is the same.

| Class | Definition |
|---|---|
| `html` | `color-scheme: light; scroll-behavior: smooth; -webkit-text-size-adjust: 100%; overflow-x: clip; scroll-padding-top: calc(var(--bar-h) + 1rem);` |
| `body` | `overflow-x: clip; background: var(--ground); color: var(--ground-ink);` plus `font-sans antialiased` |
| `:focus-visible` | `outline: var(--border-strong) solid var(--ring); outline-offset: 2px;` No box-shadow. The ring colour follows the `.on-*` class. |
| `:where(a, button, input, select, textarea, [tabindex])` | `scroll-margin-top: calc(var(--bar-h) + 1rem);` |
| `::selection` | `background: var(--deep); color: var(--deep-ink);` |
| reduced motion block | Keep as it is today. |
| `.container-road` | `mx-auto w-full max-w-6xl` with `padding-inline: var(--gutter)` |
| `.section` | `position: relative; padding-block: calc(var(--section-gap) / 2);` |
| `.section + .section::before` | A lane line at the section's top edge, as wide as the container's content: `content: ""; position: absolute; top: -1px; height: 2px;` `inset-inline: max(var(--gutter), calc((100% - 72rem) / 2 + var(--gutter)));` and the `.lane` background. Replaces the single centre dash. |
| `.lane` | The one divider. `height: 2px; background: repeating-linear-gradient(90deg, var(--lane) 0 8px, transparent 8px 14px);` On beige add `opacity: 0.6`. |
| `.panel` | The beige surface: `.on-surface` plus `background: var(--surface); border-radius: var(--radius-card); box-shadow: var(--shadow-card);` No border. Replaces `.card`. Never inside another panel or a ticket. |
| `.h-display` | `font-display font-bold text-display`, `text-wrap: balance`. Sentence case. |
| `.h-section` | `font-display font-bold text-section`, `text-wrap: balance`. |
| `.h-title` | `font-display font-bold text-title`, `text-wrap: balance`. |
| `.label` | `font-sans font-semibold` at `--text-small`, `color: var(--ink-muted)`. Sentence case, no letter-spacing. |
| `.muted` | `color: var(--ink-muted)` |
| `.price` | `font-display font-bold tabular-nums` (ledger amounts add `font-semibold text-amount`) |
| `.tag-zero` | The signature. `display: inline-block; background: var(--accent); color: var(--accent-ink); font-display font-bold tabular-nums; line-height: 1; border-radius: 0.14em; padding: 0.1em 0.24em 0.12em;` In a ledger row: `font-size: 1.625rem; line-height: 1.2; padding: 0 8px; border-radius: 6px;` |
| `.field` | `min-height: 48px; width: 100%; padding-inline: 12px; background: transparent; color: var(--ink); border: var(--border-control) solid var(--edge); border-radius: var(--radius-control); font-size: 1rem;` With `[aria-invalid="true"]`: `border: var(--border-strong) solid var(--danger);` |
| `.ur-dialog` | `.on-surface` plus `background: var(--surface); border: 0; border-radius: var(--radius-card); box-shadow: var(--shadow-float); margin: auto; width: calc(100% - 2rem); max-width: 28rem; max-height: calc(100dvh - 2rem); overflow-y: auto; padding: 20px` (24 px from 640). `::backdrop { background: var(--scrim); }` |

Removed: `.card`, `.display-1`, `.display-2`, `.display-3`, the `input[type="range"]` accent colour.

### 3.5 Type

| | Face | Weights | Loaded as |
|---|---|---|---|
| Display: headings, numbers, buttons, the switch | Barlow Condensed | 600, 700 | `--font-display`, already in `layout.tsx`, subsets `latin` and `latin-ext` |
| Body | Barlow | 400, 600 | `--font-body`, already in `layout.tsx`. **Add `latin-ext` to its subsets**: the rupee sign is in that subset, and today a ₹ in body text falls back to another font. |

The faces do not change. The loader is frozen and is set in `--font-display` (its wordmark, the Skip button and the number on the tunnel sign), so a different display face would either change the loader or add a third family. What changes is how the faces are used:

- **Sentence case everywhere.** No `uppercase` and no `tracking-[...]` class outside `components/loader/`. Letter-spacing is `-0.01em` on the display size, `0.01em` on buttons, and `0` on everything else.
- Three weights on the page: 400, 600, 700.
- Rupee amounts always carry `tabular-nums`.
- Body text is 16 px at line-height 1.5 and is never lighter than `--ink-muted`. The smallest text is 14 px.
- Headings: h1 at `text-display` (its first line at 0.58 em), h2 at `text-section`, h3 at `text-title`. No label above a heading.

---

## 4. Composition, section by section

Widths: design at 390 first, check at 360, then 1440. Phone means below 640 px; desktop means 1024 px and up; between the two, the phone composition with two columns where noted.

Order of the page is unchanged: skip link, loader, top bar, hero, how we earn, trips, meet-ups, trust, footer, floating WhatsApp button, the two dialogs.

### 4.1 Top bar and traveller switch (`TopBar.tsx`)

`<header class="on-deep">`, background `deep`. No border; the colour change is the edge.

```
390                                                      1440 (one row, 68 px)
+--------------------------------------------+           +------------------------------------------------------------------+
| Unraveled Road            [=]  [Call me back] |  48     | Unraveled Road     ( All | Solo | Couple | Corporate )   = Personalise  [Call me back] |
| ( All  |  Solo  |  Couple  |  Corporate )  |  52       +------------------------------------------------------------------+
+--------------------------------------------+             wordmark left      switch centred, 26rem wide      actions right
  padding 8 16 8, 4 between the rows
```

- Wordmark: "Unraveled Road" in one colour (`deep-ink`), display 700, 22 px (24 px on desktop). The two-colour wordmark goes.
- Personalise: a 44 x 44 icon button (the sliders icon) on a phone, icon plus the word from 640. Colour `deep-ink-muted`.
- Call me back: the quiet button (section 5.1), 44 px high, display 700 17 px.
- Switch: a `radiogroup` on a `deep-alt` track with a full radius and 4 px padding. Four equal options, each 44 px high, display 600 17 px, `deep-ink-muted`. The selected option is a `surface` pill with `surface-ink` text at weight 700; the pill slides in `--dur-short`. It is beige, not orange: orange is for the action.
- **Sticky, changed.** On a phone the header is `position: sticky; top: -56px`, so the wordmark row scrolls away and only the switch row (64 px) stays. Today the whole 115 px bar stays, which is 14% of an 844 px screen. On desktop `top: 0` and the whole 68 px row stays. `--bar-h` carries both heights.

### 4.2 Hero with the budget control (`Hero.tsx`, `HeroBudget.tsx`, `HeroBudget.module.css`)

Hallmark posture: Counter. The section has no lane line above it.

```
390                                              1440
Door to door trips.            (34 px)           +---------------------------------------+-------------------------+
You pay us [₹0].               (59 px)           | Door to door trips.          (57 px)  |  beige panel, 26rem     |
                                                 | You pay us [₹0].             (98 px)  |  Leaving from           |
Travel, stay, food and activities from           |                                       |  [ Delhi            v ] |
your door and back, in one total per             | Travel, stay, food and ... (20 px,    |  - - - - - - - - - - -  |
person. You pay the partners their               | 40 characters wide)                   |  Budget per person, ... |
normal price. They pay us.     (17 px)           |                                       |  ₹1,00,000      (60 px) |
                                                 | [Plan on WhatsApp] [Call me back]     |  =================(o)   |
+-- beige panel --------------------------+      | Placeholder WhatsApp number. ...      |  ₹5,000      ₹1,00,000  |
| Leaving from                            |      +---------------------------------------+  12 trips fit  See them |
| [ Delhi                              v ]|        left column, content centred           +-------------------------+
| - - - - - - - - - - - - - - - - - - - - |        vertically in the section
| Budget per person, door to door         |
| ₹1,00,000                      (46 px)  |
| ==============================(o)       |
| ₹5,000                       ₹1,00,000  |
| 12 trips fit                  See them  |
+-----------------------------------------+
[        Plan on WhatsApp        ]  52 high, orange
[          Call me back          ]  52 high, quiet
Placeholder WhatsApp number. The real one is not set yet.
```

- h1 `#hero-title`: one colour (`ink`). Line one "Door to door trips." at 0.58 em. Line two "You pay us ₹0." at `text-display`, with ₹0 in `.tag-zero`. `formatINR(0)` still produces the figure.
- Sentence: `text-lead`, colour `ink` (not muted), at most 36 characters wide on a phone and 40 on desktop. Solo and corporate wording unchanged.
- Panel: `.panel`, padding 16 (28 on desktop). `role="group"`, `aria-label="Your city and budget"` unchanged.
  - "Leaving from": `.label`, then the `.field` select `#hero-city` 8 px below.
  - A `.lane`, 20 px above and 16 px below.
  - "Budget per person, door to door": `.label`. The live figure at `text-figure`, display 700, `ink`. The figure is not orange.
  - Slider `#hero-budget`: a 44 px high hit area. Track 8 px, full radius: `surface-line` for the empty part, `surface-ink` for the filled part. Thumb 32 px, `accent`, with a 3 px `surface` ring and a 1.5 px `surface-ink` ring outside that. At least 16 px between the figure and the slider, so the focus ring never touches the digits.
  - Min and max: display 600, 15 px, `ink-muted`, tabular.
  - Count link to `#trips`: a 44 px row. The count in display 700 26 px, then "trips fit"; "See them" on the right, weight 600, underlined 1.5 px with a 4 px offset. At zero: "No trips fit. Cheapest is ₹8,500" as today.
- Actions: primary "Plan on WhatsApp" with the WhatsApp icon, then quiet "Call me back" with the phone icon. 52 px high. Stacked and full width on a phone, 12 px apart; side by side at their own width from 640.
- Placeholder note: `--text-small`, `ink-muted`, 12 px below the buttons.
- Desktop grid: `grid-template-columns: minmax(0, 1fr) 26rem` (22rem from 1024 to 1279), column gap `--split-gap`. The panel spans both rows and is centred on the copy. The section's `min-height` is `clamp(34rem, calc(100svh - 11.5rem), 44rem)` with the content centred, so at 1440 x 900 the next section starts near y = 780 (gate 44c wants 760 to 900) and no empty band is taller than 160 px (gate 79).
- Phone, first screen (390 x 844): the stuck switch, the headline, the sentence and the budget panel down to the count line. The floating WhatsApp button is on screen throughout, so an action is always in reach.

### 4.3 How we earn (`EarnStrip.tsx`)

```
390                                              1440   grid 1fr 2fr, gap --split-gap
Partners pay us.                                 Partners pay us.     +-- beige panel ---------------------------+
You never do.          (h2, 32 px)               You never do.        | [₹0]    You pay us ₹0                    |
                                                 (h2, 52 px)          |         No booking fee. No service ...   |
+-- beige panel -----------------------+                              | - - - - - - - - - - - - - - - - - - - -  |
| [₹0]                        (46 px)  |                              | ₹ = ₹   Same price as booking direct     |
| You pay us ₹0                 (h3)   |                              |         You pay the hotel, the cab ...   |
| No booking fee. No service fee. ...  |                              | - - - - - - - - - - - - - - - - - - - -  |
| - - - - - - - - - - - - - - - - - -  |                              | 5–10%   We earn 5–10% from partners      |
| ₹ = ₹                                |                              |         Hotels and partners pay us ...   |
| Same price as booking direct         |                              +-------------------------------------------+
| ...                                  |                                figure column 10rem, text column 1fr
+--------------------------------------+
```

- h2 `#how-we-earn-heading` is now the sentence "Partners pay us. You never do." at `.h-section`. The stone label goes (section 10).
- One `.panel` with three rows parted by `.lane`. Padding 4 px 20 px on a phone, 8 px 32 px from 640; each row pads 24 px top and bottom (32 px from 640).
- Figures at `text-price`, display 700, `aria-hidden` as today. The first is `.tag-zero`; the other two are `ink`.
- h3 at `.h-title`; body 16 px in `ink`.
- This is the only large beige area besides the dialogs.

### 4.4 Trips: header (`trips/TripsSection.tsx`)

```
390                                              1440
Trips                         (h2, 32 px)        Trips   12 trips fit your budget
12 trips fit your budget      (18 px, 600)       (52px)  All travellers, from Delhi, up to ₹1,00,000 per person
All travellers, from Delhi, up to                        Sample trips and prices. Not real offers yet.
₹1,00,000 per person
Sample trips and prices. Not real offers yet.    [ticket] [ticket] [ticket]      3 columns, gap --grid-gap
[ticket]
[ticket] ...
[   Show all 12 trips   ]   quiet, full width, phone only
```

- h2 `#trips-heading`: "Trips" at `.h-section`. A real `<h2>` (today it is the stone).
- `#trips-count` keeps `role="status"` and `tabIndex={-1}`: "12 trips fit your budget" at 18 px weight 600 (20 px on desktop), with the number in display 700 26 px. Not orange.
- Filter line and the sample line: `--text-small`, `ink-muted`. Commas replace the middle dots (section 10).
- Grid: one column on a phone with 16 px between tickets; two from 640; three from 1024, gap `--grid-gap`.
- The phone keeps "first 6, then Show all": the button is the quiet button, 48 px, full width. Behaviour unchanged.

### 4.5 Trip card: the ticket (`trips/TripCard.tsx`)

One `<article>` with a 14 px radius, `overflow: hidden` and `shadow-card`. No border. Three zones that run edge to edge inside it. This is one layer of containment: there is no box inside the card.

```
+------------------------------------------+
| (i) Solo, 4 days, from Delhi             |  head: ground-alt, .on-ground-alt, padding 16 16 20
| Rishikesh backpacking          (24 px)   |
| Riverside hostel, a rafting day ... (14) |
| ₹8,500  per person, door to door         |  total 46 px display 700; the words 14 px muted
(- - - - - - - - - - - - - - - - - - - - - )  perforation: .lane, with a half-circle notch at each end
| Travel  Cab                      ₹1,800  |  bill: surface, .on-surface, padding 12 16 16
| Stay                             ₹2,400  |  each row: label left, amount right
| Food                             ₹1,600  |  amounts: display 600, 19 px, tabular, one right edge
| Activities                       ₹2,700  |
| ---------------------------------------- |  1 px rule
| You pay us                         [₹0]  |  weight 600; the tag 26 px
| We earn from partners              ₹632  |  label muted, amount in ink, same right edge
|- - - - - - - - - - - - - - - - - - - - - |  .lane, no notches
| [  Plan on WhatsApp  ] [ Call me back ]  |  foot: ground-alt, padding 16; 48 px high
+------------------------------------------+
```

- **Head.** First line: the type icon at 16 px, then "Solo, 4 days, from Delhi" as plain words, `--text-small`, weight 600, `ink-muted`. The white plate and the middle dot go. Title: h3 with the existing id `trip-<id>`, `.h-title`. Blurb: `--text-small`, `ink-muted`. Total: `.price text-price`, then "per person, door to door" (or "per head").
- **Perforation.** A `.lane` on the line between head and bill. At each end a circle 18 px across in `ground`, half outside the card, so the card's edge looks punched. The lower divider is a plain `.lane`.
- **Bill.** A `<dl>` in one column at every width. The travel row reads "Travel" then the mode ("Cab") in `ink-muted` at 14 px; screen readers hear both, as today. The row icons go: the bill is type only. Row height about 32 px.
- **The promise.** After a 1 px rule in `surface-edge` at 45% opacity: "You pay us" and `.tag-zero`; then "We earn from partners" and the amount from `tripEarning`. Both amounts share the right edge of the lines above. Keep the current markup trick so it reads aloud as "We earn ₹632 from partners".
- **Foot.** Primary "Plan on WhatsApp" (with the icon) and quiet "Call me back" (no icon) on one row, the primary three times as wide; they wrap to two rows when the card is narrower than about 310 px. Keep both `sr-only` suffixes.
- **Height at 390.** About 505 px (today 498 px). The one-column bill adds 52 px and the single row of buttons takes it back.
- **Why the bill is one column again.** The current two-by-two grid saves height but breaks the thing the card is for: one column of amounts with one right edge, ending in ₹0. This replaces that behaviour.
- **The floating button** will pass over a card's foot while scrolling. That is accepted: it is 56 px and the buttons are on every card.

### 4.6 Empty state (`trips/TripsSection.tsx`)

One `.panel`, at most 36rem wide, padding 20 (24 from 640). No ticket, no inner box.

```
Nothing from Delhi fits ₹5,000 per person. The cheapest solo trip is:      16 px
Rishikesh backpacking                                                       .h-title
₹8,500  per person, door to door                                            .price text-price
[ Raise budget to ₹9,000 ]      primary, 52 px, full width on a phone
```

- When the slider cannot reach the price, the button is "Plan on WhatsApp" as today.
- "We have no solo trips from Delhi yet." stays plain text on the page, 16 px, `ink`.
- Focus still moves to `#trips-count` after "Raise budget".

### 4.7 Meet-ups (`MeetUps.tsx`)

Shown for All and Solo only, as today. Rows on the page, not cards.

```
390                                              1440   each row: grid  9rem | 1fr | auto | auto, gap --grid-gap
Meet travellers on your route   (h2)             Meet travellers on your route
Own room always. Sharing a stay only             Own room always. Sharing a stay only if you choose.
if you choose.                  (lead)           - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
- - - - - - - - - - - - - - - - - - - -          12 Feb to 15 Feb 2027   Delhi to Rishikesh   3 travellers  (v) ID verified   [Ask on WhatsApp]
12 Feb to 15 Feb 2027           (label)          - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
Delhi to Rishikesh              (h3)             12 Jun to 18 Jun 2027   Shimla to Kaza, ...  2 travellers  (v) ID verified   [Ask on WhatsApp]
3 travellers   (v) ID verified
[       Ask on WhatsApp        ]   quiet, 48
- - - - - - - - - - - - - - - - - - - -
```

- h2 `#meet-ups-heading`: "Meet travellers on your route" at `.h-section`.
- Lead: `text-lead`. "Own room always." is `<strong>` at weight 600 in `ink`. No accent colour.
- A `<ul>` with a `.lane` above each row and one after the last. Row padding 20 px top and bottom.
- Dates: `.label`, with the `<time>` elements as today. Route: h3 `.h-title`.
- "3 travellers": the number in display 700 20 px. "ID verified": the check icon and the words in `ink`, weight 600. It is not green and not a pill: `success` is for beige only.
- "Ask on WhatsApp": the quiet button with the icon; full width on a phone, its own width on desktop. Keep the `sr-only` route suffix.
- The sample line stays below the list, `--text-small`, `ink-muted`.

### 4.8 Trust (`Trust.tsx`)

```
390                                              1440   grid 1fr 2fr, gap --split-gap
Why trust us                    (h2)             Why trust us         - - - - - - - - - - - - - - - - - - - - - - -
- - - - - - - - - - - - - - - - - - - -          (h2, 52 px)          Our group's own cabs        Road travel is by [Cab company name], ...
Our group's own cabs            (h3)                                  - - - - - - - - - - - - - - - - - - - - - - -
Road travel is by [Cab company name],                                 Every traveller ID-verified  Aadhaar and phone are checked ...
a company in our own group.                                           - - - - - - - - - - - - - - - - - - - - - - -
- - - - - - - - - - - - - - - - - - - -                               Plans built by our team      People on our team build every trip, ...
Every traveller ID-verified                                           - - - - - - - - - - - - - - - - - - - - - - -
...                                                                   each row: grid 16rem | 1fr, gap --grid-gap
```

- h2 `#trust-heading`: "Why trust us" at `.h-section` (section 10).
- Three rows on the page parted by `.lane`. No icons, no plates, no tiles, no panel. Row padding 24 px.
- h3 `.h-title`; body 16 px in `ink`.
- The placeholder cab company name keeps its dashed box: `border: 1.5px dashed var(--edge)`, radius 4 px, padding 0 6 px.

### 4.9 Footer (`Footer.tsx`)

`<footer class="on-deep">`, background `deep`, no top border. Padding 40 px top; 96 px bottom on a phone so the floating button never covers the last line.

```
390                                              1440
Unraveled Road              (display 700, 24)    Unraveled Road                                   How we earn
Door to door trips. You pay us ₹0. Prices        Door to door trips. You pay us ₹0. ...           Trips
are the same as booking direct, ...              unraveledroad.com                                Why trust us
unraveledroad.com           (muted, 14)
How we earn   Trips   Why trust us               left block up to 28rem wide; links right-aligned in a column
```

- Sentence: 16 px, `deep-ink`. Domain: 14 px, `deep-ink-muted`.
- Links: 44 px targets, weight 600, 16 px, `deep-ink-muted`; under a pointer `deep-ink` with an underline. The ₹0 here is plain text, not a tag.

### 4.10 Floating WhatsApp button (`FloatingWhatsApp.tsx`)

- 56 px circle, `bottom: 16px; right: 16px`, `z-40` as today. Fill `accent`, icon `accent-ink` at 28 px, `shadow-float`. No ring around it.
- Under a pointer `accent-hover`; pressed `accent-pressed`.
- Placeholder marker, kept inside the button's footprint: `outline: 2px dashed var(--accent-ink); outline-offset: -6px` (a dashed ring inside the circle). It replaces the current dashed ring outside it, which would vanish over the deep footer. The `aria-label` text is unchanged.
- Keyboard focus: a 2 px ring in `ground-ink` at 2 px offset, drawn outside; the dashed marker stays inside.

### 4.11 Onboarding pop-up (`OnboardingDialog.tsx`)

`.ur-dialog`. At 390 it is 358 px wide with 20 px padding; at 1440 it is 28rem wide, centred, 24 px padding. As tall as its content at each step.

```
+-----------------------------------------------+
| Door to door trips. You pay us [₹0].      [x] |  display 700, 22 px; the tag at the same size; close 44 x 44
| Step 1 of 3                                   |  .label
| ===  ---  ---                                 |  three dashes 32 x 4: done in surface-ink, to do in surface-line
|                                               |
| Who is travelling?                            |  h2 #onboarding-question, display 700, 28 px
| [ (i) Solo                         Just me  ] |  option rows, 56 px, 8 px apart
| [ (i) Couple                     Two of us  ] |
| [ (i) Corporate team    An office offsite   ] |
+-----------------------------------------------+
step 2: the .field select #onboarding-city          step 3: "From leaving home to coming back." then the slider
foot of steps 2 and 3:  [ Back ]  [      Next / Show my trips      ]   quiet, then primary filling the row; 48 px
```

- Option row: `border: 1.5px solid var(--edge)`, radius 8, padding 0 16. Icon 24 px, label display 700 20 px, hint 14 px `ink-muted` on the right.
- Selected (`aria-pressed="true"`): `surface-sunken` fill and a 2 px `surface-ink` border. No orange.
- The slider is the same component as the hero's.
- The promise line the bug-fix step added stays, with the tag.

### 4.12 Call-back dialog (`CallbackDialog.tsx`)

`.ur-dialog`, same sizes as 4.11.

```
+-----------------------------------------------+
| Call me back                              [x] |  h2 #callback-title, display 700, 32 px
| About: Rishikesh backpacking                  |  16 px, ink-muted (or the general line)
|                                               |
| Your name                                     |  .label
| [                                           ] |  .field, 48 px
| Mobile number                                 |
| [+91][                                      ] |  +91 box: surface-sunken, same border, display 600
| Indian mobile, 10 digits.                     |  14 px, ink-muted
| Best time to call                             |  legend, .label
| [ Morning   ] [ Afternoon ]                   |  chips 2 x 2, 44 px, 8 px apart
| [ Evening   ] [ Any time  ]                   |
| [           Call me back           ]          |  primary, 52 px, full width
| By sending this, you ask us to call you ...   |  14 px, ink-muted
+-----------------------------------------------+
```

States:

- **Chip.** Resting: `border: 1.5px solid var(--edge)`, display 600 17 px, sentence case. Selected: `surface-ink` fill with `surface` text. It can no longer be mistaken for the submit button, which is the only orange in the dialog.
- **Field error.** The field takes a 2 px `danger` border. Below it, an alert icon and the message in `danger`, 14 px, weight 600: "Enter your name, in letters only." or "Enter a 10-digit Indian mobile number." Focus moves to the first bad field, as today.
- **Sending.** The button reads "Sending…", has `aria-disabled="true"`, 55% opacity and a not-allowed cursor. It keeps focus.
- **Not sent** (`failed` and `not_configured`). A box above the submit button: `border: 2px solid var(--danger)`, radius 8, padding 16, background `surface`. First line: the alert icon and "Your request was not sent." in `danger`, weight 600. Second line in `ink`, 14 px, unchanged wording. Then "Plan on WhatsApp": the primary button when call-backs are not switched on (the submit button is absent then), the quiet button when it simply failed (the submit button then reads "Try again").
- **Sent.** A check icon in `success` and "Request sent" in `ink`, display 700 24 px. Then "We will call +91 98765 43210 in the evening." with the number in `.price`. Then "Done", the quiet button, full width.
- Close button: 44 x 44, `ink-muted`, top right.

---

## 5. Interactive states

Hover styles apply only where a pointer can hover (`hoverOnlyWhenSupported` stays on). Every colour change runs in `--dur-micro` with `--ease-out`.

### 5.1 The two button recipes (`ui/Button.tsx`)

There is one filled recipe and one quiet recipe. Sizes: `md` is 48 px high, display 700 18 px, padding 0 16; `lg` is 52 px high, 20 px, padding 0 24. Top-bar buttons are 44 px high at 17 px. Radius 8. Letter-spacing 0.01em. Sentence case. Icon 20 px, 8 px from the label.

| State | Primary (filled) | Quiet (outline) |
|---|---|---|
| Resting | `accent` fill, `accent-ink` text, no border | Transparent, `ink` text, `border: 1.5px solid var(--edge)` |
| Hover | `accent-hover` | `hover` fill |
| Focus | 2 px ring in `--ring`, 2 px offset | Same |
| Pressed | `accent-pressed`, moves down 1 px | `hover` fill, moves down 1 px |
| Disabled, or `aria-disabled` | 55% opacity, not-allowed cursor, no hover | Same |

Never two primary buttons side by side. One primary per view, plus the floating button.

### 5.2 Every other control

| Control | Resting | Hover | Focus | Pressed | Selected | Disabled | Error | Success |
|---|---|---|---|---|---|---|---|---|
| Switch option | `deep-ink-muted` text on the `deep-alt` track | `deep-ink` text | 2 px `deep-ink` ring on the option | none | `surface` pill, `surface-ink` text, weight 700 | not used | not used | not used |
| Icon button (Personalise, close) | `ink-muted`, 44 x 44 | `hover` fill, `ink` | ring | `hover` fill | not used | not used | not used | not used |
| Text link ("See them", footer links) | Underlined 1.5 px, 4 px offset (footer links: no underline) | Underline 2 px (footer: `deep-ink` and underlined) | ring | none | not used | not used | not used | not used |
| Select and text input (`.field`) | 1.5 px `edge` border | Border `ink` | ring; border stays | none | not used | 55% opacity | 2 px `danger` border, with the icon and message below | not used |
| Slider | Section 4.2 | Thumb `accent-hover` | Ring on the thumb only: `box-shadow: 0 0 0 3px var(--surface), 0 0 0 5px var(--surface-ink)`; no outline on the input | Thumb `accent-pressed` | not used | not used | not used | not used |
| Time chip | 1.5 px `edge` border | `hover` fill | ring on the chip | none | `surface-ink` fill, `surface` text | not used | not used | not used |
| Option row (pop-up) | 1.5 px `edge` border | `hover` fill | ring | `hover` fill | `surface-sunken` fill, 2 px `surface-ink` border | not used | not used | not used |
| Floating button | `accent` | `accent-hover` | ring in `ground-ink` | `accent-pressed` | not used | not used | not used | not used |
| Trip card | No hover: it is not a link. Entering and leaving keep the current fade (`--dur-short`). | | | | | | | |
| Form as a whole | | | | | | "Sending…" | The not-sent box (4.12) | "Request sent" (4.12) |

Motion: `--dur-micro` for hover and press, `--dur-short` for the switch pill and for cards, `--dur-long` for a dialog opening. The loader is the only decorative animation. `prefers-reduced-motion` is honoured as today.

Layers are unchanged: top bar 30, floating button 40, loader 50; dialogs use `showModal()`.

---

## 6. What must not change

Checked against `site/src` on 2026-12-19, after the bug-fix step. There is no `data-testid` in the code; none is to be added or needed.

| Kind | Keep exactly |
|---|---|
| Section and heading ids | `main`, `hero-title`, `how-we-earn`, `how-we-earn-heading`, `trips`, `trips-heading`, `trips-count`, `meet-ups`, `meet-ups-heading`, `trust`, `trust-heading`, `trip-<id>` on each card title |
| Control ids | `hero-city`, `hero-budget`, `onboarding-question`, `onboarding-city`, `onboarding-budget`, `callback-title`, `ur-intro` |
| Form field names | `name`, `phone`, `time` (call-back form); `traveller-type` (the switch radios) |
| URL parameters | `?for=`, `?from=`, `?budget=`, and `?loader=off` |
| Storage keys | `ur:prefs` (localStorage), `ur:intro` (sessionStorage) |
| Links | Skip link to `#main`; hero count link to `#trips`; footer links to `#how-we-earn`, `#trips`, `#trust`; every `whatsappLink(...)` call with the arguments it has now, `target="_blank"` and `rel="noopener noreferrer"` |
| Roles and labels | `role="radiogroup"` with `aria-label="Show trips for"`; `role="group"` with `aria-label="Your city and budget"`; `role="status"` on `#trips-count`; `role="alert"` on the not-sent box; `aria-label="Personalise your trips"`; `aria-haspopup="dialog"` on the buttons that open one; the slider's `aria-valuetext`; `aria-pressed` on the option rows; `aria-invalid` and `aria-describedby` on the fields; the floating button's two `aria-label` texts; every `sr-only` suffix |
| Behaviour | The switch and the slider update the page with no reload. The phone shows 6 cards, then "Show all N trips". Meet-ups are hidden for Couple and Corporate. The pop-up opens after the loader on a first visit and closes by the X, Escape or a tap outside. The call-back form never claims success it did not get. |
| Money | Every figure through `formatINR`, `tripTotal` and `tripEarning`. No amount typed into a component. |
| Placeholders | The placeholder note in the hero, the sample lines in Trips and Meet-ups, the boxed cab company name, the marker on the floating button |
| Not to be opened | `site/src/components/loader/` (every file), `site/src/lib/`, `site/src/data/`, `site/src/app/api/`, and every `*.test.ts`. The 74 unit tests must pass unchanged. |

The loader needs three things from the shared files, all kept: the `--font-display` variable, the `font-display` Tailwind family, and the `marking` and `asphalt-900` colours.

---

## 7. Functional fixes that ride with this build

Three findings from the review are still open and touch files this build edits. Each has a check that must pass.

| # | Finding | File | Fix | Check |
|---|---|---|---|---|
| F1 | When a call-back fails, the "Your request was not sent" box does not come into view or take focus. With the keyboard open on a short phone it is off-screen. | `CallbackDialog.tsx` (part B), `.ur-dialog` in `globals.css` (foundation) | The dialog scrolls inside itself (`max-height: calc(100dvh - 2rem); overflow-y: auto`, section 3.4). When the status becomes `failed` or `not_configured`, focus the box and then call `scrollIntoView({ block: 'nearest' })` on it. The code already calls `focus()`; find out why it does not land before adding to it. | At 390 x 420, submit a valid form with no webhook: the whole box is inside the viewport and `document.activeElement` is the box. |
| F2 | Going backwards with Shift+Tab, focused controls land under the sticky top bar. | `globals.css` (foundation) | `scroll-padding-top` on `html` and `scroll-margin-top` on every focusable element, both `calc(var(--bar-h) + 1rem)` (section 3.4). | Shift+Tab from the footer to the top at 390 and at 1440: every focused element's top edge is below the stuck bar. |
| F3 | After "Show my trips" in the pop-up, focus falls to the top of the page. | `OnboardingDialog.tsx` (part A); `TripsSection.tsx` keeps `#trips-count` (part B) | Focus must end on `#trips-count`, the line directly under the Trips heading that announces the result. The code already tries this in the frame after `close()`; the dialog's own focus return appears to run after it. Move the focus call to after the dialog's `close` event. | On a first visit at 390 and 1440, 300 ms after pressing "Show my trips", `document.activeElement.id` is `trips-count` and the Trips heading is in view below the bar. |

Also in this build, because the file is open anyway:

- The call-back dialog locks page scroll while open, the way the pop-up already does (`CallbackDialog.tsx`).
- `Icon.tsx`: an icon with a `title` gets `role="img"` and `aria-label`; one without gets `aria-hidden="true"` (Hallmark gate 33). Add an `alert` icon (a circle with an exclamation mark) for errors.

Not in this build (they are not design, and they touch `lib/` or the loader): the saved choices flashing in after first paint; the call-back lead not carrying city, budget and traveller type; the page behind the loader taking keyboard focus.

---

## 8. What the build must pass

### 8.1 Project checks

Run from `site/`: `npx tsc --noEmit`, `npm test` (74 tests, unchanged), `npm run lint`, `npm run build`. All four pass.

### 8.2 Lighthouse, simulated phone

| Score | At least |
|---|---|
| Performance | 90 |
| Accessibility | 95 |
| Best Practices | 95 |
| SEO | 95 |
| Largest Contentful Paint | under 2.5 s |
| Cumulative Layout Shift | under 0.1 |

How the design stays inside the budget: two font families that are already loaded, four files; no images; no new library; shadows and dashes are CSS; the largest element on the first phone screen is text.

### 8.3 Hallmark

The stamp is the first lines of `site/src/app/globals.css`, above `@tailwind base;`:

```css
/* Hallmark · shape: kept · genre: editorial · theme: brand · redesign: full
 * paper: oklch(87.5% 0.045 250) · accent: oklch(70.5% 0.185 46) · display: Barlow Condensed · body: Barlow · hero: counter · nav: kept · footer: kept · signature: the zero bill, an orange rupee-zero tag on a ticket-shaped trip card
 * axes: light/display-condensed/warm · posture: committed · contrast: pass · fold: pass · v2.0.0 */
/* Hallmark · pre-emit critique: P4 H4 E4 S4 R4 V3 · weakest: V, the faces stay Barlow because the frozen loader is set in them; the variety went into colour, the ticket and sentence case instead */
/* Hallmark · waive 38iii · the tag is in the hero head once · the rupee-zero tag is the page's named signature and repeats on every trip */
/* Hallmark · waive 69 · the bill on every trip repeats the value by nature · the founder wants "You pay us" and the earning on every trip */
/* Hallmark · waive 8 · a kept sequence in a new composition · the order of the sections is the founder's and the content stays */
/* Hallmark · dropped "How we earn", "Meet-ups", "Trust", "Cabs", "ID check", "Team" · 54 and 67 name a label above a heading; section 10 of docs/REDESIGN.md lists each */
```

The first five lines are the preview's stamp, and the linter raised nothing about them there. None of the lines has been run against the site; adjust the wording if the sweep rejects one.

Run from the project root, against the built site:

```bash
cd "/home/recruitkr-server/unraveled road"
HALLMARK_PUPPETEER=/home/recruitkr-server/tools/design-skills/_deps CHROME_PATH=/usr/bin/google-chrome \
  ~/.local/bin/node /home/recruitkr-server/tools/design-skills/hallmark/skills/hallmark/scripts/sloplint.mjs \
  site/src --genre editorial --render --kept --url "http://localhost:<port>/?loader=off"
```

Pass means:

- **Floor: 0 FAIL**, except three that sit inside the frozen loader and are expected: `Loader.tsx` gate 48 (one colour value) and gate 67 twice (the wordmark and Skip in tracked capitals). Report them; do not edit the loader.
- **Reflex: 0**, or each one waived in the stamp with its reason.
- **Kept: 0 FAIL.** Every link, field and handler in `.hallmark/before.json` is still there. Headings that changed are the ones in section 10.
- The linter opens the page in a fresh browser, so the pop-up is open in its screenshots. A contrast finding on text that is behind the dialog's backdrop is not a defect; say so in the report rather than changing the backdrop.

Gates to design for while building, because they are the ones this page fails today: 34 (`overflow-x: clip`), 48 (no colour or font value outside the tokens; this includes `HeroBudget.module.css`), 67 (no tracked capitals), 54 (a heading is a heading), 78 (h2 at 52 px at 1440), 44c and 79 (the hero fills one screen), 59 (120 px between sections at 1440), 26b (pressed and disabled states), 3 (no equal icon tiles), 24b (spacing on the 4 px scale), 39b (controls 44 to 52 px high), 72 (text in a filled box wider than 100 px keeps clear of the box's edges; for the headline tag that means 24 px at the sides and 12 px above and below, which is why `.tag-zero` has the padding it has), F4 (one filled button recipe; never two filled buttons side by side), F5 (no icon in a coloured circle), F15 (one gap for card grids, one for split sections).

### 8.4 By eye and by hand

- 390, 360 and 1440 wide: no sideways scroll; nothing overlaps; no heading ends on a single short word.
- Every touch target is at least 44 px.
- Keyboard: Tab and Shift+Tab through the whole page at 390 and 1440; the ring is visible on every stop, on blue, beige, deep and orange.
- With reduced motion on: no movement except what the person causes.
- The loader's last frame into the page, at 390 and 1440: check the hand-off looks right now that the page behind is light. Do not edit the loader; report what you see.
- Contrast: every pair used is in `docs/PALETTE.md`. If a pair is needed that is not there, add it to the script and the table before using it.
- Colour share on a phone screen: blue ahead of beige, orange near 5% and never past 8%.

---

## 9. Review findings and what the redesign does about each

Findings are from the two reviews of the first build (`build-review-findings.md` in the session scratch folder). "Fixed already" means the bug-fix step did it and the redesign keeps it.

| # | Finding | What the redesign does |
|---|---|---|
| 1 | The road line is invisible and runs behind text | Dropped as a background. The dashed line becomes the divider between sections and inside cards, where it is always on a plain ground (2.1). |
| 2 | The pop-up is the real first screen and says nothing about the product | Fixed already (the promise line). Kept, and the ₹0 in it becomes the tag (4.11). |
| 3 | No trip feedback near the slider on a phone | Fixed already (the count link). Kept (4.2). |
| 4 | The loader under-fills a portrait screen | Fixed already. Not part of this design; the loader is not touched. |
| 5 | The "Placeholder no." tag sticks out over content | Fixed already with a dashed ring. Changed to a dashed ring inside the circle, so it also shows over the deep footer (4.10). |
| 6 | Twelve cards make an 11,500 px page on a phone | Fixed already (6, then "Show all"). Kept. The two-by-two breakdown is replaced by a one-column bill at about the same card height (4.5). |
| 7 | "We earn" is off the ledger grid | Fixed already. Kept and made the point of the card: one right edge from the first line to ₹0 and the earning (4.5). |
| 8 | Stone numbering started at 02 | Gone with the stones (2.1). |
| 9 | Trust is the most generic block; "Trust" repeats "Why trust us" | Three ruled rows of type, no icons or plates; one heading, "Why trust us" (4.8). |
| 10 | The selected "Any time" chip looks like the submit button | Selected chips are dark blue; the submit button is the only orange in the dialog (4.12). |
| 11 | The figure column squeezes text at 390; "=" is a weak figure | Fixed already (stacked, "₹ = ₹"). Kept (4.3). |
| 12 | Meet-up rows do not line up at 1440 | Meet-ups are rows in one grid, so every column lines up (4.7). |
| 13 | The slider's focus ring cuts through the figure | Fixed already (ring on the thumb). Kept, with 16 px between figure and slider (4.2, 5.2). |
| 14 | Not-sent box is not brought into view | Open. Build task F1 (section 7). |
| 15 | Shift+Tab hides focus under the sticky bar | Open. Build task F2. The stuck bar on a phone also shrinks from 115 px to 64 px (4.1). |
| 16 | Focus lands on the body after "Show my trips" | Open. Build task F3. |
| 17 | The call-back dialog does not lock page scroll | Done in this build (section 7). |
| 18 | The page behind the loader takes focus | Not addressed: it needs the loader or `lib/ui.tsx`. |
| 19 | Saved choices flash in after first paint | Not addressed: `lib/prefs.tsx`. |
| 20 | The call-back lead drops city, budget and traveller type | Not addressed: the API and its validator. |
| 21 | "Falls back to a generic dark template" (hero, pop-up, Trust, footer) | The page is no longer dark. The hero leads with the tag and a working panel; Trust is type; the footer is a deep-blue close (4.2, 4.8, 4.9). |
| 22 | Hallmark: tracked capitals (67), colour values outside tokens (48), no `overflow-x: clip` (34), icon without a label (33), no pressed state (26b), section heads at 16 px (78), hero ends at 543 px (44c), gaps under 120 px (59), equal icon tiles (3), a label doing a heading's job (54) | Each has a rule in sections 3 to 5 and a line in 8.3. |
| 23 | Hallmark: 195 words on one screen at 1440 (58) | A note at this depth: the words are the owner's. The Trust and Meet-ups rows are shorter per screen than the old tiles; no copy was cut for it. |
| 24 | A heading ends on a stub at 1280 ("Leh, Nubra and Pangong circuit") | `text-wrap: balance` on `.h-title` and `.h-section` (3.4). |

---

## 10. Copy changes

Every fact, price and label meaning stays. These are the only lines whose words or visible form change. Sentence case is a CSS change: the source text is already in sentence case and is not edited.

| Where | Before | After | Why |
|---|---|---|---|
| How we earn, heading | Stone "01 KM / HOW WE EARN" (the h2), then the line "Partners pay us. You never do." | h2: "Partners pay us. You never do." The label is dropped. | A small label above a heading (Hallmark 54, Impeccable). The footer link still reads "How we earn". |
| Trips, heading | Stone "02 KM / TRIPS" | h2: "Trips" | Same. The number is dropped. |
| Meet-ups, heading | Stone "03 KM / MEET-UPS", then "Meet travellers on your route" | h2: "Meet travellers on your route". The label is dropped. | Same. |
| Trust, heading | Stone "04 KM / TRUST" | h2: "Why trust us" | "Trust" alone is too thin for a section heading. "Why trust us" is the line in `docs/design.md` and the footer link's label. |
| Trust, rows | Plates "CABS", "ID CHECK", "TEAM" above each title | Dropped | Decorative labels that repeat the titles (54, 67). |
| Trip card, first line | Plate "SOLO" and "4 DAYS · FROM DELHI" | "Solo, 4 days, from Delhi" | No middle-dot strings (Hallmark 63); no plate. |
| Trip card, travel row | "Travel · Cab" from 640; "Cab" alone on a phone | "Travel" then "Cab" at every width | No middle dot; one composition for every width. |
| Trips, filter line | "All travellers · from Delhi · up to ₹1,00,000 per person" | "All travellers, from Delhi, up to ₹1,00,000 per person" | No middle-dot strings (63). |
| Top bar, wordmark | "UNRAVELED" in white, "ROAD" in yellow | "Unraveled Road" in one colour | Yellow is for the loader only; no accented word (38iii). |
| Everywhere | Capitals on headings, labels and buttons | Sentence case, as typed in the source | Tracked capitals at small sizes (67). |

Nothing else changes. In particular the h1, the hero sentence (both versions), every button label, every form label and message, the footer sentence and the placeholder lines are word for word as they are now.

---

## 11. Replacement text for `CLAUDE.md`

Not applied by this phase. Replace rule 13 in the rules table with:

```markdown
| 13 | Keep the "valley bill" design system. | See below. |
```

Replace the whole section "Design system: highway signage" with:

```markdown
## Design system: "valley bill"

Full description in `docs/REDESIGN.md`; colours and every contrast number in `docs/PALETTE.md`. The parts you must not drift from:

| Item | Rule |
|---|---|
| Palette | Blue, beige and one loud colour, about 60:30:10. Sky-blue page `#c0d9f3` with pale-blue card heads `#e7f1fc`. Beige `#f6ecd5` wherever a number is worked out or typed in. Deep blue `#214375` for the top bar and footer, `#203b6e` for text. Kit-bag orange `#f97322` with dark text `#091938` on it. Crimson `#a0163e` for errors only. |
| Tokens | Colours are role tokens in `globals.css` (`--ground`, `--surface`, `--deep`, `--accent` and their inks, lines and edges). No colour value in a component. |
| Accent | Orange is the only accent, and only ever a filled shape: the primary button, the ₹0 tag, the slider thumb, the floating WhatsApp button. Never text, a border or a line. |
| Yellow | Only on the car in the loader. |
| Contrast | Calm on purpose: nothing on the page is much lighter or darker than the page. Surfaces are told apart by warmth, a soft shadow or a dashed line. No near-black, no pure white. Text still meets WCAG AA. |
| Theme | Light only. No dark theme, no toggle. |
| Brand detail | Every trip is a ticket: the trip and its total on top, a perforation, then a beige bill that ends in "You pay us" with the orange ₹0 tag and "We earn from partners" with the amount. The same tag sits in the headline. The dashed line is the only divider. |
| Type | Barlow Condensed for headings, numbers and buttons, Barlow for body, loaded with `next/font`. Sentence case everywhere: no capitals with letter-spacing. Prices use tabular figures. |
| Shape | 14 px corners on cards, panels and dialogs; 8 px on controls. One soft shadow, no borders on cards. |
| Motion | 120–300 ms and purposeful. The loader is the only decorative animation. Honour `prefers-reduced-motion`. |
| Avoid | A label above a heading, numbered sections, cards inside cards, a coloured stripe down one side of a box, icons in coloured circles, gradients, stock-photo heroes, emoji as icons (use inline SVG). |
| Loader | `site/src/components/loader/` keeps its own dark colours and is not restyled. |
```

`docs/design.md` (the "design direction" part), `site/CONTRACTS.md` (tokens and primitives), `MEMORY.md` and `BRAIN.md` will also need updating by whoever applies this. This phase did not edit them.

---

## 12. The build, in three steps

One shared foundation first, then two parts that touch different files and can run at the same time, then a short close.

### Step 0: foundation (one developer, before the parts start)

| File | Change |
|---|---|
| `site/tailwind.config.ts` | Section 3.3. |
| `site/src/app/globals.css` | The stamp (8.3), the tokens (3.1), the global classes (3.4). |
| `site/src/app/layout.tsx` | `themeColor: "#214375"`, `colorScheme: "light"`. Add `latin-ext` to the body font's subsets. Fonts otherwise unchanged. |
| `site/src/app/page.tsx` | Remove `RoadSpine` and its import. Add `on-ground` to the wrapper. Restyle the skip link: `deep` fill, `deep-ink` text. |
| `site/src/app/icon.svg` | A `#214375` rounded square with an orange `#f97322` tag and a dark `#091938` zero on it. No yellow. |
| `site/src/components/ui/Button.tsx` | Section 5.1. Variants stay named `primary` and `secondary`; sizes `md` and `lg`. |
| `site/src/components/ui/Icon.tsx` | The `aria` fix and the `alert` icon (section 7). |
| `site/src/components/ui/RoadSpine.tsx` | Delete. |

`ui/Milestone.tsx` stays until both parts have stopped importing it. After step 0 the site builds but looks half-styled; that is expected.

### Part A: the top of the page

| File | Sections |
|---|---|
| `site/src/components/TopBar.tsx` | 4.1 |
| `site/src/components/Hero.tsx` | 4.2 |
| `site/src/components/HeroBudget.tsx`, `HeroBudget.module.css` | 4.2, 5.2. Every colour in the module becomes a token. |
| `site/src/components/OnboardingDialog.tsx` | 4.11, and task F3 |
| `site/src/components/EarnStrip.tsx` | 4.3 |
| `site/src/components/FloatingWhatsApp.tsx` | 4.10 |

### Part B: trips and the rest

| File | Sections |
|---|---|
| `site/src/components/trips/TripCard.tsx` | 4.5 |
| `site/src/components/trips/TripsSection.tsx` | 4.4, 4.6. Keep `#trips-count`. |
| `site/src/components/MeetUps.tsx` | 4.7 |
| `site/src/components/Trust.tsx` | 4.8 |
| `site/src/components/Footer.tsx` | 4.9 |
| `site/src/components/CallbackDialog.tsx` | 4.12, task F1, the scroll lock |

Neither part edits the other's files, the foundation's files, or anything in section 6's "not to be opened" row. If a part needs a change to a foundation file, it asks for it rather than making it.

### Close (after both parts)

- Delete `site/src/components/ui/Milestone.tsx`.
- Run the two `grep` checks in 3.3.
- Update `site/CONTRACTS.md` (tokens, primitives, the removed `Milestone` and `RoadSpine`).
- Run everything in section 8.

---

## 13. Where the skills were overridden, or disagreed

| # | What | Decision |
|---|---|---|
| 1 | Hallmark dealt three themes (Manifesto, Garden, Sport). | Founder wins: the palette is the founder's blue, beige and one loud colour. Theme is `brand`. |
| 2 | Hallmark's font check: Barlow Condensed is the display face of its catalogue theme "Piste". It asks for a face no theme uses. | Overridden. The loader is frozen and set in this face; any other display face changes the loader or adds a third family. Anek Latin, Archivo and four others were rendered and compared before deciding. |
| 3 | Hallmark 38iii: no single accented word in a heading. | Waived once: the ₹0 tag in the headline is the named signature. |
| 4 | Hallmark 69: one fact printed in four or more sections. | Founder wins: "You pay us ₹0" and the earning are on every trip. Waived as a ledger that repeats by nature. |
| 5 | Hallmark 8: the page order matches a common template. | Waived: the order is the founder's; the composition is new. |
| 6 | Hallmark 23: accent under 5% of a screen by default, fail past 8%. Founder: 60:30:10. | Both met by treating 10 as a ceiling: orange measures 5% in the preview, and the posture is declared `committed` so the blue counts as a surface, not as accent. |
| 7 | Hallmark's imagery guidance wants photographs for a travel page. | None supplied, and no stand-ins made. Section 2.2 says where real photos would go. |
| 8 | Hallmark's image generator and Impeccable's launcher both call outside services. | Not run, as instructed. Impeccable's concept seed is recorded as none. |
| 9 | Hallmark's "ask once" step and Impeccable's discovery questions. | Not asked. Inferred: no new material; audience is Indian travellers on phones, many on tight budgets; the use is one message on WhatsApp or a call-back; the tone is calm, plain and sure of itself. |
| 10 | Hallmark 58: about 80 words a screen. | A note at this depth. No copy was cut for it. |
| 11 | Impeccable asks for card corners of 12 to 16 px; Hallmark's scaffold leaves the radius to the theme. | 14 px. No conflict in the end. |
| 12 | Both skills: no label above a heading, no numbered sections, no tracked capitals, no side stripe. The first build's road idea had all four. | The skills win over the first builder's idea (2.1). The founder did not ask for the road. |
| 13 | Project rule "150–300 ms" motion against Hallmark's 120 ms micro step. | 120 ms for hover and press only. Section 11 rewrites the rule as 120–300 ms. |

---

## 14. Not verified

- The spec has not been built. The preview shows the top bar, the hero, the Trips header and the trip card in the three palettes on a phone, and Valley on a desktop. How we earn, Meet-ups, Trust, the footer, the two dialogs and the empty state are specified here but were not drawn.
- Lighthouse was not run: there is nothing built to run it on.
- Hallmark's linter was run on the current site (the before record) and on the standalone preview. It was not run on the redesigned site. The waiver lines for 69 and 8 and the `dropped` line are untested.
- The preview was checked in headless Chrome only, at 1400 and 390 wide. No real phone, Safari or Firefox.
- Text widths for the headline at 360, 1024, 1280 and 1440 are worked out from one measured render, not measured at each width. Check the headline at 320 and 360 first.
- The negative sticky offset on the phone top bar (4.1) is a standard technique but was not tried in this codebase.
- The causes of F1 and F3 are read from the code, not reproduced.
- The loader's hand-off into a light page was not looked at.
- The palette script lives in the session scratch folder, which is temporary. Copy it somewhere durable if the numbers will need recomputing.

---

## 15. Neo-brutalist layer (2026-12-19)

Status: decided by the founder on 2026-12-19: build "a little", together with all the design review's fixes. Not applied to the code yet. Proved on the running build (`http://localhost:3240`) by injecting a stylesheet; nothing under `site/src` was edited in this phase.

The founder's words: "Take this as a reference and design the website in neo-brutalism, a little, a little. And do not use that bento grid, that is like AI slop." The reference was a magazine site with thick black outlines, hard-edged boxes, flat blue and yellow, and a heavy condensed headline.

This section sits on top of sections 1 to 14. Where it differs from them, it wins. Everything it does not mention stays as built.

### 15.0 What this section replaces

| Earlier line | Now |
|---|---|
| 1.1 and 2, "tells surfaces apart by warmth, a soft shadow and a dashed line" | Warmth, an outline, a hard shadow and a dashed line. The lightness gap between page and surfaces does not change. |
| 3.1 shape tokens: `--radius-control: 8px`, `--radius-card: 14px`, `--border-control: 1.5px`, `--shadow-card`, `--shadow-float` | 15.2 |
| 3.1 `--shadow-near`, `--shadow-far` (also in the Mist and Dusk blocks) | Removed. One solid shadow colour, `--hard`. |
| 3.1 `--text-display` on a phone, `clamp(3rem, 14vw + 0.25rem, 4.5rem)` | `clamp(2.875rem, 13.5vw + 0.25rem, 4.5rem)` (15.2) |
| 3.1 `--edge` in the four `.on-*` classes | Points at the context's ink (15.2). The `*-edge` colours stay in the palette for the dashed lines on beige. |
| 3.4 `:focus-visible`, `.panel` ("No border"), `.tag-zero`, `.field` hover, `.ur-dialog` (`border: 0`) | 15.4, `globals.css` |
| 4.1 "a `deep-alt` track with a full radius", the sliding "pill" | A squared track and a squared block (15.4, `TopBar.tsx`) |
| 4.2 slider: "Track 8 px, full radius", thumb "with a 3 px `surface` ring and a 1.5 px `surface-ink` ring" | 15.4, `HeroBudget.module.css` |
| 4.2 headline sizes "54 px at 360, 59 px at 390" | 52.6 px at 360, 56.7 px at 390, 47.2 px at 320. Desktop sizes unchanged. |
| 4.5 "a 14 px radius, `overflow: hidden` and `shadow-card`. No border." and the notch description | 15.4 `TripCard.tsx`, 15.5 |
| 4.10 "No ring around it", focus ring "2 px ... at 2 px offset" | 15.4 `FloatingWhatsApp.tsx` |
| 4.11 option row borders and the selected state | 15.4 `OnboardingDialog.tsx` |
| 4.11, 4.12, 5.1, 5.2: every "1.5 px `edge`" border and every "radius 8" | 2 px in the context's ink; radius 4 |
| 5.1 primary: "no border", pressed "moves down 1 px" | Outlined, hard shadow, pressed moves 3 px into the shadow (15.3) |
| 5.1 and 5.2 focus: "2 px ring ... 2 px offset" | 3 px ring, 3 px offset (15.3) |
| 5.2 "Select and text input ... Hover: Border `ink`" | Hover: `hover` fill. The border is already the ink. |
| 8.3 stamp, lines 1 to 3 and the 38iii waiver | 15.9 |
| Section 11 (text for `CLAUDE.md`) | 15.12 |
| Section 13 row 11 ("14 px. No conflict in the end.") | 6 px. Impeccable's 12 to 16 px is waived (15.9). |
| `docs/PALETTE.md` rules 6 and 7 and "three more values" | The dated note at the end of that file |

### 15.1 Direction

1. The construction changes, the colours do not. Every block that holds a number or takes a tap gets a 2 px outline in the deep-blue ink, squarer corners, and, if it is a container or the main action, a hard shadow with no blur. The soft shadows go.
2. It is the reference's language in this site's own colours: blue, beige and one orange at the same shares, no yellow, no black. Outlines and shadows are `#203b6e`, the colour the text already is, so the page gets firmer without getting harsher.
3. It stays "a little": one sticker (the ₹0 tag in the headline, tilted 3 degrees), the same type at the same weights, no new font, no new markup beyond a few class names.

Where I disagreed with the brief I was given: it allowed a stronger blue or a firmer beige if the outlines needed one. They did not. No colour value changes, and the measured colour share moves by under 2 points (15.8).

### 15.2 Tokens

In `site/src/app/globals.css`, inside the existing `:root` block. Replace the lines of the same name; add the new ones under `/* ---- shape ---- */`.

```css
  --text-display: clamp(2.875rem, 13.5vw + 0.25rem, 4.5rem);  /* h1 second line: 47 px at 320, 53 px at 360, 57 px at 390. The outlined, tilted tag is 10 px wider than the old one. */

  /* ---- shape ---- */
  --radius-control: 4px;   /* buttons, inputs, chips, option rows, the switch block, the tag in a bill row */
  --radius-card: 6px;      /* tickets, panels, dialogs, the switch track */
  --radius-pill: 999px;    /* the floating button only */
  --border-hair: 1px;      /* decorative rules, with a *-line colour */
  --border-control: 2px;   /* THE outline: every control and every container, in the context's ink */
  --border-strong: 2px;    /* error field, lane dashes. Same width as the outline, so a border never changes width between states. */
  --ring-width: 3px;       /* the focus ring is thicker than any outline... */
  --ring-offset: 3px;      /* ...and stands clear of it */
  --hard: var(--ground-ink);                 /* the one colour of hard shadows */
  --shadow-card: 4px 4px 0 var(--hard);      /* tickets, panels */
  --shadow-float: 6px 6px 0 var(--hard);     /* dialogs */
  --shadow-control: 3px 3px 0 var(--hard);   /* the primary button, option rows, the floating button, the headline tag */
  --press: 3px;            /* how far a pressed block moves: all the way into its shadow */
```

Delete `--shadow-near` and `--shadow-far` from `:root` and from the `[data-theme="mist"]` and `[data-theme="dusk"]` blocks. The desktop `--text-display` in the `min-width: 1024px` block is unchanged.

In the four context classes, change only `--edge`:

```css
.on-ground     { ... --edge: var(--ground-ink);  ... }
.on-ground-alt { ... --edge: var(--ground-ink);  ... }
.on-surface,
.panel,
.ur-dialog     { ... --edge: var(--surface-ink); ... }   /* --lane stays var(--surface-edge) */
.on-deep       { ... --edge: var(--deep-ink);    ... }
```

and the root alias: `--edge: var(--ground-ink);`. Because every component already draws its border with `border-control border-edge`, this one change gives every quiet button, field, chip and option row its 2 px ink outline with no class edits.

In `site/tailwind.config.ts`, one addition:

```ts
boxShadow: { card: "var(--shadow-card)", float: "var(--shadow-float)", control: "var(--shadow-control)" },
```

Nothing else in the mapping changes. No font is added; `layout.tsx` is not touched.

### 15.3 The rules

| Rule | |
|---|---|
| Outline | 2 px solid, in the context's ink (`ground-ink` or `surface-ink`, both `#203b6e`; `deep-ink` `#f9efdb` in the top bar). On: tickets, panels, dialogs, both button recipes, fields, the +91 box, chips, option rows, the ₹0 tag, the slider's track and thumb, the floating button. Never on a section, a row of text, the top bar or the footer. One width everywhere: no 1 px and no 3 px outline. |
| Hard shadow | `box-shadow` with an offset down and right and zero blur, in `--hard`. 4 px on tickets and panels, 6 px on dialogs, 3 px on the primary button, option rows, the floating button and the headline tag, 2 px on the slider thumb. Nothing else has a shadow. Quiet buttons, fields, chips, the switch and icon buttons are flat. |
| No soft shadow | No shadow with a blur anywhere outside `components/loader/`. Never a soft and a hard shadow on one page. |
| Corners | 6 px on containers, 4 px on controls. The floating button and the ticket's notches are the only round shapes. |
| Flat colour | No gradient, no tint overlay. (The slider track's two-colour `linear-gradient` is a hard stop, not a fade.) |
| Hover | One signal, the colour change that exists today. No lift, no shadow change. Cards have no hover: they are not links. |
| Pressed | A block with a shadow moves `translate(3px, 3px)` and loses its shadow, so it lands exactly where the shadow was. `transform` and `box-shadow` only; nothing that changes layout is animated. A quiet button keeps its 1 px nudge. Duration `--dur-micro`. |
| Selected | A chosen option row stays pressed: moved 3 px, no shadow, `surface-sunken` fill. A chosen chip is filled with the ink, as today. |
| Disabled, or `aria-disabled` | Flat (no shadow), no movement, 55% opacity, not-allowed cursor. |
| Focus | `outline: 3px solid var(--ring); outline-offset: 3px`, instant. A focused block lies flat: it drops its hard shadow while the ring is on, so the ring never merges with the shadow. The ring is told from an outline by its width (3 against 2), by the 3 px gap, and by the missing shadow. |
| Sticker | Exactly one: the ₹0 tag in the hero headline, rotated 3 degrees anticlockwise with a 3 px hard shadow. It is the promise, not decoration. The tag everywhere else (bill rows, How we earn, the pop-up) is outlined and straight. Nothing else on the site is rotated. |
| Type | Unchanged: Barlow Condensed 600 and 700, Barlow 400 and 600, sentence case. No capitals, no weight 800. |
| Colour | Unchanged. Orange is still only a fill. The outline round an orange shape is the ink, not a second accent. |

### 15.4 Changes by file

"Inherits" means the file needs no edit: the token changes in 15.2 restyle it. Class strings are complete replacements for the string named.

**`site/src/app/globals.css`**

- The stamp: 15.9.
- Tokens and context classes: 15.2.
- `:focus-visible`: `outline: var(--ring-width) solid var(--ring); outline-offset: var(--ring-offset);`
- `.panel`: add `border: var(--border-control) solid var(--ink);`. Change its comment from "No border" to "Outlined".
- `.ur-dialog`: replace `border: 0;` with `border: var(--border-control) solid var(--ink);`.
- `.tag-zero`: add `border: var(--border-control) solid var(--ink);` and change `border-radius: 0.14em` to `0.1em`.
- `.tag-zero-row`: `border-radius: var(--radius-control);` (was `6px`).
- New, after `.tag-zero-row`:
  ```css
  /* The one sticker on the site: the tag in the hero headline. Add next to tag-zero. */
  .tag-zero-sticker {
    transform: rotate(-3deg);
    box-shadow: var(--shadow-control);
    margin-inline: 0.06em 0.1em;
  }
  ```
- `.field`: `transition: background-color var(--dur-micro) var(--ease-out);` and, in the hover block, `.field:hover { background-color: var(--hover); }` in place of the border-colour change. Its border needs no edit (it is `var(--border-control) solid var(--edge)`). `.field[aria-invalid="true"]` keeps `var(--border-strong) solid var(--danger)`: the same 2 px.

**`site/tailwind.config.ts`**: the `control` shadow in 15.2.

**`site/src/components/ui/Button.tsx`**

```ts
const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-display font-bold tracking-button transition-[color,background-color,transform,box-shadow] duration-micro ease-out disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55';

const variants = {
  primary:
    'border-control border-ink bg-accent text-accent-ink shadow-control hover:bg-accent-hover focus-visible:shadow-none active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-accent-pressed active:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:bg-accent disabled:shadow-none aria-disabled:translate-x-0 aria-disabled:translate-y-0 aria-disabled:bg-accent aria-disabled:shadow-none',
  secondary:
    'border-control border-edge text-ink hover:bg-hover active:translate-y-px active:bg-hover disabled:translate-y-0 disabled:bg-transparent aria-disabled:translate-y-0 aria-disabled:bg-transparent',
};
```

Sizes are unchanged: `min-h` is measured with the border, so heights stay 44, 48 and 52 px. The primary is 4 px wider than before (its two borders). Update the two comments: primary is "the orange block", pressed "moves into its shadow".

**`site/src/components/trips/TripCard.tsx`**

- The `<article>`: `on-ground-alt flex h-full flex-col rounded-card border-control border-ink bg-ground-alt shadow-card`. `overflow-hidden` goes: the notches must reach the card's outer edge, and nothing needs clipping (the head and foot have no fill of their own; the beige bill is in the middle).
- The three zones lose `lg:px-5`: head `flex flex-1 flex-col px-4 pb-5 pt-4`, bill `on-surface bg-surface px-4 pb-4 pt-3 lg:pt-4`, foot `flex flex-wrap gap-2 p-4`. The outline supplies the 2 px. Measured at 1440: the content is 310.7 px wide (306.7 before), so "₹11,200 per person, door to door" stays on one line in a three-column row. With the border and the old padding it wrapped on two of the first three cards.
- The perforation `<div>`:
  ```
  lane relative z-[1] before:absolute before:-left-[11px] before:-top-2 before:h-[18px] before:w-[18px] before:rounded-full before:border-control before:border-ink before:bg-ground before:[clip-path:inset(0_0_0_50%)] after:absolute after:-right-[11px] after:-top-2 after:h-[18px] after:w-[18px] after:rounded-full after:border-control after:border-ink after:bg-ground after:[clip-path:inset(0_50%_0_0)]
  ```
- The two foot buttons: `!px-3` becomes `!px-2.5` on both, and the comment's arithmetic changes: at 10 px the pair needs 288 px and a 360 px phone leaves 292 (328 less 4 of outline and 32 of padding). Measured: one row at 360.
- Everything else in the file stays, including the 1 px rule above "You pay us" (it darkens slightly because `--edge` is now the ink at 45%).
- Height at 390: 508 px (500 before).

**`site/src/components/trips/TripsSection.tsx`**: inherits. The empty-state `.panel` is outlined; "Show all" and "Raise budget" follow the button recipes. The grid stays one, two and three equal columns of identical tickets (15.6).

**`site/src/components/TopBar.tsx`**

- Line 59, the track: `rounded-full` becomes `rounded-card`.
- Line 64, the sliding block: `rounded-full` becomes `rounded-control`. Rename "pill" to "block" in the two comments.
- Line 88, the ring span: `pointer-events-none absolute inset-0 rounded-control outline-offset-[var(--ring-offset)] outline-ink peer-focus-visible:outline peer-focus-visible:outline-[length:var(--ring-width)]`.
- The header, the wordmark and the Personalise button stay. The top-bar "Call me back" inherits a 2 px `deep-ink` outline and stays flat. No outline and no shadow on the bar itself.

**`site/src/components/Hero.tsx`**: the tag in the `<h1>` becomes `<span className="tag-zero tag-zero-sticker">`. Nothing else. The panel, the select and the two buttons inherit.

**`site/src/components/HeroBudget.tsx`**: no change.

**`site/src/components/HeroBudget.module.css`**

- `.range`: `border-radius: var(--radius-control);`
- Track (WebKit):
  ```css
  .range::-webkit-slider-runnable-track {
    box-sizing: content-box;
    height: 0.5rem;
    border: var(--border-control) solid var(--surface-ink);
    border-radius: var(--radius-control);
    /* A hard stop, not a fade: filled up to the thumb's centre, empty beige after it. */
    background: linear-gradient(
      to right,
      var(--surface-ink) calc(1rem + (100% - 2rem) * var(--frac)),
      var(--surface) calc(1rem + (100% - 2rem) * var(--frac))
    );
  }
  ```
- Thumb (WebKit and `-moz-range-thumb` alike): keep the size, `margin-top` and transition; replace the border, radius and shadow with `border: var(--border-control) solid var(--surface-ink); border-radius: var(--radius-control); box-shadow: 2px 2px 0 var(--surface-ink);`. Comment: "The thumb: an orange square block with the outline and a 2px hard shadow."
- Firefox track: `.range::-moz-range-track { box-sizing: content-box; height: 0.5rem; border: var(--border-control) solid var(--surface-ink); border-radius: var(--radius-control); background: var(--surface); }` and `.range::-moz-range-progress { height: 0.5rem; background: var(--surface-ink); }` (no radius). Not checked in Firefox (15.13).
- Focus: `box-shadow: 0 0 0 3px var(--surface), 0 0 0 6px var(--surface-ink);` on both thumbs. The input still has no outline of its own.
- Hover and pressed colours stay.

**`site/src/components/OnboardingDialog.tsx`**

- Line 137, the step dashes: drop `rounded-full` (`h-1 w-8` and the colour).
- Lines 171 to 172, the option rows:
  ```ts
  className={`flex min-h-14 items-center gap-3 rounded-control border-control border-edge px-4 text-left transition-[color,background-color,transform,box-shadow] duration-micro ease-out hover:bg-hover focus-visible:shadow-none active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-hover active:shadow-none ${
    who === type ? 'translate-x-[var(--press)] translate-y-[var(--press)] bg-surface-sunken' : 'shadow-control'
  }`}
  ```
- The dialog, the tag in the promise line, the select, the slider and the foot buttons inherit. F3's focus move is untouched.

**`site/src/components/CallbackDialog.tsx`**

- Line 252, the chip: replace `peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2` with `peer-focus-visible:outline-[length:var(--ring-width)] peer-focus-visible:outline-offset-[var(--ring-offset)]`. The rest of the string stays.
- Everything else inherits: the dialog's outline and shadow, 2 px ink fields, the +91 box, the chips' borders, the submit block. The error states already use 2 px, so no border changes width.

**`site/src/components/FloatingWhatsApp.tsx`**

```
fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full border-control border-ink bg-accent text-accent-ink shadow-control transition-[background-color,transform,box-shadow] duration-micro ease-out hover:bg-accent-hover focus-visible:shadow-[0_0_0_9px_var(--ground-alt)] active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-accent-pressed active:shadow-none
```

It stays round. The pale halo under the focus ring grows from 6 to 9 px so that it shows on both sides of the 3 px ring; over the deep footer the ring is then a dark band between two pale ones. The dashed placeholder marker inside is unchanged. Update the comment.

**`site/src/components/EarnStrip.tsx`, `MeetUps.tsx`, `Trust.tsx`, `Footer.tsx`, `app/page.tsx`, `app/layout.tsx`, `ui/Icon.tsx`**: inherit, no edits. How we earn becomes one outlined panel with a hard shadow and an outlined, straight tag. Meet-ups and Trust stay rows of type on the page with no boxes; their "Ask on WhatsApp" buttons get the 2 px outline; the boxed placeholder cab name keeps its dashed border, now in the ink. The footer and the top bar are the two solid blocks of the page and get nothing.

### 15.5 The notches and the dashed lines

- **The notches stay, and take the outline.** Today each notch is a page-coloured circle clipped by the card. Under an outline that would read as a dot inside the border. Instead each circle is centred on the card's outer edge, carries the same 2 px ink border, and shows only its inner half (`clip-path`). It covers the straight outline with page colour and draws a curve in its place, so the outline itself appears punched. On the right the hard shadow runs straight behind the notch, which is what a real punched card over its shadow does.
- **The dashed lines stay as they are**: the perforation, the line under the bill, the lines between sections and between rows, the line in the budget panel. Same colours (`--lane`), same 2 px, same dash. They are the one soft line inside the hard boxes, and they are still the loader's road. They stop at the inside of an outline and never run under or through one.
- No solid rule replaces a dashed one, and no dashed line becomes an outline. The only dashed borders are the two placeholders (the cab name, the floating button's marker).

### 15.6 No bento

- No mosaic of unequal tiles anywhere. Trips are one, two or three equal columns of the identical ticket. Every other section is one column of content, or a heading beside one list.
- No tile spans two columns or two rows, no "feature" card larger than its neighbours, no grid cell that holds only a number or a word.
- Also out, because they are what makes this style read as generated: rotation on anything but the headline tag; more than the three palette colours as block fills; a marquee or any moving strip; stickers, stars, arrows or badges that carry no fact; emoji; a category label boxed above a card title (Hallmark 54); capitals; a hard shadow on every element; a hover lift on cards.

### 15.7 How this meets the design review's fixes

The review is `site/.qa/redesign/tests/design/REPORT.md`. Nothing here contradicts a fix in it. Interactions:

| Fix | Interaction |
|---|---|
| B1 (hide the floating button on phones while the hero or Trips are in view) | Compatible. Hide it with `opacity` and `visibility` (add `opacity` to its transition list), not with a transform: its press uses `translate`. The outline, shadow and press apply whenever it is shown. `little-top-390-b1.png` is the first phone screen as it will look after B1. |
| I1, M5 (call-back form states) | None. The error border is 2 px and so is the resting border now, so a field no longer changes border width when it turns red. |
| I2 (gate 79, the stamp line, gate 9) | Keep I2's `dropped onClick={finish}` stamp line; 15.9 changes other lines. The hero panel is 4 px wider and taller with its outline: re-measure gates 44c and 79 after I2's change and this one together. |
| I3 (scrim to 40%, wait 400 ms) | Helps each other. On the lighter scrim the beige dialog measures only 2.38 to 1 against the dimmed page (3.50 today); the dialog's ink outline measures 3.93 to 1 there and carries the edge. |
| I4 (price caption on its own line on narrow cards) | Compatible. This section removes `lg:px-5` from the same file; apply both. Where I4 leaves the caption beside the price (wide cards), the content width is now 4 px more than today, not less. |
| I5 | Use 15.12, not section 11, for `CLAUDE.md`. `site/CONTRACTS.md` also needs the tokens in 15.2. |
| M1 (320, the switch) | Compatible. The selected option is a 4 px-radius block now; the padding fix is still needed. |
| M3 (remove the doubled dashed lines) | Compatible, and wanted: 15.5 keeps every other dashed line. |
| M6 (DOM order of the switch) | None. |
| M8 (a drawn chevron on the select) | Draw it in `--ink` with a 2 px stroke and square ends. Put it in `background-image`; the field's new hover uses `background-color` only, so the two do not collide. |
| M9 (`caret-color`) | None. |
| "What works and must be kept": the ticket with punched notches | Kept (15.5). The one right edge of the bill is untouched. |
| "Every tab stop shows a 2 px ring", "pressed primary moves down 1 px" | Both change on purpose: 3 px ring at 3 px, and a 3 px diagonal press. The review's checks for them need the new numbers. |

### 15.8 Measured

All on the running build with `neo-little.css` injected, in headless Chrome. Script: `site/.qa/redesign/neo/shoot.mjs`; output: `site/.qa/redesign/neo/checks-little.txt`. Sizes and widths: `site/.qa/redesign/neo/measure.mjs`.

| Check | 320 | 360 | 390 | 1440 |
|---|---|---|---|---|
| Sideways scroll (`scrollWidth - clientWidth`) | 0 | 0 (page and pop-up) | 0 (page, pop-up, call-back) | 0 |
| Hard shadows on screen (`box-shadow` does not add to `scrollWidth`, so each box's right edge plus its offset is checked) | furthest 308 of 320 | 348 of 360 | 378 of 390 | 1427 of 1440 |
| Controls under 44 x 44 | none | none | none (page, pop-up, call-back) | not checked: pointer |
| Headline's second line | one line at 47.2 px, ends at x 296 of 304 | one line at 52.6 px, ends at 328 of 344 | 56.7 px (58.6 today); one line, seen in the picture | 98.4 px, as today; one line, seen in the picture |
| The two card buttons | not measured | one row (second ends at x 326, card at 344) | not measured; the card is 30 px wider than at 360 | not measured; the content is 19 px wider than at 360 |
| Ticket rows | | | | perforations level across a row; every total has its caption beside it |

Page length at 390: 6,773 px (6,689 today, +1.3%). A ticket at 390: 508 px (500).

Colour share, same classifier as the design review (`tests/design/colour.py`):

| Screen | Blue | Beige | Orange |
|---|---|---|---|
| Phone, first screen, 390 x 844, today | 56.8% | 35.0% | 7.5% |
| The same with this layer | 58.4% | 34.1% | 6.9% |
| The same with this layer and B1 | 58.8% | 34.1% | 6.5% |
| Phone, whole page, today | 65.0% | 31.0% | 3.3% |
| The same with this layer | 65.7% | 30.7% | 3.0% |
| Desktop, first screen, with this layer | 83.1% | 14.4% | 2.1% |

Yellow: 0.01% of a screen, the same anti-aliasing pixels as before.

Contrast (WCAG 2). No colour value is new; these are the pairs that are new uses.

| Line or ring | Against | Where | Needs | Ratio |
|---|---|---|---|---|
| Ink outline and hard shadow `#203b6e` | `ground` `#c0d9f3` | Tickets, panels, quiet buttons, the primary button's edge, the floating button, the headline tag, on the page | 3 | 7.56 |
| Ink outline | `ground-alt` `#e7f1fc` | Quiet button in a ticket's foot; the ticket's own outline against its fill | 3 | 9.62 |
| Ink outline | `surface` `#f6ecd5` | Panels, dialogs, fields, chips, option rows, the slider, the tag in a bill row | 3 | 9.35 |
| Ink outline | `surface-sunken` `#ecdec2` | The +91 box, a chosen option row | 3 | 8.26 |
| `deep-ink` outline `#f9efdb` | `deep` `#214375` | "Call me back" in the top bar | 3 | 8.66 |
| Ink outline | `accent` `#f97322` | Inner side of the outline on an orange block | none (see below) | 3.92 |
| Ink outline | `accent-hover`, `accent-pressed` | The same, hovered and pressed | none | 3.29, 2.92 |
| Ink outline of the dialog | the dimmed page, `#617fa7` at today's scrim, `#809dc1` after I3 | The pop-up's and the form's edge | 3 | 2.67 today, 3.93 after I3 |
| Beige dialog fill | the same | | 3 | 3.50 today, 2.38 after I3 |
| Focus ring, 3 px | every ground, as in `docs/PALETTE.md` | | 3 | 7.56, 9.35, 8.66 |
| Ink outline of the floating button | `deep` (over the footer) | | none | 1.11 |

- An orange block is identified against the page by its outline (7.56) and by its fill; the outline against its own fill is not the boundary of the control, so it has no minimum. It is listed because the pressed value, 2.92, is under 3 for the instant of a press.
- A dialog is identified by whichever of its fill and its outline is stronger against the dimmed page: the fill today (3.50), the outline after I3 (3.93). Both pass.
- Over the footer the floating button's outline and shadow vanish into the deep blue. The orange fill carries it there (3.53 to 1), as it does today, and its focus state has the pale halo.
- Text contrast is unchanged everywhere.

### 15.9 The two skills

**Hallmark.** Its catalogue has a brutalist theme, `Brutal`: near-white paper, near-black 3 px rules, zero radius, capitals in Libre Franklin 900, an acid-yellow fill, and "never a shadow, blurred or hard-offset". This page is not that theme and must not become it: the yellow breaks the founder's colour rule, the black and white break the "not so much contrast" rule, and its facts-in-cells range is a bento. The theme stays `brand`. What this layer takes from the reference (outlines, hard shadows) is judged by Hallmark's gates, which do not forbid either.

| Gate | What it asks | How this layer stands |
|---|---|---|
| 10a | No `transition: all`; no animated layout | Transition lists name `color`, `background-color`, `transform`, `box-shadow`. Passes. |
| 11 | One hover signal; no hover on a non-interactive element | Hover is the colour change only. Cards have none. Passes. |
| 12 | No bounce | The press uses the existing ease-out. Passes. |
| 15, 26a | Focus ring instant, 3 to 1 or better, nothing removed without a replacement | `outline`, not transitioned; 7.56 to 9.35. Passes. |
| 26b | Pressed and disabled states | Both defined (15.3). Passes. |
| 27 | Reduced-motion fallback for transform transitions | The global block in `globals.css` already cuts every transition. Passes. |
| 39a | Border width constant between states; ring by `outline`; input as tall as its button | Better than before: resting, selected and error borders are all 2 px. Passes. |
| 39b | Controls 44 to 52 px | Unchanged. Passes. |
| 3 | No thick coloured stripe down one side of a card; no icon tiles | A full outline is not a side stripe, and a hard shadow shows on two sides. Tickets are not icon tiles. Passes. |
| 4 | No card inside a card | The outlined things inside a ticket or a dialog are controls. The bill is not boxed. Passes. |
| 23 | Accent under 8% of a screen | 6.9% on the first phone screen, down from 7.5%. Passes. |
| 29 | No glow | None. Passes. |
| 38iii | No accented word in a heading | Already waived for the tag. The tilt makes it more of one; the waiver's guard (once, in the hero, the named signature) still holds. Waiver reworded below. |
| 48 | No colour value outside the tokens | Every new rule uses a token. Passes. |
| 54, 63, 66 | No label above a heading, no arrow glued to a button, no decoration text | The reference's small boxed labels and arrow buttons were not copied. Passes. |
| 55a, 67 | Capitals | None. Passes. |
| 24b | Off-scale spacing, three nudges at most | One: `!px-2.5` on the two card buttons, replacing `!px-3`. Inside the guard. |
| 72 | Text clear of a filled box's edges | The tag's padding is unchanged and the outline adds 2 px. Passes. |
| F7 | One container recipe on six or more selectors | The outline and shadow live in tokens and two CSS classes (`.panel`, `.ur-dialog`); everywhere else they are utility classes. Do not copy the recipe into more CSS selectors. |
| 44c, 79, 9 | The hero's height and the seams | Not changed by this layer; still open from the review (I2). |

New stamp text. Replace lines 1 to 3 and the 38iii line; keep the critique line, the other waivers, the two `dropped` lines and the line I2 adds. Then add the last comment below the stamp block (it is a note, not a stamp line):

```css
/* Hallmark · shape: kept · genre: editorial · theme: brand · redesign: full
 * paper: oklch(87.5% 0.045 250) · accent: oklch(70.5% 0.185 46) · display: Barlow Condensed · body: Barlow · hero: counter · nav: kept · footer: kept · signature: the zero bill, an orange rupee-zero tag on a ticket-shaped trip card, outlined in the ink with a hard shadow
 * axes: light/display-condensed/warm · posture: committed · contrast: pass · fold: pass · v2.0.0 */
/* Hallmark · waive 38iii · the tag is in the hero head once, tilted three degrees · the rupee-zero tag is the page's named signature and repeats on every trip */
/* Neo-brutalist layer, "a little" (docs/REDESIGN.md section 15): 2px outlines and hard shadows in the ink, 6px and 4px corners, one tilted tag.
   The founder asked for it with a reference picture. The theme stays brand: Hallmark's Brutal theme (no shadow at all, zero radius, a yellow fill) is not this page. */
```

The comment in `HeroBudget.module.css` that points at the stamp stays. No new Hallmark waiver is needed as far as the gates can be read; the linter has not been run on this layer because it reads the source, which is not changed yet (15.13).

**Impeccable.** Used as written guidance; its launcher and detector were not run.

| Rule | Where | How this layer stands |
|---|---|---|
| "Hard offset shadows outside a genuinely neobrutalist world" | `craft-floor.md`, Refuse | A default, not a ban, and "a pinned brief overrides anything here except a ban". The founder pinned the style with a reference. **Waived on the record**: the hard shadow is this layer's one depth device, used on six kinds of element and nowhere else. |
| "Depth: shadows carry an offset and soft blur" | `craft-floor.md`, Verify | **Waived** for the same reason. The part of the rule that matters here is kept: no zero-offset halo. |
| "Declare elevation once: border or shadow. Card radii 12 to 16 px" | `craft-floor.md`, codex block | **Waived**. Outline plus hard shadow is one declared device, not a ghost border under a soft shadow, which is what the rule is aimed at. Radii are 6 and 4 px because the style is squarer by definition. Section 13 row 11 is superseded. |
| No bar down one side of a rounded box (ban) | `craft-floor.md` | Not broken: outlines are full, and nothing has a one-sided border or an inset shadow. |
| No kicker above a heading (ban); no section numbers | `craft-floor.md` | Not broken: the reference's labels were not copied. |
| "Do not add colours, fonts, radii, shadows or system primitives the surface does not already own ... ask, and name the exact addition" | `bolder.md` | The founder asked. The additions, named: one outline width, one shadow colour at four offsets, one press distance, two radii replacing two. No colour, no font. |
| "Amplify what the system already owns"; "if every element got louder, the section got flatter" | `bolder.md` | The tag, the ticket and the dashed road are the things made firmer. Quiet buttons, fields, chips, the switch, Meet-ups and Trust stay flat so the blocks read. |
| Contrast 4.5 and 3; states; focus; no text overflow | `craft-floor.md`, Verify | 15.8. |

### 15.10 Checks the build must pass

Everything in section 8 still applies. In addition:

1. `grep -rn "shadow-near\|shadow-far" site/src` returns nothing. `grep -rn "blur\|rounded-full" site/src --include=*.tsx --include=*.css` returns only `components/loader/`, the floating button (two `rounded-full`) and the ticket's two notches.
2. From `site/`, with the build running: `QA_BASE=http://localhost:<port> node .qa/redesign/neo/shoot.mjs built` (no stylesheet argument). Every line is `ok`; the hard-shadow lines must report a furthest right edge above zero (zero means no hard shadow was found); the card buttons are on one row at 360.
3. Compare `built-top-390.png`, `built-card-390.png`, `built-popup-390.png`, `built-callback-390.png`, `built-top-1440.png` and `built-trips-1440.png` with the `little-*` pictures of the same name. They should match, apart from what the review's fixes change.
4. Keyboard: the ring is 3 px at 3 px on every stop, and a focused orange block has no shadow (`little-focus-390*.png` show the four cases: the primary, a switch option, a chip, the floating button over the footer).
5. Press and hold the primary button with a mouse and with a finger: it moves down and right by 3 px and the shadow is gone; nothing around it moves.
6. With reduced motion on, the press still happens but is not animated.
7. Hallmark's linter (8.3): no new FAIL or REFLEX against the review's run.
8. Lighthouse (8.2): unchanged targets. This layer adds no font, no image and no script; expect no measurable change.

### 15.11 The alternate: "more"

Not chosen. Kept so the founder can ask for it later. It was proved the same way (`neo-more.css` injected after `neo-little.css`; pictures `more-*.png`).

```css
:root {
  --radius-control: 0px;
  --radius-card: 0px;
  --border-control: 3px;
  --border-strong: 3px;
  --ring-offset: 4px;
  --shadow-card: 6px 6px 0 var(--hard);
  --shadow-float: 8px 8px 0 var(--hard);
  --shadow-control: 4px 4px 0 var(--hard);
  --press: 4px;
}
/* dashes in the ink */
:root, .on-ground, .on-ground-alt { --lane: var(--ground-ink); }
.on-surface, .panel, .ur-dialog   { --lane: var(--surface-ink); --lane-alpha: 1; }
```

Beyond the tokens it needs: `h1` and `h2` in capitals at weight 800 with line-height 1.02 (Hallmark 55a) and a smaller display size so "YOU PAY US ₹0." stays on one line (`clamp(2.75rem, 13vw, 4.5rem)` on phones, `clamp(3.75rem, 5.2vw + 0.5rem, 5.5rem)` from 1024); Barlow Condensed 800 added in `layout.tsx` (two files, 22.5 KB and 14.5 KB as Google serves them); a hard shadow on quiet buttons too; a square floating button; a second sticker on the tag in How we earn; 12 px between the two card buttons.

Why it was not recommended: it adds a font; on a 360 px phone the two card buttons no longer fit on one row; the desktop headline drops from 98 to 83 px, which makes the review's open hero finding (gate 79) worse; and capitals bring back what section 2.1 removed as the largest source of harshness after colour.

### 15.12 Replacement text for the "Design system" section of `CLAUDE.md`

Not applied by this phase. It replaces the text in section 11. Rule 13 in the rules table becomes:

```markdown
| 13 | Keep the "valley bill" design system and its neo-brutalist layer. | See below. |
```

Replace the whole section "Design system: highway signage" with:

```markdown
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
```

### 15.13 Evidence, and what is not verified

Evidence, all in `site/.qa/redesign/neo/`: `shoot.mjs` (the script), `neo-little.css` and `neo-more.css` (the injected stylesheets; each rule names the file that will carry it), `checks-now.txt`, `checks-little.txt`, `checks-more.txt`, `measure.mjs` (sizes and widths), `font/` (Barlow Condensed 800, needed only to reproduce "more": `NEO_FONT_DIR=.qa/redesign/neo/font`), and the pictures `now-*`, `little-*`, `more-*` (16 each). The founder's preview is `.superpowers/brainstorm/2637402-1797662431/content/neo-preview-v3.html`.

Not verified:

- **The class strings in 15.4 have not been compiled.** The proof used plain CSS selectors on the running build, not these Tailwind classes. The values are the same; the arbitrary-value classes (`outline-[length:var(--ring-width)]`, `before:[clip-path:inset(0_0_0_50%)]`, `transition-[...]`, `shadow-[0_0_0_9px_var(--ground-alt)]`) and the variant order (`aria-disabled` after `active`) are standard Tailwind 3 but were not built here. Check 15.10 item 3 is what catches a slip.
- Firefox and Safari. Everything is headless Chrome with phone emulation. The slider's Firefox rules are written from the WebKit ones and were not rendered. No real phone.
- The slider at a middle value: the pictures show it at its maximum. The fill may end up to 2 px from the thumb's centre, under the thumb.
- Hallmark's linter and Lighthouse on this layer: both read the built site, which does not have it yet.
- Mist and Dusk with this layer. Mist should hold (its ink is nearly the same blue). In Dusk the ink is cream, so outlines and shadows would be light on a mid-blue page: untested, and probably wrong.
- The states that need a webhook ("Sending…", "Request sent"), the not-sent box and the empty state were not shot with the layer. They use the same tokens and recipes.
- The chosen option row (pressed in) was not shot: it only shows when a visitor goes back to step 1.
- The outline's width on a 1x desktop screen is a true 2 px; on phones it is 2 CSS px. The review noted today's 1.5 px draws as 1 px in emulation; that problem goes away.
