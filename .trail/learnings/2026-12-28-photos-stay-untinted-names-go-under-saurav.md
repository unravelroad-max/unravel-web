---
title: Photos stay untinted; names go under the picture
author: SAURAV-GGD
date: 2026-12-28
branch: main
id: l-e0fb062f
scope: repo
status: active
src: agent
---

## Decided
The founder asked for the green tint to come off every photo, and for the four chosen colours to appear in a few places across the site instead. A place should look as it really does, because the photo is what sells it. So a card's name sits on a cream label under its photo, and the colours live in the page, the main button, the closing band and small dots.

## Tried and ruled out
- A green fade at the foot of each card, to carry white text: the founder rejected it on sight, because every place looked the same colour.
- Drifting mist over the opening scene: it read as a grey veil just when the title was being read.
- One fixed dark shade behind a scrolling phone page: the words slid up out of it onto pale sky and became unreadable.

## Watch out
- Words on a full-screen photo still need a shade. Use plain black, only behind the words, and on phones let it scroll with them.
- Check contrast at several scroll positions, not only at the top of the page.

In the code: `web/public_html/assets/css/plans.css` (cards, `.pl-hero`), `web/public_html/assets/css/brand.css` (the colours).
