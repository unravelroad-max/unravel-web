# Accessibility audit: redesigned site, phones first

Date: 2026-12-19. Standard: WCAG 2.2 AA, plus the project's 44 px touch rule.
Folder for every path below: `/home/recruitkr-server/unraveled road/site/.qa/redesign/tests/a11y/` (scripts at the top, numbers in `data/`, pictures in `shots/`).

## What was tested, and what was not

- **Build tested:** the production build served at `http://localhost:3240` (`NEXT_DIST_DIR=.next-qa`, build id `6cFeq_GFRYQ8DIFqt_qjh`, server started 15:06:24). No file in `site/src` is newer than that build, so file and line numbers below match it.
- **Not tested: the neo-brutalist layer.** `docs/REDESIGN.md` section 15 and the updated `CLAUDE.md` describe 2 px ink outlines, hard shadows and a 3 px focus ring. None of that is in `site/src` or in the served build yet. It will change border, slider and focus-ring results (mostly for the better), so `02-contrast.mjs` and `03-keyboard.mjs rings` must be run again after it lands. Each finding below says whether section 15 touches it.
- **No real screen reader was used.** There is none on this machine. Names, roles and states were read from Chrome's accessibility tree (CDP). What TalkBack, NVDA or VoiceOver actually say is unverified.
- Chrome only (headless, `/usr/bin/google-chrome`, driven by playwright-core). Nothing under `site/src` was edited, the server was not rebuilt or stopped, nothing was committed. The only thing changed outside this folder: `npm install axe-core` in `/home/recruitkr-server/tools/design-skills/_deps`, as the brief said.

## Verdict

**No blocker. Five important findings, six minor.** At default settings every task can be finished by touch and by keyboard, in all three palettes: axe-core found 0 A/AA violations in 81 runs, Lighthouse accessibility is 100 on four states (the old `label-content-name-mismatch` is gone), all 5,784 text measurements pass except one transient state, every touch target is at least 44 x 44, and all 519 focus stops show a visible ring.

The page does **not yet conform** to WCAG 2.2 AA: 1.4.12 Text Spacing fails at 320 and 360 px wide (finding 2) and 1.4.11 Non-text Contrast fails on the empty part of the slider track (finding 5). The rest of the important findings are not strict failures but will hurt the people the brief names: a tremor, low vision, a cheap or slow Android.

The lowered contrast itself held up. The risk the brief named (text, icons, borders, rings measured in place) is not where the problems are. They are in layout that cannot give way, and in the floating button.

## Findings, most serious first

### 1. Important: the floating WhatsApp button sits on the slider's thumb and takes its tap

- **Criterion:** no single AA criterion fails (the page scrolls, and 2.4.11 allows a partly hidden focus). It breaks project rule 12 (touch) and would fail 2.4.12 Focus Not Obscured (Enhanced, AAA). A wrong tap opens another app, which is the worst outcome for someone with a tremor.
- **Where:** `site/src/components/FloatingWhatsApp.tsx:18` (`fixed bottom-4 right-4 z-40 h-14 w-14`) over `site/src/components/Hero.tsx` (the budget panel and the two hero buttons). First screen, scroll position 0, before any scrolling. All palettes.
- **Evidence (measured, `data/extra.log`, `data/touch.log`):**
  - At 360x680, 390x660 and 412x660 the thumb at its default position (the maximum, far right) is covered 32 x 32 px out of 32 x 32. `elementFromPoint` at the thumb's centre returns the WhatsApp link, and a real touch tap there opened the `wa.me` link instead of moving the slider. Picture: `shots/float-over-thumb-360x680-max.png`.
  - With the budget at 60,000 the thumb is clear and the tap reaches the slider.
  - By viewport height at 360 wide: slider end and the "₹1,00,000" label covered from 640 to 720; the "See them" link up to 40 x 44 px from 700 to 780; "Plan on WhatsApp" up to 56 x 52 px from 780 to 860; "Call me back" up to 56 x 51 px from 840 to 920. 390 and 412 wide behave the same, about 20 px lower.
  - At the three sizes in the brief: 360x740 covers 40 x 44 px of the "12 trips fit / See them" link and the word "them"; 390x844 covers 56 x 12 px of "Plan on WhatsApp" and 56 x 32 px of "Call me back"; 412x915 covers 56 x 11 px of "Call me back" and the words "set yet." Pictures: `shots/float-first-screen-360x740.png`, `-390x844.png`, `-412x915.png`.
  - Nothing is permanently unreachable: everything can be scrolled clear, and at the end of the page nothing is under the button at any width (`shots/float-end-of-page-*.png`).
