Status: chosen for the redesign on 2026-12-19, replacing the first proposal, which the founder found too contrasty. Not applied to the code yet.

# Palette: Valley

The founder's rule: blue and beige are the two main colours, plus one loud colour, at about 60:30:10. Yellow stays only on the car in the loader. The first proposal met that rule with a near-black navy page under light sand cards, and the founder found it too contrasty. This one keeps the same three colours and takes the harshness out.

Every number in this file is computed by `/tmp/claude-1000/s/682676205837/scratchpad/redesign/palette.mjs` (OKLCH to sRGB, WCAG 2 contrast). Nothing is estimated. The build spec is `docs/REDESIGN.md`; it carries the same tokens as CSS ready to paste.

## What changed from the first proposal

| | First proposal (rejected) | Valley (chosen) |
|---|---|---|
| Page | Near-black navy `#0c2054` | Light sky blue `#c0d9f3` |
| Cards | Light sand `#ecdfc5` on the dark page | Beige `#f6ecd5` beside a pale blue `#e7f1fc`, both close to the page in lightness |
| How surfaces are told apart | A lightness jump of 0.642 | Warmth (blue against beige), a soft shadow and a dashed line. The lightness jump is 0.070 |
| Darkest colour | `#071638`, close to black | `#214375`, a mid-deep blue, used only for the top bar, the footer and text |
| Lightest colour | `#f7f0e1` | `#f9efdb` and `#e7f1fc`. No pure white anywhere |
| Loud colour | Orange `#ff6a1f`, also used as text and thin lines | Orange `#f97322`, as a filled shape only, with dark blue text on it |

Why a light page: most visitors are on inexpensive Android phones, often outdoors or in transit, in daylight. A light page with dark blue text stays readable there. It is also where the loader ends: the car drives out of a dark tunnel into a snow valley under a blue sky, and the page that follows is that sky.

## Role tokens

Tokens are named by the job they do, not by their colour, so a palette swap is one block of CSS variables. Each ground (`ground`, `surface`, `deep`) has its own ink, muted ink, line and edge.

| Token | Hex | OKLCH | Used for |
|---|---|---|---|
| `--ground` | `#c0d9f3` | `oklch(0.875 0.045 250)` | The page background. |
| `--ground-alt` | `#e7f1fc` | `oklch(0.955 0.018 250)` | The head and foot of a trip card. Hover fill for quiet buttons on the page. |
| `--ground-ink` | `#203b6e` | `oklch(0.36 0.095 262)` | Headings and body text on ground and ground-alt. |
| `--ground-ink-muted` | `#3f597f` | `oklch(0.46 0.07 258)` | Secondary text on ground and ground-alt. |
| `--ground-line` | `#94adca` | `oklch(0.74 0.05 252)` | Hairlines and lane dashes on blue. Decoration only, never the only sign of a control. |
| `--ground-edge` | `#5776a0` | `oklch(0.56 0.075 256)` | Border of quiet buttons and controls on blue. |
| `--surface` | `#f6ecd5` | `oklch(0.945 0.032 86)` | Beige: the bill on a trip card, the budget panel, the How we earn bill, dialogs, the selected switch pill. |
| `--surface-sunken` | `#ecdec2` | `oklch(0.905 0.04 84)` | Hover and selected fills on beige, the +91 box. |
| `--surface-ink` | `#203b6e` | `oklch(0.36 0.095 262)` | Headings and body text on beige. |
| `--surface-ink-muted` | `#485b7d` | `oklch(0.47 0.06 262)` | Secondary text on beige. |
| `--surface-line` | `#d6c5a7` | `oklch(0.83 0.045 82)` | Hairlines on beige, the empty part of the slider track. Decoration only. |
| `--surface-edge` | `#8c7755` | `oklch(0.58 0.055 78)` | Border of inputs, chips and option rows on beige. Lane dashes on beige. |
| `--deep` | `#214375` | `oklch(0.385 0.095 258)` | The top bar and the footer. |
| `--deep-alt` | `#345684` | `oklch(0.45 0.085 256)` | The switch track. Hover fill on deep. |
| `--deep-ink` | `#f9efdb` | `oklch(0.955 0.028 86)` | Text on deep. |
| `--deep-ink-muted` | `#bed4eb` | `oklch(0.86 0.04 250)` | Secondary text on deep, unselected switch labels. |
| `--deep-line` | `#4a6a97` | `oklch(0.52 0.08 256)` | Hairlines on deep. Decoration only. |
| `--deep-edge` | `#8aa8ca` | `oklch(0.72 0.06 252)` | Border of quiet buttons on deep. |
| `--accent` | `#f97322` | `oklch(0.705 0.185 46)` | The one loud colour. A fill only: primary button, the rupee-zero tag, the slider thumb, the floating WhatsApp button. |
| `--accent-hover` | `#ea630c` | `oklch(0.66 0.185 45)` | Primary button under a pointer. |
| `--accent-pressed` | `#db5d16` | `oklch(0.63 0.175 44)` | Primary button while pressed. |
| `--accent-ink` | `#091938` | `oklch(0.22 0.065 262)` | Text and icons on the accent fill. |
| `--danger` | `#a0163e` | `oklch(0.46 0.17 12)` | Errors. On beige only, always with an icon and words. |
| `--success` | `#006548` | `oklch(0.45 0.095 165)` | "Request sent". On beige only, always with an icon and words. |

