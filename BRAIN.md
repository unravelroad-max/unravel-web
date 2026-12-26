# Unraveled Road: why it is built this way

This file records the reasoning behind each major decision, so nobody has to argue it again. Read it before you reopen one.

**Sources.** `docs/design.md` (the founder's design conversation, written down 2026-12-19) and the architecture decisions of the same day. Section 11 records what was settled when the nine documents were checked against each other.

**How to read the labels.**

| Label | Meaning |
|---|---|
| **Founder** | The founder decided it. Fixed. Change it only with the founder. |
| **Assistant** | The assistant's recommendation. Can be changed; say why in `MEMORY.md`. |
| **Reading** | The founder's reason was not written down. This is the assistant's understanding of it. |
| **Not chosen** | The alternative this decision rules out. Unless it says "raised by the founder", it is the assistant's analysis, not a record of what was said. |
| **Open** | Not decided. Listed in `MEMORY.md`. |

## 1. The money model, and why it is shown openly

**Decided (Founder).** The traveller pays the partner's normal direct price. Unraveled Road earns 5–10% from hotels and service partners. The group's own cab company does the road travel. Every trip card shows the cost breakdown, "You pay us ₹0" and "We earn ₹X from partners".

**Why (Reading).** "Free" makes people ask how the company earns. Answering on the card, in rupees, is what makes ₹0 believable. Many of these travellers are on a tight budget and will compare the price with booking direct.

**What follows (Assistant).**
- The number shown must be true. So each cost line stores two amounts: the traveller's price and the partner earning. The total and "we earn" are added up from those lines. Nobody types a total.
- Money is whole rupees as integers. No paise, no rounding errors.
- A trip with no fare from the visitor's city is not shown from that city. The code refuses to price missing travel as free.

**Not chosen.**
- A booking fee or a markup inside the price. This is what the promise rules out.
- Saying "free" without showing the earning.
- Showing only a percentage. A rupee amount on each trip is harder to doubt.

**Open.** Whether "we earn" includes margin on the group's own cabs, and whether any partner pays on train and flight tickets. The dummy data assumes 5% on all travel. Also who checks that a partner's price really equals its direct price.

## 2. Budgets are door to door, per person

**Decided (Founder).** The budget covers leaving home to coming back, per person, for every traveller type.

**Why (Reading).** The traveller's real question is "what will this cost me in total". A destination-only price hides the travel, which from a far city can cost more than the trip itself.

**What follows (Assistant).** The price depends on the departure city. So travel fares are stored per trip per city (`trip_travel_fares`), apart from the costs at the destination (`trip_cost_lines`). Corporate prices read "per head"; they are still per person.

**Not chosen.** "Starting from" prices without travel. Per-group prices.

## 3. A closeable pop-up, then a pill switch that is always there

**Decided (Founder).** After the loader, a closeable pop-up asks who is travelling, from which city, and the budget. Behind it is a general homepage. A pill switch (All / Solo / Couple / Corporate) stays in the top bar, with a budget slider. Both filter trips instantly, with no page reload. The site must feel alive and fast.

**Why (Reading).** Three answers are enough to show the right trips. Closeable, because a visitor who wants to look around first must not be blocked. The pill switch keeps the choice visible and changeable, so the pop-up is a shortcut and not a gate.

**What follows (Assistant).**
- One page. The three choices are client state, mirrored to the URL and saved in localStorage. A link can be shared and a returning visitor is remembered, with no account.
- The pop-up reopens from a "Personalise" control.
- Couple and Corporate views hide the meet-up section.

**Not chosen.** A forced step-by-step gate before the site. A separate page per traveller type (reloads, three pages to maintain). Login to personalise.

## 4. Solo travellers meet on the route. They do not share rooms.

**Decided (Founder).** No room sharing by default. The founder's stated reason: theft risk would land on the brand. Solo travellers can meet other Unraveled Road travellers on the same route. Sharing a stay is opt-in only, with agreed terms.

**Why meet-ups (Reading).** Solo travellers still want company. A meet-up on the route gives that without the company putting two strangers behind one locked door.

**What follows (Assistant).** Meet-ups are between verified travellers only (`meetup_routes`, `meetup_members`), in P2. Members of a route see each other's chosen display name and nothing else, never a phone number. Opt-in sharing is built in P2 but stays switched off until the terms exist; only the server can record the opt-in, with the time the terms were accepted. The section shows on the All and Solo views only. The copy says "Own room always. Sharing only if you choose."

**Not chosen.** Matching solo travellers into shared rooms by default to cut the price.

**Open.** What the "agreed terms" for opt-in sharing say and who is liable. Confirm with a lawyer.

## 5. Verification, and how Aadhaar is handled

**Decided (Founder).** Everyone who books or joins a meet-up is verified by Aadhaar and phone. Nobody is asked for ID while browsing.

**Why (Reading).** Meet-ups put strangers together, so knowing who they are is the safety measure. Asking for ID before someone has even seen a trip would lose the lead.

**Decided (Assistant).**
- Verification goes through a licensed KYC provider (DigiLocker or Aadhaar offline e-KYC). We do not build our own.
- We never store the Aadhaar number or a copy of the card. We store only: verified status, the last 4 digits, the provider's reference, the time.
- Phone is verified by OTP when the traveller creates an account (P2).

**Why store so little.** The product needs the fact that a person is verified, not the number. Data we do not hold cannot leak from us. Aadhaar data and personal data are regulated in India (Aadhaar Act, DPDP Act 2023). Confirm the details with a lawyer.

**Not chosen.** Asking travellers to upload or WhatsApp a photo of the card. Staff checking IDs by hand. Keeping the full number "for records". Integrating with UIDAI ourselves.

**Open.** Which KYC provider. Whether Aadhaar may be the only accepted ID or another ID must be offered, and what happens for travellers without Aadhaar (confirm with a lawyer). Which SMS provider sends the OTP.

## 6. Capture a lead first. Booking comes later.

**Decided (Founder).** The goal of a first visit is a lead: "Call me back" or a WhatsApp chat. No booking on the site in v1.

**Why (Reading).** Booking needs payment, cancellation rules, partner availability and verification. None of that exists yet. These trips are sold in a conversation. A lead form can go live and be tested at once.

**What follows (Assistant).**
- The form asks for name, phone and preferred time. Nothing else. From P1 it also shows a consent line and sends what the visitor was looking at.
- P0: `/api/callback` validates and forwards to a webhook. P1: it saves a row in `leads` through server code, by calling the database function `create_lead()`, which also applies the rate limits.
- It never pretends to succeed. If the lead cannot be delivered, the form says so.
- The WhatsApp link is prefilled with the trip, city, budget and traveller type, so the team does not ask again.
- A phone number is personal data. Collect with consent, and limit who can read `leads`.

**Not chosen.** Online booking or payment in v1. Requiring an account to ask for a call.

**Open.** Where leads are worked (a CRM or the group's own OS). The WhatsApp number. The chatbot vendor. The payment gateway (P3).

## 7. The team builds trips. AI only adjusts them.

**Decided (Founder).** The team builds the base trips. Later, an AI adjusts them. v1 uses team-built trips only (dummy for now).

**Why (Reading).** Every price and partner earning must be real and agreed with a partner. An AI cannot invent a hotel rate. A team-built trip is a known product the team can stand behind on a call.

**What follows (Assistant).**
- P1: the team edits trips in the Supabase dashboard. No admin UI until the dashboard is clearly not enough.
- P3: the AI may choose and rearrange cost lines that already exist in the data (more days, a different stay). It must never produce a price. Totals stay derived.

**Not chosen.** AI-generated itineraries from nothing. Building a CMS or admin panel first.

## 8. The loader: tunnel to snow valley, a drawn 4x4

**Decided (Founder).** Seen from behind a kinetic-yellow boxy 4x4 (Jimny/Thar type, our own drawing, not a brand copy) with camping luggage on the roof. It drives through a dark tunnel like the Atal Tunnel, a small light at the far end, then bursts out into a snowy Manali valley. The scene then drops to the bottom of the screen and the hero appears. Use the current drawn car.

**Reference (Founder).** A dashcam short of the Atal Tunnel exit. Mood only, not to be copied: rows of small white LED dots converging to the exit, red speed-limit signs, a squarish bright opening framing a snow mountain; outside, deep cold blue sky and wet dark road.

**Why this scene (Reading).** It shows the product in five seconds: a road trip into the mountains. Dark to bright is the moment people remember. When the scene drops away, the page continues the same road.

**Why a drawing and not a live 3D model.** A photoreal 3D car was raised by the founder during the conversation. The decision recorded in `docs/design.md` is to use the current drawn car. The assistant's reasons for staying with it:

| Reason | Detail |
|---|---|
| Weight | The drawn loader is one SVG scene. The whole v6 mockup file is about 24 KB. A live 3D scene needs a 3D engine and a model file, usually hundreds of kilobytes to several megabytes. The audience is on phones, many on limited data. A loader should not need its own loader. |
| Phones | Live 3D depends on the phone's graphics chip. On low-end phones it stutters and drains battery. A drawing looks the same everywhere. |
| Brand copy | A photoreal Jimny or Thar is a copy of someone else's design. The founder asked for our own drawing. |
| Value | The loader lasts about 5.5 seconds and plays once per session. |

If a photoreal look is wanted later, the assistant's recommendation is a short pre-rendered video clip, not live 3D.

**Loader rules (Assistant).** Plays once per browser session. Skippable by tap or Escape. Skipped entirely for `prefers-reduced-motion`. About 5.5 seconds.

**Not chosen.** The earlier top-down view of the road (the founder asked for the view from behind the car). Live 3D, as above.

## 9. The "highway signage" identity

**Brief (Founder).** A dark grey road with white stripes, a kinetic-yellow car, and a site that travellers remember.

**Audience (from `docs/design.md`).** Indian travellers, mostly on phones, many on a tight budget.

**Decided (Assistant).** The system built on that brief. `docs/design.md` lists it as the design direction, not under the founder's decisions, so treat it as proposed until the founder confirms it.
- The page is a road. A dashed white centre line runs down it as the scroll spine.
- Every section heading is an Indian highway milestone stone: yellow cap, white body, black condensed text.
- Colours come from the road: asphalt greys, road-marking white, kinetic yellow as the only accent, snow blue sparingly, tail-light red for errors only.
- A condensed signage-like face for headings and numbers, a plain sans for body.
- Dark theme only.

**Why.** People remember one idea used everywhere, not many nice details. Every Indian road traveller knows a milestone stone at a glance. The yellow is the car's colour, so the loader and the page are one thing. Dark is the asphalt; a light theme would break the idea and double the design work.

**Not chosen.** The usual travel-site look (stock-photo heroes, gradients, many accent colours). A light theme or a toggle.

## 10. Stack and hosting

**Decided (Founder), 2026-12-19.** The backend is Supabase with Postgres. This replaces "no backend, no database in v1" in `docs/design.md`, which now describes phase 0 only.

Everything else in this section is **Assistant**.

| Choice | Why | Not chosen |
|---|---|---|
| Next.js 14 (app router), React 18, TypeScript, Tailwind 3, framer-motion, in `site/` | Same stack as the group's Recruitkr-Web. The team already knows it. | A different framework: two stacks for one team, nothing gained. |
| Supabase for Postgres, Auth and Row Level Security | The founder's instruction. It also gives phone-OTP login for P2 and a dashboard the team can edit trips in during P1. | Running our own Postgres and auth. |
| No separate API server. Next.js talks to Supabase. | The server work is a few writes. One less thing to host, secure and keep in the same region. | A separate Node API: another deploy and another auth layer. |
| Public data is read with the anon key (on the server in P1, also in the browser from P2). Privileged writes use the service-role key in server code. | RLS decides what a visitor can read. Leads, partner rates and verification status must never be writable from a browser. | Writing leads straight from the browser. |
| RLS enabled on every table. A table with RLS on and no policy (`partners`, `leads`) is closed to the public key. | One forgotten table is a data leak. "Every table" is a rule that can be checked. | RLS only on "sensitive" tables. |
| Vercel for the front end, functions pinned to Mumbai (`bom1`) | The group's other sites already deploy there. Every branch gets a preview URL, which is the trial build. | A new host for one site. |
| Supabase in Mumbai (`ap-south-1`) | Users are in India. A past project in this group was slow when the app server and the database sat in different regions. | Any region away from the app server. |
| Three environments: local (Supabase CLI), trial (the `trial` branch on Vercel + its own Supabase project), production (unraveledroad.com) | Tests and demos never touch real leads. | Sharing one database between trial and production. |
| Schema changes only through SQL files in `supabase/migrations/` | All three environments stay identical. Every change can be reviewed and replayed. | Changing tables in the dashboard. |
| Phases P0 to P3 | Each phase is usable on its own. Personal data and legal weight grow with each step (leads, then accounts and ID, then bookings and payment), so the simplest goes live first. | Building accounts, verification and booking before the first lead. |

**Open.** Vercel plan and team. Who holds the unraveledroad.com domain. Where the code repository lives (the project is not in git yet). Whether to move off Next.js 14 before P1 goes live: the assistant believes it is past its security-support window and did not verify that.

## 11. Settled when the documents were reconciled (2026-12-19)

Six documents were written in parallel and disagreed in places. All of these are **Assistant** decisions and can be changed.

| Decision | Why | What it replaced |
|---|---|---|
| `docs/DATABASE_SCHEMA.md` wins on table, column and function names and on types. | One owner for names stops drift. | Each document naming things its own way. |
| Leads are saved only through the database function `create_lead()`, which checks two rate limits and inserts in one call. `leads` gets an `ip_hash` column: a keyed hash of the caller's address, emptied after a day. | The lead form is public, so it needs a limit per phone and a limit per caller. A limit per phone alone does not stop a script that makes up numbers. One function call keeps the phone number out of any URL, which the database's request log would record. | The schema's first draft kept no trace of the address at all, and the TRD asked for a function the schema did not have. Whether the hash may be kept is on the lawyer's list. |
| The second environment is called "trial" everywhere, and so is its branch. | The founder's word is "trial build". Two names for one thing ("trial" and "staging") were already causing mismatches. | A `staging` branch and project behind a "trial" address. |
| P0 is shown on the trial link only. The public launch is recommended at the end of P1. | P0 shows made-up prices, and the site's promise is "same price as booking direct". The founder has not confirmed this. | "P0 public launch" in the PRD. |
| Meet-up members see a display name the traveller chooses, nothing else. | It is the least that still lets people recognise each other, and the schema already enforces it. | "First name and home city" in the app flow; "first names" in the PRD. |
| Opt-in stay sharing is built in P2 and stays off until the founder and a lawyer agree the terms. | The founder decided it exists; nobody has written the terms. | The feature sitting in P2 in some documents and in no phase in others. |
| A rate-limited visitor is told "Too many requests. Nothing new was saved." | "We already have your request" would be untrue for someone blocked by the per-address limit, and the form must never pretend. | Two different messages in the TRD and the app flow. |
| The call-back request keeps the field names the P0 form already sends (`name`, `phone`, `time`, `tripId`), and P1 only adds fields. | The form and its tests exist. Renaming fields buys nothing. | `preferredTime` and a nested trip id in the TRD. |
| Point-in-time database recovery is switched on before P2, not P3. | Identity records arrive in P2. | "From P3" in the TRD. |
| Business metrics have no target until there is real traffic. | There is no baseline. A made-up percentage would read as knowledge. | Proposed targets in the PRD. |