- **Smallest fix:** do not show the floating button while the hero's own "Plan on WhatsApp" button is on screen (an `IntersectionObserver` on that button inside `FloatingWhatsApp.tsx`, about ten lines; the hero already offers the same action, so nothing is lost). No colour or position changes. Section 15 keeps the button where it is, so this finding stays after it.

### 2. Important: the top bar cannot shrink or wrap, and what does not fit is cut off for good

- **Criteria:** 1.4.12 Text Spacing (AA): **fails** at 320 and 360 wide. 1.4.4 Resize Text (AA): passes by browser zoom, but text-only enlargement loses controls. 1.4.10 Reflow: passes at 320.
- **Where:** `site/src/components/TopBar.tsx:19-20` (row one is `grid-cols-[1fr_auto]` and the wordmark is `whitespace-nowrap`, so the row can never be narrower than wordmark + icon + "Call me back" on one line, which fits 320 px with almost nothing to spare), `TopBar.tsx:59` and `:70` (four fixed columns with one-line labels), and `site/src/app/globals.css:185` and `:192` (`overflow-x: clip` on `html` and `body`: anything wider than the screen cannot be scrolled to). The switch is in the same grid, so when row one overflows the switch is stretched off-screen with it.
- **Evidence (measured, `data/reflow.log`, `data/text-size.log`, `data/extra.log`):**
  - **Text spacing (1.4.12 values) at 360 wide:** "Call me back" text runs from x 253 to 362 of 360 and the "Corporate" option from 286 to 375 of 360. Both are cut: `shots/reflow-360-text-spacing-home.png` shows "Call me bac" and "Corporat". Same at 320. At 375 only 4 px of the button's edge is cut; at 390 and 1440 nothing is.
  - **Chrome's font-size setting at 32 px (200%), set through CDP `Page.setFontSizes`, 390 wide:** top-bar "Call me back" at x 425 to 586 of 390 (wholly off-screen), "Couple" 325 to 468 and "Corporate" 468 to 611 (off-screen, so those two filters cannot be tapped), the budget figure "₹1,00,000" 64 to 430 (clipped), "Raise budget to ₹9,000" spills 48 px out of its button, the not-sent "Plan on WhatsApp" label spills 49 px. The pop-up's option rows and Close button pass the right edge and need sideways scrolling inside the dialog (83 px on step 1, 123 px on step 3). Picture: `shots/textsize-390-Chrome-font-size-32px-home.png`.
  - **Same setting at 1440:** "Personalise" 1262 to 1491 and "Call me back" 1540 to 1700 of 1440 are off-screen. At 24 px ("Very large", 150%) 1440 is clean.
  - **Root font 150% at 360 wide:** "Call me back" 319 to 439 and "Corporate" 351 to 458 of 360.
  - **Browser zoom:** 200% of 1440x900 (720x450) and 400% (320x256) are clean, so 1.4.4 is met on desktop.
  - **Below 320 (information only, WCAG does not ask for it):** at 260 wide (a 390 phone at 150% page zoom) "Call me back" is cut at 213 to 293 and "Corporate" at 235 to 306; at 195 wide (200%) the top-bar "Call me back" and "Corporate" are wholly off-screen and Playwright could not click the button at all. Picture: `shots/zoom-260-home.png`.
