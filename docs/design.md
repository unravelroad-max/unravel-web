# Unraveled Road: first-visit website (v1 build brief)

Date: 2026-12-19. Source: design conversation with the founder. Everything under "Decided" is the founder's call. Everything under "Builder's calls" was chosen by the assistant and can be changed.

## What it is
unraveledroad.com gives door-to-door itineraries for Indian travellers: solo (low to high budget), couples and corporate teams. The founder's promise: **travellers pay Unraveled Road ₹0**. The company earns a 5–10% referral margin from hotels and service partners, and shows that amount openly on every trip.

## Decided (founder)
- **First visit**: a short intro loader, then a closeable pop-up that asks who is travelling (Solo / Couple / Corporate team), from which city, and budget. Behind it is a general homepage.
- **Traveller switch**: a pill switch in the top bar, All / Solo / Couple / Corporate, always visible. Plus a **budget slider**. Both filter trips instantly with no page reload. The site must feel alive and respond fast.
- **Budget is door to door, per person**: from leaving home to coming back, for every traveller type.
- **Money model**: the traveller pays the partner's normal direct price. Unraveled Road earns 5–10% from partners. The group's own cab company does the road travel. Each trip card shows the cost breakdown, "You pay us ₹0" and "We earn ₹X from partners".
- **Solo mesh**: no room sharing by default (theft risk would land on the brand). Solo travellers can meet other Unraveled Road travellers along the same route. Sharing a stay is opt-in only, with agreed terms.
- **Verification**: everyone who books or joins a meet-up is verified by Aadhaar + phone. Nobody is asked for ID while browsing.
- **Goal of a first visit**: a lead. Either "Call me back" or a chat on WhatsApp. No booking on the site in v1.
- **Itineraries**: the team builds base trips; later an AI adjusts them. v1 uses team-built (dummy) trips only.
- **Loader**: seen from behind a kinetic-yellow boxy 4x4 (Jimny/Thar type, own drawing, not a brand copy) with camping luggage on the roof, driving through a dark tunnel like the Atal Tunnel, a small light at the far end, then bursting out into a snowy Manali valley. Then the scene drops to the bottom and the hero appears. Use the current drawn car.

## Reference the founder shared (a dashcam short of the Atal Tunnel exit; mood only, do not copy)
- Inside: very dark tunnel, **rows of small white LED dots** running along both upper walls and converging to the exit, round red speed-limit signs on the walls, the exit a bright squarish opening framing a snow mountain.
- Outside: **deep cold blue sky**, one huge snow mountain with dark rock streaks filling the view, wet dark road, white cloud on the ridge. Cinematic, cold, high contrast.

## Builder's calls
- **Stack**: Next.js 14 (app router) + React 18 + TypeScript + Tailwind 3 + framer-motion. Same as the group's Recruitkr-Web, so the team already knows it. Project lives in `site/`.
- **One page** (`/`). Traveller type, city and budget are client state, mirrored to the URL (`?for=solo&from=delhi&budget=25000`) and saved in localStorage.
- **No backend, no database, no login in v1.** Trips are a typed data file.
- **Call me back**: a small form (name, phone, preferred time) posting to `/api/callback`, which validates and forwards to the webhook in `CALLBACK_WEBHOOK_URL`. If the variable is missing the API answers 503 and the form says so. It never pretends to succeed.
- **WhatsApp**: a `wa.me` link to `NEXT_PUBLIC_WHATSAPP_NUMBER` with the trip, city, budget and traveller type prefilled.
- **Loader rules**: plays once per browser session, skippable by tap/Escape, skipped entirely for `prefers-reduced-motion`, about 5.5 s.
- **Dark theme only.** No light/dark toggle.

