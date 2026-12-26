# APP_FLOW — Unraveled Road

> **Version:** 1.0 · 23 Dec 2026 · Diagrams are Mermaid (render on GitHub, VS Code,
> Obsidian, or mermaid.live). Gate labels match `PRD.md`.

"App" here means the mobile-first website and the founder's operating workflow behind
it. There is **no native app** until Gate C.

---

## 1. Sitemap

```mermaid
flowchart TD
  H["Home /"] --> T1["/trips/goa-couple-getaway/"]
  H --> T2["/trips/kashmir-couple/"]
  H --> T3["/trips/jaisalmer-desert-camp/"]
  H --> T4["/trips/jaipur-pushkar-republic-day/"]
  H --> W["/trips/meghalaya/ — waitlist"]
  H --> C["/custom-trip/"]
  H --> HIW["/how-it-works/"]
  H --> A["/about/"]
  H --> CP["/cancellation-policy/"]
  H --> PT["/payment-terms/"]
  H --> PR["/privacy/"]
  T1 & T2 & T3 & T4 & W & C --> TY["/thank-you/?ref="]
  H -.->|post-launch| B["/plan-my-trip/ — Bunny"]
  H -.->|Gate B| D["/departures/ — fixed dates"]
  H -.->|Gate B| WF["/women-trips/"]
  H -.->|Gate B| BL["/blog/"]
  OPS["/ops/ — internal, basic auth, Gate B"]
```

Global on every page: header (submark + 4 links + "Plan my trip" button), sticky
WhatsApp button (bottom right, mobile), footer (contacts, policies, IG handles).

## 2. Primary flow — visitor to WhatsApp (Gate A)

```mermaid
flowchart TD
  S([Instagram reel / story / bio link<br/>Google / referral]) --> L{Landing page}
  L -->|Home| H[Hero + 3 entry points]
  H -->|Couples / Small groups / Women-first| F[Filtered package cards]
  L -->|Package link| P[Package page]
  F --> P
  P --> HUB[Pick hub: Jaipur / Delhi / own travel]
  HUB --> Q[Tap 'Get my quote']
  Q --> FORM[Quote form — bottom sheet on mobile]
  FORM -->|errors| FORM
  FORM -->|valid| API[POST /api/lead.php]
  API --> DB[(leads + lead_events)]
  API --> MAIL[Email to adi]
  API --> TY[Thank-you: ref UR-2701-0042<br/>'Continue on WhatsApp']
  TY --> WA[wa.me prefilled message]
  WA --> ADI([adi replies ≤ 1 hr])
  P -->|Sticky button| WA2[wa.me with package name] --> ADI
```

Rules:
- The form must never be the only path. The sticky WhatsApp button is always visible.
- The thank-you screen works even if the user never taps WhatsApp — adi has the lead
  from the email and the DB.
- If `pax > 10`, show a note before submit: "We run groups of 8–10. Tell us more and we'll
  suggest a split or a private trip."

## 3. Waitlist flow — Meghalaya (Gate A)

```mermaid
flowchart LR
  C[Meghalaya card<br/>'Coming Feb–Mar 2027'] --> P[Meghalaya page:<br/>story, draft route, what we're checking]
  P --> F[Waitlist form:<br/>name, WhatsApp, month, couple/group]
  F --> API[lead.php type=waitlist] --> TY[Thank-you:<br/>'We'll message you when rates are locked']
```

When Meghalaya rate sheets are signed (≥ 2 per stop + TT operator + backup), adi messages
every waitlist lead by hand from the phone, in small batches (no broadcast scripts).

## 4. Custom trip flow (Gate A)

Home → "Plan my custom trip" → same form + "Where do you want to go?" + "What kind of
trip?" (chips: slow, adventure, culture, honeymoon, snow, desert) → thank-you → WhatsApp.
Custom leads get a reply within 1 hour and a **yes/no within 24 hours**: if we have no
checked supply for that place, we say so instead of quoting blind.

## 5. Lead lifecycle (state machine)

```mermaid
stateDiagram-v2
  [*] --> new: form / waitlist / WhatsApp-only (adi logs it)
  new --> contacted: first WhatsApp reply (target ≤ 1 hr)
  contacted --> qualified: dates + pax + budget confirmed
  contacted --> lost: no reply after day-2 and day-5 follow-ups
  qualified --> sourcing: need DMC/hotel/cab confirmation
  sourcing --> quoted: quote PDF sent (target ≤ 24 hr), valid 48 hr
  sourcing --> declined_by_us: can't clear 20% / ₹6k floor or no checked supply
  quoted --> won: advance paid to company account
  quoted --> lost: expired / chose competitor / price
  quoted --> quoted: revised (new version)
  won --> [*]
  lost --> [*]
  declined_by_us --> [*]
  new --> spam
```

Every transition is a row in `lead_events` with timestamp and note. `lost` requires a
reason: `price`, `dates`, `went_elsewhere`, `no_reply`, `not_serious`, `other`.