- **Smallest fix, in order of size:**
  1. `TopBar.tsx:19`: let row one wrap on phones (for example `flex flex-wrap items-center justify-between` below `lg`, with the switch at full width) and take `whitespace-nowrap` off the wordmark at `:20`. That alone fixes the 1.4.12 failure at 320 and 360, because the switch only overflows when row one drags the grid wider.
  2. For enlarged text, let the switch become two rows of two when four labels do not fit. A media query in `em` follows the person's font size and zoom, so default phones keep the single row. The sliding block needs its width and offset for the 2 x 2 case.
  3. In the pop-up, let "Step n of 3 / Close" and the option rows wrap instead of holding one line.
  None of this changes a colour. Section 15 makes the top-bar button about 4 px wider (2 px outline), so the margin at 375 gets tighter, not better.

### 3. Important: "Sending…" is 2.33:1 and is not announced

- **Criteria:** 1.4.3 Contrast (Minimum): exempt in the letter, because the button is inactive while it works, but it is the only sign that the request is going. 4.1.3 Status Messages (AA): the waiting state has no status role. Unverified on a real screen reader.
- **Where:** `site/src/components/CallbackDialog.tsx:289-290` (the submit button with `aria-disabled={sending}` and the label "Sending…"), dimmed by `aria-disabled:opacity-55` in `site/src/components/ui/Button.tsx:18`. Call-back dialog, sending state, both widths, all palettes.
- **Evidence (measured on the painted pixels, `data/contrast-summary.json`):** label and phone icon `#73777e` on `#f7a972` = **2.33:1** in Valley and Mist (2.34 at 1440), **2.6:1** in Dusk. The label is 20 px bold, so 3:1 would be the bar if it counted; the icon needs 3:1. Picture: `shots/contrast-valley-callback-sending-390.png`. In the accessibility tree the button keeps focus, becomes "Sending…, disabled", has no `aria-busy`, and there is no live region in the dialog (`data/ax-callback-sending-390.txt`, `data/keyboard-behaviour.log`).
- **Smallest fix:** on this one button override the dimming (`aria-disabled:opacity-80` gives about 4.2:1 in Valley by calculation, 0.75 about 3.7:1; re-measure Dusk), and add one visually hidden `<span role="status">` in the form that holds "Sending your request" while `sending` is true. The calm look stays: the button is still visibly quieter. Section 15 keeps the 55% rule, so this stays after it.

### 4. Important: on a slow or broken connection the intro blocks the site