## Design direction: "highway signage"
Audience: Indian travellers, mostly on phones, many on a tight budget. They must remember the site.
- **Palette**: asphalt `#0d0f12` / `#17191c` / `#24262a`, road-marking white `#f1f3f5`, kinetic yellow `#d6e11c` (the only accent; dark text `#14160a` on it), snow blue `#dfe9f3` used sparingly, tail-light red `#ff3b3b` only for errors.
- **Memorable detail**: the page is a road. A dashed white centre line runs down the page as the scroll spine, and every section heading is an **Indian highway milestone stone** (rounded top, yellow cap, white body, black condensed text, e.g. "TRIPS · 03 KM"). Use it consistently; it is the brand.
- **Type**: a condensed, signage-like display face for headings and numbers, a plain readable sans for body. Load with `next/font`. Prices use tabular figures.
- **Tone of copy**: plain, direct, short. No marketing fluff. Rupee amounts in Indian format (₹1,00,000).
- **Motion**: fast and purposeful (150–300 ms). Trip cards re-flow smoothly when the filter changes. No decorative animation besides the loader.
- **Avoid**: purple gradients, blobs, stock-photo heroes, cards inside cards, emoji as icons in the final UI (use simple inline SVG icons).
- Must work at 390 px wide and 1440 px wide. Touch targets ≥ 44 px. Visible focus. WCAG AA contrast.

## Page, top to bottom
1. **Loader** (see above).
2. **Top bar** (sticky): wordmark, pill switch, "Call me back" button.
3. **Onboarding pop-up** (first visit, after the loader; closeable; reopen from a "Personalise" control): who → city → budget.
4. **Hero**: headline "Door to door trips. You pay us ₹0.", one supporting line, city select and budget slider with live rupee value, primary CTA "Plan on WhatsApp", secondary "Call me back".
5. **How we earn**: three plain facts: you pay us ₹0; same price as booking direct; we earn 5–10% from partners for sending guests.
6. **Trips**: count line ("6 trips fit your budget"), grid of trip cards. Card: type, title, days, from-city, total per person, breakdown lines (Travel, Stay, Food, Activities), "You pay us ₹0", "We earn ₹X from partners", two buttons (WhatsApp, Call me back). Empty state when nothing fits, with a nudge to raise the budget.
7. **Meet travellers on your route** (All and Solo views only): route, dates, how many verified travellers, "Own room always. Sharing only if you choose." Dummy data.
8. **Why trust us**: our group's own cabs; every traveller ID-verified before booking or meeting; plans built by our team.
9. **Footer** with a floating WhatsApp button on every screen.
- Per type: Couple and Corporate views hide the meet-up section; Corporate prices read "per head" and the hero line changes to suit a team offsite.

## Data contract (in `site/src/lib/types.ts`, `site/src/data/`)
```ts
type TravellerType = 'solo' | 'couple' | 'corporate';
type City = { id: string; name: string };
type CostLine = { label: 'Stay' | 'Food' | 'Activities'; amount: number; partnerEarning: number };
type Trip = {
  id: string; type: TravellerType; title: string; days: number; blurb: string;
  lines: CostLine[];                      // costs at the destination, per person
  travel: Record<string /*cityId*/, { amount: number; partnerEarning: number; mode: 'Cab' | 'Train' | 'Flight' }>;
};
type MeetUp = { id: string; route: string; from: string; to: string; travellers: number };
```
`lib/pricing.ts`: `tripTotal(trip, cityId)`, `tripEarning(trip, cityId)`, `filterTrips(trips, {type, cityId, budget})`, `formatINR(n)`. These carry the money promise, so they get unit tests.

## Not in v1 (do not build)
Accounts or login, Aadhaar verification flow, booking or payment, the WhatsApp chatbot itself, AI itinerary adjustment, a CMS or admin, real partner data, light theme, extra pages.

## Open items for the founder
Cab company's name, the WhatsApp number, where call-back leads should go (webhook), the real city list and real trips. Until then the site uses clearly marked placeholders.

## Source mockups
`.superpowers/brainstorm/2637402-1797662431/content/loader-road-car-v6.html` (loader: car drawing, tunnel and perspective maths to port) and `homepage-all-v1.html` in the same folder (section order and card content).