Three more values go with the palette: `--shadow-near: #203b6e1f` and `--shadow-far: #203b6e2e` (the ink colour at 12% and 18%, for the two layers of the soft shadow) and `--scrim: #21437599` (the deep blue at 60%, behind a dialog).

## 60:30:10 in concrete terms

| Share | Colour | Where it is |
|---|---|---|
| About 60 | Blue: `ground`, `ground-alt`, `deep` and the blue ink | The page background. The head and foot of every trip card. The top bar and the footer. All text. |
| About 30 | Beige: `surface`, `surface-sunken` | Every place a number is worked out or typed in: the bill on a trip card, the budget panel in the hero, the How we earn bill, the two dialogs. Also the selected pill in the traveller switch. |
| 10 at most | Orange: `accent` | The primary button ("Plan on WhatsApp", and the main button of a dialog). The rupee-zero tag. The slider thumb. The floating WhatsApp button. Nothing else. |

Measured in the preview, on the phone frame that shows the top bar, the hero and one trip card: blue 63%, beige 30%, orange 5% (the rest is anti-aliasing). Orange is kept near 5% so it stays a signal. The 10 in the founder's ratio is treated as a ceiling: Hallmark's check fails a screen where the accent passes 8%.

Rules that keep the share: no full-width beige band (a beige band across a phone pushes beige past half the screen), no orange text, no orange borders or lines, no second filled colour on any control.

## The loud colour

Kit-bag orange, `#f97322`, `oklch(0.705 0.185 46)`.

- **Where it comes from.** The loader's 4x4 carries an orange duffel on its roof rack (`#ea7a3a` in `site/src/components/loader/sceneMarkup.ts`). This is that orange (hue 48, chroma 0.158), pushed a little more saturated (hue 46, chroma 0.185). The yellow of the car stays in the loader.
- **Why orange.** It sits opposite blue on the colour wheel, so it is loud on the blue page without being large. It is in the same warm family as the beige, so it does not fight the bill it sits on. It is far from yellow and yellow-green (hue 46 against 113 for the old yellow).
- **How it works on both blue and beige.** It is only ever a filled shape with `accent-ink` (`#091938`) text on it. That text reads at 6.21 to 1, whatever is behind the shape. Against the backgrounds the fill itself measures 1.93 to 1 on the page, 2.38 on beige and 3.53 on the top bar: it stands out by hue and saturation, not by being much darker or lighter, which is what keeps it from looking harsh.
- **Why it cannot be mistaken for an error.** Errors are a dark crimson, `#a0163e`: 34 degrees away in hue, much darker (lightness 0.46 against 0.705), and never a fill. An error is always dark red text with an icon, a message and a 2 px border, and it appears only on beige. Orange is always a fill and never text.

## Lightness gaps against the rejected proposal