- **Criterion:** not a WCAG failure (2.2.2 does not apply: the intro covers the page and can be skipped). It is the brief's point 9: what a cheap Android on a weak network gets.
- **Where:** `site/src/components/loader/Loader.tsx:14` (the inline script shows the overlay before the page's JavaScript has loaded) and `:42-46`, `:71`, `:80` (Skip, Escape and making the page behind inert only start once the JavaScript has run). The loader folder is frozen by `docs/REDESIGN.md` section 6, and line 721 already lists "the page behind the loader taking keyboard focus" as known and out of scope.
- **Evidence (measured, `data/motion.json`, phone 360x740):**
  - **Script files never arrive** (requests to `/_next/static/chunks/` aborted): after 9 s the dark overlay still covers the whole screen, "Skip" is visible and does nothing, and the page behind is not inert. The site is unusable until a reload. Picture: `shots/intro-scripts-never-load-360.png`.
  - **4x slower CPU on slow 4G:** the overlay is up at 0.74 s; Skip does nothing until 1.91 s (1.2 s dead); three Tab presses in that window put focus on an input hidden behind the overlay; the pop-up arrives at 7.6 s.
  - **6x slower CPU on 3G:** Skip is dead for 4.4 s (2.35 s to 6.79 s) and the pop-up arrives at 12.5 s.
  - With JavaScript switched off entirely the overlay never shows and the page is readable (`shots/no-javascript-360.png`).
  - On this machine without throttling the dead window is about 0.1 s.
- **Smallest fix:** two choices, neither tested, because I may not edit.
  - Outside the loader, in `site/src/app/globals.css` next to line 174: a CSS fail-safe that hides the overlay if it is still there long after it should have gone, for example `#ur-intro[data-play] { animation: ur-intro-failsafe 1ms 15s forwards } @keyframes ur-intro-failsafe { to { visibility: hidden } }`. This cures the permanent dark screen. Check the delay against the reduced-motion block at `globals.css:213`.
  - Inside the loader (needs the freeze lifted for one line): let the inline script at `Loader.tsx:14` also remove `data-play` on the first click or Escape, so Skip works before the JavaScript has loaded.

### 5. Important: the empty part of the slider track is 1.41 to 1.49:1 (section 15 already fixes it)

- **Criterion:** 1.4.11 Non-text Contrast (AA), 3:1 for the parts needed to see a control and its state.
- **Where:** `site/src/components/HeroBudget.module.css:28-37` (the unfilled part of the track is `--surface-line`) and the Firefox track at `:54-57`. Hero panel and pop-up step 3, any budget below the maximum.
- **Evidence (measured, `data/contrast.log`):** empty track against the beige panel **1.44:1** Valley (`#d6c5a7` on `#f6ecd5`), **1.41:1** Mist, **1.49:1** Dusk. The filled part is 9.35 / 9.14 / 7.67. The thumb's orange alone is 2.38 / 2.42 / 1.29 against the panel, but its dark ring is 9.35 / 9.14 / 7.67, so the thumb is found by its ring. `docs/PALETTE.md` itself lists "slider track" under `surface-edge` (3.66:1), so the code and the palette document disagree.
- **Smallest fix:** nothing new. `docs/REDESIGN.md` 15.4 gives the track a 2 px `surface-ink` outline, which bounds the empty part at about 9:1. Until that ships, the one-word fix is `--surface-line` to `--surface-edge` at line 35. Measure again after section 15 is built.

### 6. Minor: a missing space in one accessible name, and the same markup in two more places

- **Criteria:** 4.1.2 Name, Role, Value; 2.5.3 Label in Name (speech input).
- **Where:** `site/src/components/Hero.tsx:68-69`, `site/src/components/trips/TripsSection.tsx:51-52`, `site/src/components/MeetUps.tsx:54-55`: a number in a `<span>`, then `{' '}`, then a word chosen by a condition.
- **Evidence:** Chrome computes the hero link's name as **"12trips fit See them"** (it reads "12 trips fit See them" on screen; "4trips fit See them" when filtered) (`data/names.log`, `data/ax-home-390.txt` line 49). The trips status line and the meet-up rows are built the same way and show in the tree as a number followed by "trips fit" or "travellers" with no space node between them; they are plain text, not names, so nothing is measurably wrong there yet. Reproduced on a bare test page: `<span>2</span> <!-- -->trips fit` gives "2trips fit". Whether a screen reader runs the words together is unverified.
- **Smallest fix:** put the space inside the string: `{count === 1 ? ' trip fits' : ' trips fit'}` and drop the `{' '}`. Same in the other two files.

### 7. Minor: the trips line stays silent on some filter changes and talks ten times during one drag

- **Criterion:** 4.1.3 Status Messages (met in the letter; this is about quality).
- **Where:** `site/src/components/trips/TripsSection.tsx:46-52` (`#trips-count`, `role="status"`); the line that names the filters is at `:55`, outside it.
- **Evidence (counted with a MutationObserver, `data/names.log`):** one pointer drag across the whole slider in 0.82 s changed the status text **10 times**. Twenty keyboard steps down from the maximum changed it 0 times (the count did not change). All to Solo announced "4 trips fit your budget"; **Solo to Couple and Couple to Corporate announced nothing**, because the text is the same "4 trips fit your budget"; a city change announced nothing for the same reason.
- **Smallest fix:** add the traveller type and city inside the status element as visually hidden text ("4 trips fit your budget. Couple, from Delhi."), and hold the status text back about 400 ms after the last slider movement. Leave the budget amount out of it, or every step will speak.

### 8. Minor: the slider's keyboard focus is a small change (section 15 widens it)

- **Criterion:** 2.4.7 Focus Visible: passes. This is a visibility note.
- **Where:** `site/src/components/HeroBudget.module.css:50` and `:100-105`.
- **Evidence:** at rest the thumb already has a dark 1.5 px ring; focused, the ring becomes 2 px and sits 3 px further out. The ring itself measures 9.35:1 against the panel and enough pixels change to count as visible in all three palettes (`data/keyboard-rings.log`), but it is the one control whose focused and unfocused states look alike. Not separately photographed side by side.
- **Smallest fix:** none beyond section 15.4, which makes it a 3 px ring 3 px clear (6 px spread).

### 9. Minor: "Step 1 of 3" is not read with the question

- **Criterion:** 1.3.1 Info and Relationships (advisory).
- **Where:** `site/src/components/OnboardingDialog.tsx:131-133` (the step line) and `:76` (the dialog's `aria-label`). Focus goes to the `<h2>` question, which comes after the step line.
- **Evidence:** in the tree the dialog is "Personalise your trips" and focus is on "Who is travelling?"; the step text is a separate paragraph before it (`data/ax-popup-1-who-390.txt`). Unverified on a screen reader.
- **Smallest fix:** `aria-describedby` on the dialog pointing at the step line.

### 10. Minor: the floating WhatsApp link is outside every landmark

- **Criterion:** none (axe best practice `region`, 1 node on every page state).
- **Where:** `site/src/app/page.tsx:35`.
- **Smallest fix:** leave it, or wrap it in `<aside aria-label="WhatsApp">`. Lowest priority.

### 11. Minor: there is no spare contrast in the muted text

- **Criterion:** 1.4.3: passes. A caution for whoever touches the tokens next.
- **Evidence:** the lowest passing text is **4.65:1** in Dusk (muted text on the page, `#d4e5f7` on `#46658e`, and on the sunken beige), **4.87:1** in Mist (unselected switch labels) and **4.91:1** in Valley (unselected switch labels, `#bed4eb` on `#345684`, and muted text on the page, `#3f597f` on `#c0d9f3`). One step lighter on any muted token fails.

## What passed

**Automated**
- axe-core 4.x: 81 runs (14 states, 390x844 and 1440x900, three palettes): **0 WCAG A/AA violations**. Note that axe marked colour contrast "could not tell" on 2,766 node checks (pseudo-elements, overlaps), so its contrast result is empty; the sweep below is what counts. (`data/axe.log`)
- Lighthouse 13.9.1 accessibility: **100** for "/" first visit, "/?loader=off", the empty state (all mobile) and "/?loader=off" desktop. No failed audit. **`label-content-name-mismatch` is gone.** (`data/lighthouse/`)

**Contrast, measured on painted pixels: 6,966 measurements, three palettes, two widths, 15 states** (`data/contrast.log`, `shots/contrast-*.png`)

| What | Valley | Mist | Dusk | Needs |
|---|---|---|---|---|
| Lowest text | 4.91 | 4.87 | 4.65 | 4.5 |
| Body text on the page | 7.56 | 8.64 | 5.41 | 4.5 |
| Dark text on the orange button and tag | 6.21 | 6.21 | 6.54 | 4.5 |
| Muted text on beige (on sunken beige) | 5.83 (5.15) | 5.66 (5.02) | 5.34 (4.65) | 4.5 |
| Footer muted text on deep blue | 6.5 | 6.26 | 7.17 | 4.5 |
| Error text on beige | 6.67 | 6.78 | 5.5 | 4.5 |
| Lowest border (quiet button on the page) | 3.21 | 3.5 | 3.22 | 3 |
| Input, option row and +91 box borders | 3.66 | 3.67 | 3.7 | 3 |
| Lowest icon | 5.83 (close) | 5.66 (close) | 5.11 (success tick, mocked state), 5.34 (close) | 3 |
| Slider: filled track, and the thumb's ring | 9.35 | 9.14 | 7.67 | 3 |
| Switch: selected block against its track | 6.36 | 6.2 | 3.95 | 3 |
| Focus ring against what is behind it (typical, on beige) | 9.35 | 9.14 | 7.67 | 3 |

There is no `placeholder` attribute anywhere, so no placeholder text to measure. The only disabled-looking state is finding 3. Error fields use a 2 px crimson border plus an icon plus words, not colour alone.

**Keyboard, 390 and 1440** (`data/keyboard-rings.log`, `data/keyboard-behaviour.log`, `shots/focus/`)
- 519 Tab stops across home, the empty state, the three pop-up steps and three call-back states, in all palettes: every one shows a ring of 3:1 or more. The "Skip intro" ring is 16.7:1 (390) and 14.7:1 (1440).
- Order is sensible: Skip to content, Personalise, Call me back, the switch (one stop), city, slider, "N trips fit", the two hero buttons, each card's two buttons, Show all (phone), three meet-up links, three footer links, the floating button. 29 stops on a phone, 40 on desktop.
- Shift+Tab from the footer to the top: nothing lands under the stuck bar or off-screen (REDESIGN F2 holds).
- Switch: arrow keys move and select, wrap, and update the count and the URL. Slider: arrows change 1,000, Page Up and Down 10,000, Home 5,000, End 1,00,000.
- Pop-up: focus starts on the question heading, Tab stays inside, Escape closes, focus returns to Personalise when that opened it; each step moves focus to the new heading; "Show my trips" puts focus on `#trips-count` with the Trips heading clear of the bar (F3 holds).
- Call-back: focus starts in the name field; Escape returns focus to the button that opened it, including the right trip card. An empty submit puts focus on the name, both fields get `aria-invalid` and their error text by `aria-describedby`. "Your request was not sent" takes focus, is a `role="alert"`, and is wholly on screen even at 390x420 (F1 holds, `shots/kbd-not-sent-390x420.png`); the next Tab is the WhatsApp link.
- "Show all 12 trips" moves focus to the seventh card. "Raise budget to ₹9,000" moves focus to the trips line.
- During the intro (after the JavaScript has loaded) Tab reaches only "Skip intro"; Enter or Escape ends it and the pop-up takes focus in about 1.3 s.
- At 390x844 the hero buttons are only 4% and 11% under the floating button when focused: partly hidden, which 2.4.11 allows.

**Names, roles, states (Chrome accessibility tree)** (`data/names.log`, `data/ax-*.txt`)
- No control without a name in any state. The switch is `radiogroup "Show trips for"` with four radios and a checked state. Pop-up option rows are buttons with `aria-pressed`. The slider is "Budget per person, door to door" and carries `aria-valuetext="₹20,000 per person"`, which updates.
- Headings: one h1, then h2 sections, then h3 items, no skipped level. Landmarks: banner, main, five named regions, contentinfo, navigation "Footer". `lang="en-IN"`. Zoom is not blocked. The skip link's target exists.
- The twelve card links have different names ("Plan on WhatsApp: " plus the trip). No two links share a name and go to different places.
- Form: "Your name" (`autocomplete="name"`), "Mobile number" (`type="tel"`, `inputmode="numeric"`, `autocomplete="tel-national"`), "Best time to call" as a named group of four radios. Error text says how to fix it ("Enter a 10-digit Indian mobile number.").

**Touch** (`data/touch.log`): at 360, 390 and 412 wide in ten states, **every target is at least 44 x 44** (the smallest are exactly 44 x 44: Personalise, Close; "Skip intro" is 79 x 44). None is under WCAG's 24 px. No two in-flow targets overlap. The floating button is finding 1.

**Reflow and zoom** (`data/reflow.log`): 320x568, 320x256 (400%) and 720x450 (200%) show nothing outside the screen, nothing clipped, and both dialogs fit and scroll inside. Text spacing passes at 390 and 1440. At 320x256 the stuck switch row is 64 px, a quarter of the screen: allowed, but tight.

**Motion** (`data/motion.json`, `data/motion-cards.json`, `data/motion-intro-swings.log`)
- With reduced motion: the intro is not rendered and the pop-up opens at once; nothing is animating at rest (0 running animations, 0 pixels changed in 1.2 s); scrolling to an anchor and opening a dialog are instant; the switch block jumps; trip cards do not slide, they only fade for about 150 ms after the person changes a filter.
- Without it: nothing on the page moves by itself (0 pixels changed at rest, top and mid-page, and in the pop-up). The intro lasts **5.7 s** and can be ended at any time by Skip, Escape or a tap anywhere, and it covers the page rather than running beside it, so 2.2.2 is met.
- Flashing (2.3.1): the intro has **one** whole-screen brightening, mean luminance 0.07 up to 0.81 at about 2.8 to 3.0 s and back to about 0.27 by 3.8 s. One flash is under the limit of three in a second. The final slide-away (5.0 to 5.55 s) sweeps a high-contrast picture down the screen once; my per-cell counter reads that as many small changes, but it is one movement, not something switching on and off. Pictures: `shots/intro-frames-whole-390.png`, `shots/intro-frames-slide-out-390.png`. Not checked with a certified flash analyser.

## What could not be tested, or is unverified

- **Any real screen reader, and any real phone.** In particular: whether the slider value is spoken in rupees (the `aria-valuetext` attribute is right, but Chrome's CDP does not expose it, proven on a control page), whether "12trips" is heard as one word, how ten quick status changes are spoken, whether "Sending…" is announced, and what a bare list item says when "Show all" moves focus to the seventh card.
- **Android text scaling and Android Chrome page zoom.** Emulating the phone's font scale in desktop Chrome had no effect (a control page did not change either), so finding 2's enlarged-text numbers come from desktop Chrome's font-size setting and from narrow viewports. The effect of `-webkit-text-size-adjust: 100%` (`globals.css:184`) on a real phone is unknown.
- **The neo-brutalist layer** (REDESIGN section 15): not built, so not tested.
- **Forced colours / Windows high contrast, voice control, Firefox and Safari.** The slider has separate Firefox styles that were never rendered.
- **"Request sent"**: the API answers 503 here, so the success state was measured only with a mocked 200 response. A long real "Sending…" was simulated with a 6 s delay.
- **Flash analysis** with PEAT or the Harding test.
- **Focus on the slider when its thumb is under the floating button** on a short keyboard-driven viewport (for example 720x450): not measured.
- The stuck bar's height at page zoom below 320 wide: my reading was taken mid-scroll and is discarded.

## How to run it again

From this folder, with the server on 3240: `export PATH="$HOME/.local/bin:$PATH"`, then `node 01-axe.mjs`, `node 02-contrast.mjs`, `node 03-keyboard.mjs rings`, `node 03-keyboard.mjs behaviour`, `node 04-names.mjs`, `node 05-touch.mjs`, `node 06-reflow.mjs`, `node 06b-text-size.mjs`, `node 07-motion.mjs`, `node 07b-intro-frames.mjs`, `node 07c-cards-motion.mjs`, `node 08-extra.mjs`. `08-extra.mjs` stops with an error at 195 px wide because the top-bar button is off-screen; that error is finding 2, and the log up to that point is complete.

After section 15 is built, run 01, 02 and 03 again first: every border, the slider, the switch and every focus ring change in it.