## 6. Quote → booking → trip (founder ops; system support from Gate B)

```mermaid
sequenceDiagram
  participant C as Customer
  participant A as adi
  participant S as Supplier (DMC/hotel/cab)
  participant R as Razorpay (Gate B)
  C->>A: WhatsApp: quote request (ref)
  A->>C: Reply ≤ 1 hr, confirm dates/pax/budget
  A->>S: Ask net rate + availability (never reveal sell price)
  S-->>A: Written rate + hold
  A->>A: Price = net ÷ (1 − margin). Check ≥ 20% and ≥ ₹6,000
  alt fails floor
    A->>C: Re-sourced option or honest no
  else passes
    A->>C: Quote PDF: good/better/best, included / not included / likely extras, cancellation %, valid 48 hr
  end
  C->>A: Accepts
  A->>R: Payment link for 30–50% advance (company account)
  C->>R: Pays
  R-->>A: Webhook: paid
  A->>S: Confirm booking + pay supplier advance only after written confirmation
  S-->>A: Written confirmation
  A->>C: Voucher within 2 hr — or full refund
  Note over A,C: Balance due 10–15 days before travel
  A->>C: Pre-trip pack: driver name/number/vehicle, stays, emergency contacts
  A->>C: Daily WhatsApp check-in during trip
  A->>C: Post-trip: NPS + Google review + photos/reel consent
```

Day-2 and day-5 follow-ups on any `quoted` lead with no reply. After day 5 → `lost (no_reply)`.

## 7. Group departure flow (Gate B)

```mermaid
flowchart TD
  R[Route has signed rates for every stop<br/>+ primary & backup supplier] --> D[Create departure: date, capacity 8–10, captain]
  D --> MIN{Minimum to run reached?<br/>default 6 paid by T-21 days}
  MIN -->|yes| GO[Confirm run → release holds to firm bookings]
  MIN -->|no| DEC[T-21: merge with another date, offer private trip, or cancel with 100% refund]
  GO --> OPS[Captain briefing, crisis playbook, backup cab/stay list]
  OPS --> TRIP[Trip] --> POST[NPS, reviews, incident log, supplier ratings]
```

Break-even occupancy per departure must be computed before the date goes live:
`min_pax = ceil(fixed_costs ÷ (price_per_pax − variable_cost_per_pax))`. If `min_pax > 8`,
the route is mispriced — fix it before publishing.

## 8. Vendor onboarding flow (internal, all gates)

```mermaid
flowchart LR
  FIND[Find: Google Maps, IndiaMART, Justdial,<br/>IG location tags, homestay owners] --> CALL[Call first]
  CALL --> MSG[WhatsApp intro, ~10 new chats/day max]
  MSG --> REQ[Ask 6 things: itinerary PDF unbranded, net B2B rate<br/>for 8–10 & per couple, stay + meal plan, vehicle,<br/>inclusions/exclusions, cancellation + payment terms + validity]
  REQ --> RS[Rate sheet in writing]
  RS --> CHK{3 quotes per trip?<br/>red flags?}
  CHK -->|ok| CON[Contracted — primary or backup]
  CHK -->|red flag| DROP[Drop]
  CON --> FAM[FAM / content ask — only after signing]
```

Red flags: no written quote, 100% upfront, no GST number (for DMCs), vague exclusions,
undercuts us retail, outside-state cab for local sightseeing.

## 9. Bunny flow (post-launch, behind test code)

```mermaid
flowchart TD
  E[Plan my trip with AI] --> G{access code valid<br/>or public?}
  G -->|no| X[Show normal quote form]
  G -->|yes| Q1[Q1 who's travelling: couple / friends / solo / women group]
  Q1 --> Q2[Q2 month] --> Q3[Q3 days] --> Q4[Q4 vibe: snow, desert, beach, hills, culture]
  Q4 --> Q5[Q5 start city] --> Q6[Q6 budget band]
  Q6 --> M{Catalog match?}
  M -->|yes| REC[1–2 packages + draft day-wise plan<br/>no prices, 'AI can make mistakes']
  M -->|no| CU[Custom trip → human]
  REC --> CTA[Get my exact quote] --> WA[wa.me with chat summary]
  CU --> WA
```

Guardrails at every step: no prices, no availability, no payment, stays on topic, says it
is an AI, max 30 messages per chat.

## 10. Error and edge states

| Situation | What the user sees |
|---|---|
| Form network error | "Couldn't send. Your details are safe in this form — tap to retry, or message us on WhatsApp" + button |
| Rate limited | Same WhatsApp fallback, no blame |
| Package archived but link shared on IG | 301 to closest live package or home, with a banner "This trip has changed — here's what's running" |
| Instagram in-app browser blocks wa.me | Show the number in text + copy button |
| JS disabled | Form posts normally to `/api/lead.php` and redirects to `/thank-you/?ref=` |
| Lead outside working hours | Thank-you says: "We reply 9 AM–9 PM. It's late — expect us by 10 AM." |