Lightness is OKLCH L, from 0 (black) to 1 (white). The guardrail for this redesign was a gap of about 0.30 at most between the page and the surfaces on it.

| Palette | Page | Beige | Page lightness | Beige lightness | Gap, page to beige | Contrast, page to beige | Gap, page to card head | Gap, page to top bar |
|---|---|---|---|---|---|---|---|---|
| Rejected first proposal | `#0c2054` | `#ecdfc5` | 0.265 | 0.907 | **0.642** | 11.80 to 1 | none | 0.054 |
| A. Valley (chosen) | `#c0d9f3` | `#f6ecd5` | 0.875 | 0.945 | **0.070** | 1.24 to 1 | 0.079 | 0.490 |
| B. Mist | `#dceaf8` | `#f7eed8` | 0.931 | 0.950 | **0.019** | 1.06 to 1 | 0.042 | 0.530 |
| C. Dusk | `#46658e` | `#c8b795` | 0.501 | 0.785 | **0.284** | 3.04 to 1 | 0.032 | 0.142 |

In Valley the largest lightness step a visitor sees between two large areas is the page against the top bar or footer (0.490), and that edge is at the very top and bottom of the page, not repeated through it.

## Contrast, computed

WCAG 2 ratios. Body text needs 4.5 to 1; large text, icons, control borders and focus rings need 3 to 1.

| Foreground | Background | Where | Needs | A. Valley | B. Mist | C. Dusk |
|---|---|---|---|---|---|---|
| `ground-ink` | `ground` | Headings and body text on the page | 4.5 | 7.56 | 8.64 | 5.41 |
| `ground-ink-muted` | `ground` | Secondary text on the page | 4.5 | 4.91 | 5.32 | 4.65 |
| `ground-ink` | `ground-alt` | Trip title and total on the ticket head, meet-up rows | 4.5 | 9.62 | 9.78 | 6.23 |
| `ground-ink-muted` | `ground-alt` | Blurb and "per person" on the ticket head | 4.5 | 6.24 | 6.03 | 5.36 |
| `ground-edge` | `ground` | Outline button and input border on the page | 3 | 3.21 | 3.50 | 3.22 |
| `ground-edge` | `ground-alt` | Outline button border on the ticket foot | 3 | 4.08 | 3.96 | 3.70 |
| `surface-ink` | `surface` | Text on receipts, the budget panel, dialogs | 4.5 | 9.35 | 9.14 | 7.67 |
| `surface-ink-muted` | `surface` | Secondary text on beige | 4.5 | 5.83 | 5.66 | 5.34 |
| `surface-ink` | `surface-sunken` | Text on the selected chip, the +91 box, hover rows | 4.5 | 8.26 | 8.11 | 6.67 |
| `surface-ink-muted` | `surface-sunken` | Secondary text on sunken beige | 4.5 | 5.15 | 5.02 | 4.65 |
| `surface-edge` | `surface` | Input border, slider track, chip border on beige | 3 | 3.66 | 3.67 | 3.81 |
| `surface-edge` | `surface-sunken` | Border of a sunken beige control | 3 | 3.23 | 3.26 | 3.32 |
| `deep-ink` | `deep` | Wordmark, footer text, text in the top bar | 4.5 | 8.66 | 8.20 | 9.93 |
| `deep-ink-muted` | `deep` | Inactive switch labels, footer secondary text | 4.5 | 6.50 | 6.26 | 7.17 |
| `deep-ink-muted` | `deep-alt` | Inactive switch label on the switch track | 4.5 | 4.91 | 4.87 | 5.09 |
| `deep-ink` | `deep-alt` | Text on the switch track | 4.5 | 6.55 | 6.37 | 7.04 |
| `deep-edge` | `deep` | Outline button border in the top bar and footer | 3 | 4.02 | 3.88 | 4.42 |
| `surface-ink` | `surface` | Active switch label on its beige pill | 4.5 | 9.35 | 9.14 | 7.67 |
| `surface` | `deep-alt` | Active switch pill against its track | 3 | 6.36 | 6.20 | 3.95 |
| `accent-ink` | `accent` | Label on the primary button, the rupee-zero tag | 4.5 | 6.21 | 6.21 | 6.54 |
| `accent-ink` | `accent-hover` | Label on the hovered primary button | 4.5 | 5.21 | 5.21 | 5.59 |
| `accent-ink` | `accent-pressed` | Label on the pressed primary button | 4.5 | 4.63 | 4.63 | 4.83 |
| `danger` | `surface` | Error text and error field border on beige | 4.5 | 6.67 | 6.78 | 5.50 |
| `danger` | `surface-sunken` | Error text on sunken beige | 4.5 | 5.90 | 6.01 | 4.79 |
| `success` | `surface` | Success text on beige | 4.5 | 6.05 | 6.15 | 5.11 |
| `ground-ink` | `ground` | Focus ring on the page | 3 | 7.56 | 8.64 | 5.41 |
| `surface-ink` | `surface` | Focus ring on beige | 3 | 9.35 | 9.14 | 7.67 |
| `surface-ink` | `accent` | Focus ring around the primary button | 3 | 3.92 | 3.77 | 5.95 |
| `deep-ink` | `deep` | Focus ring in the top bar and footer | 3 | 8.66 | 8.20 | 9.93 |

