---
title: "Plan pages open into real, licensed photos of each place"
author: SAURAV-GGD
date: 2026-12-28
branch: main
cost: { minutes: 80, tokens: 557066 }
id: l-336ec769
scope: repo
status: active
src: agent
touches:
  - web/private_data/plans.json
  - CLAUDE.md
---

## Decided
The founder chose real licensed photographs, with a gentle movement effect, for the full-screen scene behind each travel plan. The place must look real, and the package notes allow only our own or licensed photos.

## Tried and ruled out
- AI-generated scenes: full control of the look, but the place shown would not be real, which could cost customer trust.
- Live 3D scenes: heavy on phones and the least realistic.
- Pinterest pictures (asked for later): not used, because they are other people's copyrighted work.
- Unsplash and Pexels: Unsplash refused automated access and Pexels needs a key, so the photos came from Wikimedia Commons.

## Watch out
- Keep the photo credits on the page: most of these licences require them.
- Never describe the photos as our own trips.
- Avoid pictures of deities behind text.
- Pale photos make the words hard to read, so check contrast when swapping one.

In the code: photos in `web/public_html/assets/img/plans/`, credits in `web/private_data/plan-photos.json`, check with `BASE=http://127.0.0.1:8000 php tests/plans.php` from `web/`.