Lowest results:

| | Lowest text pair | Lowest control or ring pair |
|---|---|---|
| A. Valley | 4.63 to 1 (`accent-ink` on `accent-pressed`: label on the pressed primary button) | 3.21 to 1 (`ground-edge` on `ground`: outline button and input border on the page) |
| B. Mist | 4.63 to 1 (`accent-ink` on `accent-pressed`: label on the pressed primary button) | 3.26 to 1 (`surface-edge` on `surface-sunken`: border of a sunken beige control) |
| C. Dusk | 4.65 to 1 (`surface-ink-muted` on `surface-sunken`: secondary text on sunken beige) | 3.22 to 1 (`ground-edge` on `ground`: outline button and input border on the page) |

Fills and decorative lines. These are not text and are not the only sign of a control, so they have no minimum; they are listed so nobody uses them as text:

| Fill or line | On | A. Valley | B. Mist | C. Dusk |
|---|---|---|---|---|
| `accent` | `ground` | 1.93 | 2.29 | 2.36 |
| `accent` | `surface` | 2.38 | 2.42 | 1.29 |
| `accent` | `ground-alt` | 2.45 | 2.59 | 2.71 |
| `accent` | `deep` | 3.53 | 3.29 | 4.32 |
| `ground-line` | `ground` | 1.59 | 1.48 | 1.53 |
| `surface-line` | `surface` | 1.44 | 1.41 | 1.49 |
| `deep-line` | `deep` | 1.79 | 1.74 | 1.83 |

## The two alternates

Same roles, same page, different values. Both are kept as override blocks in `docs/REDESIGN.md` section 3 and shown in the preview.

**B. Mist.** The quietest. The page is an almost-white blue (`#dceaf8`), the beige and the orange are the same as Valley. Body text is the strongest of the three (8.64 to 1). Not chosen because at this lightness the page stops reading as blue: the 60 in 60:30:10 becomes "white with a tint", and the page and the beige differ by only 0.019 in lightness, so the cards lean entirely on their shadow.

**C. Dusk.** The deepest. The page is a dusty mid-blue (`#46658e`) with cream text, and the beige is a darker sand (`#c8b795`). It is the closest to the first proposal in mood while staying inside the guardrail (gap 0.284). Not chosen for three measured reasons: body text on the page is 5.41 to 1 (it passes, but the target was 7 to 10); the orange tag nearly disappears on the sand (1.29 to 1); and the card head against the sand inside one card is a 0.316 step, just past the guardrail. In Dusk the success and danger colours fail on the blue page, which is why both are limited to beige in every palette.

| Token | B. Mist | C. Dusk |
|---|---|---|
| `--ground` | `#dceaf8` `oklch(0.93 0.024 248)` | `#46658e` `oklch(0.5 0.075 256)` |
| `--ground-alt` | `#f1f7fc` `oklch(0.972 0.01 248)` | `#3e5b87` `oklch(0.47 0.08 258)` |
| `--ground-ink` | `#263e6c` `oklch(0.37 0.085 262)` | `#faf3e3` `oklch(0.965 0.022 86)` |
| `--ground-ink-muted` | `#485f80` `oklch(0.48 0.06 258)` | `#d4e5f7` `oklch(0.915 0.03 250)` |
| `--ground-line` | `#b0c3d7` `oklch(0.81 0.035 250)` | `#6383aa` `oklch(0.6 0.07 254)` |
| `--ground-edge` | `#637c9e` `oklch(0.58 0.06 256)` | `#a6c1dd` `oklch(0.8 0.05 250)` |
| `--surface` | `#f7eed8` `oklch(0.95 0.03 86)` | `#c8b795` `oklch(0.785 0.05 84)` |
| `--surface-sunken` | `#eee0c6` `oklch(0.912 0.038 84)` | `#beaa85` `oklch(0.745 0.055 82)` |
| `--surface-ink` | `#263e6c` `oklch(0.37 0.085 262)` | `#11254b` `oklch(0.27 0.075 262)` |
| `--surface-ink-muted` | `#4d5e7d` `oklch(0.48 0.055 262)` | `#2e3f60` `oklch(0.37 0.06 262)` |
| `--surface-line` | `#d8c9ae` `oklch(0.84 0.04 82)` | `#a99470` `oklch(0.675 0.055 80)` |
| `--surface-edge` | `#8c785a` `oklch(0.585 0.05 78)` | `#675131` `oklch(0.45 0.055 76)` |
| `--deep` | `#294875` `oklch(0.4 0.085 258)` | `#233c67` `oklch(0.36 0.08 260)` |
| `--deep-alt` | `#3b5981` `oklch(0.46 0.075 256)` | `#38537c` `oklch(0.44 0.075 258)` |
| `--deep-ink` | `#f9f1df` `oklch(0.96 0.025 86)` | `#faf3e3` `oklch(0.965 0.022 86)` |
| `--deep-ink-muted` | `#c4d7eb` `oklch(0.87 0.035 250)` | `#c0d3e8` `oklch(0.86 0.035 250)` |
| `--deep-line` | `#516d94` `oklch(0.53 0.07 256)` | `#48658b` `oklch(0.5 0.07 256)` |
| `--deep-edge` | `#8fabca` `oklch(0.73 0.055 252)` | `#8ca7c7` `oklch(0.72 0.055 252)` |
| `--accent` | `#f97322` `oklch(0.705 0.185 46)` | `#ff7e2d` `oklch(0.73 0.18 48)` |
| `--accent-hover` | `#ea630c` `oklch(0.66 0.185 45)` | `#f1701e` `oklch(0.69 0.18 47)` |
| `--accent-pressed` | `#db5d16` `oklch(0.63 0.175 44)` | `#e26516` `oklch(0.65 0.175 46)` |
| `--accent-ink` | `#091938` `oklch(0.22 0.065 262)` | `#0c1d40` `oklch(0.24 0.07 262)` |
| `--danger` | `#a0163e` `oklch(0.46 0.17 12)` | `#7f002c` `oklch(0.38 0.153 12)` |
| `--success` | `#006548` `oklch(0.45 0.095 165)` | `#004c35` `oklch(0.37 0.078 165)` |

## Rules of use

1. Use role tokens only. No hex value, `rgb()` or Tailwind palette colour appears in a component. The two loader-only names (`asphalt`, `marking`) are for `site/src/components/loader/` and nothing else.
2. Yellow appears only inside the loader.
3. Text on a ground uses that ground's own ink: `ground-ink` on `ground` and `ground-alt`, `surface-ink` on `surface` and `surface-sunken`, `deep-ink` on `deep` and `deep-alt`, `accent-ink` on `accent`. Never mix.
4. Orange is a fill, never text, never a border, never a line, never a gradient. One orange button per view, plus the tag and the thumb.
5. `danger` and `success` are used on beige only, and always with an icon and words. Never colour alone.
6. Lines (`*-line`) are decoration. A control's border uses `*-edge`, which passes 3 to 1.
7. Surfaces are told apart by warmth, the soft shadow or a dashed line. Do not add a darker or lighter panel to create separation, and do not put a card inside a card.
8. No near-black and no pure white. The darkest value is `accent-ink` (`#091938`), used only on orange.
9. No transparency on role colours in components (no `/50` modifiers). If a softer value is needed, it is a missing token: add it here with its contrast.
10. Dark theme: none. One light theme, no toggle.
11. To try an alternate, set `data-theme="mist"` or `data-theme="dusk"` on `<html>`. Nothing else changes.

---

## Note, 2026-12-19: the neo-brutalist layer

The founder chose a light neo-brutalist layer ("a little"); the full spec is `docs/REDESIGN.md` section 15. **No role colour changes value.** Every hex above stands, and so do the 60:30:10 shares (first phone screen with the layer: blue 58.4%, beige 34.1%, orange 6.9%; whole phone page: 65.7%, 30.7%, 3.0%; yellow 0.01%, anti-aliasing only). What changes is which token draws a border and a shadow:

| Before | Now |
|---|---|
| `--shadow-near: #203b6e1f`, `--shadow-far: #203b6e2e` (the two layers of the soft shadow) | Removed, in Valley, Mist and Dusk. One solid shadow colour: `--hard: var(--ground-ink)`, which is `#203b6e` in Valley. No alpha, no blur. |
| A control's border uses `*-edge` (rule 6) | A control's border, and every outline, uses the context's ink: `ground-ink` on blue, `surface-ink` on beige, `deep-ink` on deep. The `--edge` alias points there in each `.on-*` class. |
| `--ground-edge` `#5776a0`, `--deep-edge` `#8aa8ca` | Still defined, no longer used by any component. Leave them: the alternates define them too. |
| `--surface-edge` `#8c7755` | Still the dashed lines on beige (3.66 to 1 on `surface`). No longer a control border. |
| Rule 7: "warmth, the soft shadow or a dashed line" | Warmth, the 2 px ink outline with its hard shadow, or a dashed line. The rest of rule 7 stands: no darker or lighter panel for separation, no card inside a card. |

`--scrim` is not changed by this layer (the design review's fix I3 changes it to 40%).

Contrast for the new uses, computed with the same WCAG 2 formula as the table above (Valley):

| Line | Against | Where | Needs | Ratio |
|---|---|---|---|---|
| `ground-ink` `#203b6e` | `ground` `#c0d9f3` | Outline and hard shadow of tickets, panels and buttons on the page | 3 | 7.56 |
| `ground-ink` | `ground-alt` `#e7f1fc` | Outline of a quiet button in a ticket's foot; a ticket's outline against its own fill | 3 | 9.62 |
| `surface-ink` `#203b6e` | `surface` `#f6ecd5` | Outline of panels, dialogs, fields, chips, option rows, the slider | 3 | 9.35 |
| `surface-ink` | `surface-sunken` `#ecdec2` | The +91 box, a chosen option row | 3 | 8.26 |
| `deep-ink` `#f9efdb` | `deep` `#214375` | Outline of the quiet button in the top bar | 3 | 8.66 |
| `ground-ink` | `accent` `#f97322`, `accent-hover` `#ea630c`, `accent-pressed` `#db5d16` | Inner side of the outline round an orange block | none: the block is read against the page, at 7.56 | 3.92, 3.29, 2.92 |
| `surface-ink` (the dialog's outline) | the dimmed page: `#617fa7` at the 60% scrim, `#809dc1` at 40% | The edge of a dialog | 3, met by the fill or by the outline | 2.67, 3.93 |
| `surface` (the dialog's fill) | the same | | | 3.50, 2.38 |
| `ground-ink` | `deep` `#214375` | The floating button's outline over the footer | none: the orange fill carries it there, 3.53 | 1.11 |

The weakest border on the page was 3.21 to 1 (`ground-edge` on `ground`). It is now 7.56.

Mist and Dusk were not checked with the layer. In Dusk the ink is a cream, so outlines and shadows would be light on a mid-blue page: decide that before using Dusk.
