# PRD: Unraveled Road

**Status**: Draft for founder review. **Last updated**: 2026-12-19. **Version**: 0.1
**Source**: `docs/design.md` (the founder's decisions) plus the architecture decisions agreed on 2026-12-19.
**Related documents**: `docs/TRD.md` (how it is built), `docs/APP_FLOW.md` (screens), `docs/DATABASE_SCHEMA.md` (tables and columns; it owns their names), `docs/BUILD_PLAN.md` (order of work and the trial build), `docs/DEPLOYMENT.md` (hosting). The merged list of open questions is in `MEMORY.md`.

How to read the tags in this document:

| Tag | Meaning |
|-----|---------|
| **[F]** | From the founder's brief in `docs/design.md`: either under "Decided (founder)", which is fixed, or part of "Page, top to bottom", which follows the mock-up the founder saw but has not been confirmed line by line. |
| **[ARCH]** | Agreed architecture decision (the founder chose Supabase and Postgres; the rest follows from that). |
| **[R]** | The assistant's recommendation, including everything under "Builder's calls" and "Design direction" in `docs/design.md`. Can be changed. |
| **[A]** | An assumption. Not checked yet. |
| **[OQ-n]** | Open question n in section 10. Not decided, nothing is invented for it. |

---

## 1. In one paragraph

Unraveled Road (unraveledroad.com) gives Indian travellers a door-to-door trip plan with the full price per person, from leaving home to coming back. The traveller pays Unraveled Road ₹0. They pay each hotel and service partner that partner's normal direct price. Unraveled Road earns a 5–10% referral margin from the partners and shows that amount on every trip. A first visit should end with a lead: the visitor asks for a call back or opens a WhatsApp chat.

---

## 2. Problem and who it is for

**The problem.** Planning a trip in India means pricing travel, stay, food and activities separately, and the real total only appears at the end. When an agent builds the plan, the traveller cannot see how much the agent adds to the price. Solo travellers also want company on the road, but sharing a room with a stranger is a theft and safety risk.

**Evidence.** None collected yet. This problem statement is the founder's view from the design conversation **[A]**. There are no user interviews, no usage data and no support history. Section 4 says how P0 and P1 are used to test it.

**Personas** (illustrative, to be checked against real leads **[A]**):

| Persona | Who | What they need | What stops them today |
|---------|-----|----------------|-----------------------|
| **Solo traveller**, tight to high budget | One person, mostly on a phone. At the low end every rupee counts; at the high end comfort matters more than price. | One number: what the whole trip costs from my door. Company on the route without giving up my own room. | Hidden costs. No safe way to meet other travellers. |
| **Couple** | Two people planning a short break. | A plan that is ready to go, a per-person price they can trust, privacy. | Time lost comparing hotels and cabs. Not knowing if the agent's price is inflated. |
| **Corporate team** | One person (HR, admin or a team lead) arranging an offsite for a group. | A price per head they can put in a budget approval, and one company to call. | Many vendors to coordinate. Quotes that are hard to compare. |

---

## 3. The promise and why it is different

| The promise | Status |
|-------------|--------|
| The traveller pays Unraveled Road ₹0. | **[F]** |
| The traveller pays the partner's normal direct price, the same as booking direct. | **[F]** |
| Unraveled Road earns 5–10% from partners for sending guests. | **[F]** |
| Every trip card shows the cost breakdown, "You pay us ₹0" and "We earn ₹X from partners". | **[F]** |
| The budget is door to door, per person, for every traveller type. | **[F]** |
| Road travel is done by the group's own cab company. | **[F]** |

**Why it is different.**
- The company's earning is printed on the trip. Agents and travel sites normally hide it.
- The price is one door-to-door figure from the visitor's own city, not a hotel price with extras added later.
- Solo travellers can meet verified travellers on the same route and still keep their own room.

**What the promise requires of us.** Every number on a card must be true. A total that does not add up, or a partner price above the direct price, breaks the product. The requirements in section 6.4 exist to prevent that.

---

## 4. Goals and how success is measured

**The first-visit goal is a lead [F]**: a submitted call-back request, or a WhatsApp chat opened from the site. There is no booking on the site before P3.

There is no baseline yet, so the business metrics below carry no target. Inventing one would only look like knowledge. The founder sets targets once the site has real traffic (open question in `MEMORY.md`). The three engineering targets are the assistant's proposals **[R]** and match `docs/TRD.md` section 6.5.

| Goal | Metric | Target | From phase |
|------|--------|-----------------|------------|
| First visit ends in a lead | Share of first-visit sessions with a call-back submitted or a WhatsApp button tapped | Not set | Trial round 1 (taps), P1 (saved leads) |
| Leads are real | Share of call-back leads the team reaches by phone | Not set | P1 |
| Leads are answered fast | Time from call-back request to the first call attempt, in working hours | Not set: depends on who calls back and in what hours **[OQ-3]** | P1 |
| Leads become trips | Share of leads that become a confirmed trip (confirmed offline until P3) | Not set | P1 |
| Personalisation is used | Share of first-time visitors who finish the pop-up (not close it) | Not set | P0 |
| The site feels instant | Time from moving the switch or slider to the trip list updating | Under 100 ms, no network request | P0 |
| The site loads on a budget phone | Largest Contentful Paint on a mid-range Android phone on 4G, measured after the loader | Under 2.5 s | P0 |
| The money is right | Trip cards where the total or "We earn" differs from the sum of its lines | 0, enforced by automated tests | P0 |
| The loader does not cost leads (guardrail) | Share of sessions that leave during the loader | Not set | P0 |

Notes:
- A WhatsApp tap is not proof that a chat started. Until the WhatsApp side reports chats, the tap is the measure **[A]**.
- These metrics need an analytics tool and a lead status. Neither is chosen yet: see **[OQ-9]** and **[OQ-3]**.

---

## 5. Scope by phase

| Phase | What it is | State |
|-------|------------|-------|
| **P0** | Front end only, with dummy data. One page. Call-back form and WhatsApp link. Shown on the trial link, not on the public domain. | In progress in `site/` |
| **P1** | Trips, cities, partners and leads in Supabase. The call-back form saves a lead. The team edits trips in the Supabase dashboard. No admin screen. | Next |
| **P2** | Traveller accounts by phone OTP, ID verification through a licensed KYC provider, route meet-ups between verified travellers. Opt-in stay sharing is built here but stays switched off until the terms are agreed **[OQ-12]**. | Later |
| **P3** | AI adjustment of base trips, WhatsApp chatbot hand-off, bookings. | Later, outline only |

**When the site goes public [R]:** at the end of P1, with real trips and a working lead path (`docs/BUILD_PLAN.md`). Before that, P0 is shown to the founder and a few testers on the trial link. The founder has not confirmed this: **[OQ-19]**.

| Feature | P0 | P1 | P2 | P3 |
|---------|----|----|----|----|
| Intro loader (tunnel to snow valley) | Yes | | | |
| Personalisation pop-up (who, city, budget) | Yes | | | |
| Traveller switch and budget slider, instant filter | Yes | | | |
| State in the URL and in localStorage | Yes | | | |
| Hero, "How we earn", "Why trust us", footer | Yes | | | |
| Trip cards with price breakdown | Dummy data | From `trips`, `trip_cost_lines`, `trip_travel_fares` | | |
| City list | Dummy data | From `cities` | | |
| Partner records and rates | | In `partners`, edited in the Supabase dashboard | | |
| Call-back form | Forwards to a webhook, or says honestly that it is unavailable | Saves a row in `leads` | | |
| WhatsApp link with prefilled message | Yes | | | Chatbot hand-off |
| Floating WhatsApp button | Yes | | | |
| "Meet travellers on your route" section | Dummy data | Dummy data | Real: `meetup_routes`, `meetup_members` | |
| Traveller account (phone OTP) | | | Yes: `travellers` | |
| ID verification (Aadhaar through a KYC provider) | | | Yes: `traveller_verifications` | |
| Opt-in stay sharing with agreed terms | | | Built, switched off until the terms are agreed: **[OQ-12]** | |
| My account page (verification status, routes joined) | | | Yes | |
| Corporate enquiry form (company, team size) | | No phase yet: **[OQ-15]** | | |
| Corporate view (per head, own hero line, no meet-ups) | Yes | | | |
| Admin screen for the team | | No: Supabase dashboard | **[OQ-13]** | |
| AI adjustment of base trips | | | | Yes |
| Booking | | | | Yes: `bookings` |
| Payment on the site | | | | **[OQ-8]** |

---

## 6. Functional requirements

Each requirement is a statement that can be tested as true or false. The phase is where it first applies. Requirements stay true in later phases unless replaced.

### 6.1 First visit and loader

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 1.1 | On the first page load in a browser session, the loader plays before the homepage is shown. | P0 | F |
| 1.2 | The loader shows, in order: the view from behind a kinetic-yellow boxy 4x4 with camping luggage on the roof; a dark tunnel with a small light at the far end; the exit into a snowy valley; the scene dropping to the bottom of the screen; the hero appearing. | P0 | F |
| 1.3 | The car is the project's own drawing. It carries no manufacturer's name, badge or copied design. | P0 | F |
| 1.4 | The loader ends by itself in about 5.5 seconds. | P0 | R |
| 1.5 | A tap, a click or the Escape key ends the loader at once and shows the hero. | P0 | R |
| 1.6 | The loader does not play again in the same browser session. | P0 | R |
| 1.7 | When the device asks for reduced motion (`prefers-reduced-motion`), the loader is not shown at all. | P0 | R |
| 1.8 | The page behind the loader loads while the loader plays. When the loader ends or is skipped, the hero is ready with no further wait. | P0 | R |

### 6.2 Personalisation pop-up

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 2.1 | On a first visit, after the loader ends or is skipped, a pop-up asks three things in this order: who is travelling (Solo / Couple / Corporate team), from which city, and the budget. | P0 | F |
| 2.2 | The pop-up can be closed at any step. Closing it leaves the general homepage showing all traveller types. | P0 | F |
| 2.3 | Finishing the pop-up sets the traveller switch, the city and the budget, and the trip list updates without a page reload. | P0 | F |
| 2.4 | After the pop-up has been finished or closed once, it does not open by itself again in that browser. A "Personalise" control reopens it at any time. | P0 | R |
| 2.5 | The pop-up asks for no name, phone number or ID. | P0 | F |
| 2.6 | The pop-up can be used with a keyboard alone: focus stays inside it while open, Escape closes it, and focus returns to the page after. | P0 | R |

### 6.3 Traveller switch and budget filter

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 3.1 | A pill switch with All / Solo / Couple / Corporate is in the sticky top bar and stays visible while scrolling, at 390 px and at 1440 px wide. | P0 | F |
| 3.2 | A budget slider shows its current value in rupees, in Indian format (₹1,00,000), and the value changes as the slider moves. | P0 | F |
| 3.3 | Changing the switch, the city or the budget updates the trip list without a page reload. | P0 | F |
| 3.4 | A trip is shown when all three are true: its type matches the switch (or the switch is on All); it has a travel fare from the chosen city; its door-to-door total per person from that city is less than or equal to the budget. | P0 | F (budget rule), R (the rest) |
| 3.5 | A trip with no travel fare from the chosen city is not shown. It is never priced as if travel were free. | P0 | R |
| 3.6 | A count line above the cards (for example "6 trips fit your budget") always equals the number of cards shown. | P0 | F |
| 3.7 | When no trip fits, an empty state is shown that suggests raising the budget. | P0 | F |
| 3.8 | Traveller type, city and budget are written to the URL (`?for=solo&from=delhi&budget=25000`). Opening that URL shows the same filtered view. | P0 | R |
| 3.9 | Traveller type, city and budget are saved in the browser. A return visit in the same browser starts with them. Values in the URL win over saved values. | P0 | R |
| 3.10 | Trip cards move to their new positions with a short animation (150–300 ms) when the filter changes. With reduced motion on, they change without animation. | P0 | F (feel), R (timing) |

### 6.4 Trip card and price breakdown

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 4.1 | Each trip card shows: traveller type, title, number of days, the from-city, the total per person, the lines Travel, Stay, Food and Activities with their amounts, "You pay us ₹0", "We earn ₹X from partners", a WhatsApp button and a "Call me back" button. | P0 | F |
| 4.2 | The total equals the travel fare from the chosen city plus the sum of the destination lines. It is calculated, never typed or stored by hand. | P0 | ARCH |
| 4.3 | "We earn ₹X" equals the partner earning on the travel fare plus the partner earning on every destination line. It is calculated, never typed or stored by hand. | P0 | ARCH |
| 4.4 | All amounts are whole rupees, shown in Indian format, in tabular figures. | P0 | ARCH, F |
| 4.5 | Changing the city changes the Travel line, the total and "We earn" on every card to match the fare from the new city. | P0 | F |
| 4.6 | Nothing in the product adds an Unraveled Road fee, markup or charge to any amount the traveller pays. | P0 | F |
| 4.7 | The pricing functions (`tripTotal`, `tripEarning`, `filterTrips`, `formatINR`) have automated tests, and the tests pass before any release. | P0 | R |
| 4.8 | While trips are dummy data, the site says clearly that they are sample trips and sample prices. | P0 | R |
| 4.9 | Trips, cost lines and travel fares are read from Supabase (`trips`, `trip_cost_lines`, `trip_travel_fares`). A change the team makes in the Supabase dashboard appears on the site without a code change, within about 5 minutes. | P1 | ARCH |
| 4.10 | Each cost line stores the traveller's price and the partner earning. The traveller's price is the partner's normal direct price. | P1 | F, ARCH |
| 4.11 | The public site can read only published trips and the amounts shown on a card. Partner contract details in `partners` are not readable from the browser. | P1 | ARCH |

### 6.5 Lead capture

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 5.1 | A "Call me back" form asks for name, phone number and preferred time. It opens from the top bar, the hero and every trip card. | P0 | F, R (fields) |
| 5.2 | The form is not accepted unless the name is filled and the phone is a valid Indian mobile number (10 digits starting with 6, 7, 8 or 9, with or without +91). The same checks run again on the server. | P0 | R |
| 5.3 | The lead carries the visitor's current traveller type, city and budget, and the trip when the form was opened from a trip card. | P0 | R |
| 5.4 | In P0 the form posts to `/api/callback`, which forwards the lead to the configured webhook. If no webhook is configured, the server answers with an error and the form says call-back is unavailable. | P0 | R |
| 5.5 | The form shows success only after the server confirms the lead was accepted. It never shows success on a failure. | P0 | R |
| 5.6 | The form saves the lead as a row in `leads` through a server route. The browser cannot read, list, change or delete leads. | P1 | ARCH |
| 5.7 | The form states, next to the submit button, what the phone number will be used for. The lead records that consent was given and when. Wording to be confirmed with a lawyer (DPDP Act 2023). | P1 | ARCH |
| 5.8 | Only named team members can read leads. | P1 | ARCH |
| 5.9 | The call-back route limits repeated submissions for the same phone number and from the same network address, so the form cannot be used to flood the team or to harass a phone number. | P1 | R |
| 5.10 | Each WhatsApp button opens a `wa.me` chat with the company's number and a message prefilled with the trip (if any), city, budget and traveller type. | P0 | R |
| 5.11 | A floating WhatsApp button is present on every screen. | P0 | F |
| 5.12 | If the WhatsApp number is not configured, no WhatsApp button opens a broken or wrong chat. | P0 | R |
| 5.13 | There is no booking and no payment on the site. | P0–P2 | F |

### 6.6 Solo route meet-ups

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 6.1 | The section "Meet travellers on your route" is shown in the All and Solo views and hidden in the Couple and Corporate views. | P0 | F |
| 6.2 | Each meet-up shows the route, the dates, the number of verified travellers and the line "Own room always. Sharing only if you choose." | P0 | F |
| 6.3 | While meet-ups are dummy data, the section says clearly that they are samples. | P0–P1 | R |
| 6.4 | Only a traveller who is verified by phone and ID can join a meet-up. | P2 | F |
| 6.5 | A visitor who is not a verified member of a route sees only the route, the dates and the count. They see no name, phone number or photo of any member. | P2 | R |
| 6.6 | Joining a meet-up does not change anyone's stay. Every traveller keeps their own room. | P2 | F |
| 6.7 | A traveller can leave a meet-up at any time, and the count updates. | P2 | R |
| 6.8 | A member can report another member. The team can remove a traveller from a meet-up and block them from joining others. | P2 | R |
| 6.9 | What members can see of each other (name, phone, photo) is not decided: **[OQ-11]**. Until it is, verified members of a route see each other's display name, which each traveller chooses when joining, and nothing else. | P2 | R |

### 6.7 Verification

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 7.1 | Browsing, filtering, seeing prices and sending a call-back request need no account, no ID and no verification. | P0 | F |
| 7.2 | A traveller must be verified by phone and by Aadhaar before they can join a meet-up or make a booking. | P2 (meet-ups), P3 (bookings) | F |
| 7.3 | The phone is verified by a one-time code sent to it. | P2 | ARCH |
| 7.4 | The ID check is done by a licensed KYC provider (DigiLocker or Aadhaar offline e-KYC). Unraveled Road's own forms never ask the traveller to type an Aadhaar number or upload the card. | P2 | ARCH |
| 7.5 | Unraveled Road stores only: verified or not, the last 4 digits, the provider's reference and the time. It never stores an Aadhaar number, a copy of the card or the e-KYC file. | P2 | ARCH |
| 7.6 | Verified status can be set only by the server after the provider confirms it. A traveller cannot set or change their own status. | P2 | ARCH |
| 7.7 | A traveller can read only their own account and verification record. | P2 | ARCH |
| 7.8 | Before the ID check starts, the traveller sees what will be checked, what will be stored and why, and must agree. Wording to be confirmed with a lawyer (Aadhaar Act, DPDP Act 2023). | P2 | R |
| 7.9 | When verification fails or is not finished, the traveller cannot join or book, and the screen says why and how to try again. | P2 | R |

### 6.8 Corporate

| No. | Requirement | Phase | Source |
|-----|-------------|-------|--------|
| 8.1 | In the Corporate view the hero line changes to suit a team offsite. | P0 | F |
| 8.2 | In the Corporate view prices read "per head". | P0 | F |
| 8.3 | In the Corporate view the meet-up section is hidden. | P0 | F |
| 8.4 | In the Corporate view only corporate trips are listed. | P0 | F |
| 8.5 | A lead sent from the Corporate view is marked as corporate, so the team can handle it differently. | P0 | R |

### 6.9 Later (P3, outline only)

These are not ready to build. Each needs its own short PRD before work starts.

| No. | Requirement | Area | Source |
|-----|-------------|------|--------|
| 9.1 | An AI-adjusted plan always starts from a base trip built by the team. | AI adjustment | F |
| 9.2 | The AI never produces a price. Every amount in an adjusted plan comes from cost lines and fares in the database, and the total and "We earn" are still calculated. | AI adjustment | R |
| 9.3 | An adjusted plan is labelled as adjusted. | AI adjustment | R |
| 9.4 | A chat started from the site reaches the chatbot with the visitor's traveller type, city, budget and trip. | Chatbot | R |
| 9.5 | A person on the team can take over any chatbot conversation. | Chatbot | R |
| 9.6 | Only a verified traveller can make a booking. | Booking | F |
| 9.7 | A booking keeps a copy of its price as it was when it was made (the total per person and what Unraveled Road earns), so later price changes do not alter it. | Booking | R |
| 9.8 | A booking charges the traveller no Unraveled Road fee. | Booking | F |

### 6.10 Quality bars for every screen

| No. | Requirement | Source |
|-----|-------------|--------|
| 10.1 | Every screen works at 390 px and at 1440 px wide. | R |
| 10.2 | Touch targets are at least 44 px. Keyboard focus is always visible. Text meets WCAG AA contrast. | R |
| 10.3 | Dark theme only. There is no light theme and no toggle. | R |
| 10.4 | The only decorative animation is the loader. Other motion lasts 150–300 ms. | R |
| 10.5 | Copy is plain and short. Rupee amounts use Indian format. | R |

---

## 7. Safety and trust rules

The rules in the table are the founder's and are fixed. A feature that breaks one is not shipped.

| Rule | What it means in the product |
|------|------------------------------|
| **No room sharing by default.** | Every plan gives each solo traveller their own room. The reason: a theft between strangers sharing a room would land on the brand. |
| **Sharing a stay is opt-in only, with agreed terms.** | Sharing is off unless each traveller involved turns it on for themselves and accepts the terms. Nobody can opt in for someone else. Nothing in the product nudges a traveller into sharing to save money. |
| **Verified travellers only.** | Everyone who joins a meet-up or books is verified by Aadhaar and phone first. |
| **No ID while browsing.** | Nobody is asked for ID, a phone number or an account to look at trips and prices. |
| **Show what we earn.** | Every trip shows "You pay us ₹0" and "We earn ₹X from partners". |
| **Same price as booking direct.** | The traveller's price on every line is the partner's normal direct price. |

The assistant adds these to support the rules **[R]**:
- Never pretend: a form does not show success unless it worked, and sample data is labelled as sample (a builder's call in `docs/design.md`).
- Store as little ID data as possible (requirement 7.5).
- Give members a way to report and the team a way to remove (requirement 6.8).
- Get the stay-sharing terms and the verification consent wording written or checked by a lawyer before P2 launches.

---

## 8. Non-goals

| Not doing | Until |
|-----------|-------|
| Booking or payment on the site | P3 |
| Accounts or login | P2 |
| Aadhaar verification flow | P2 |
| The WhatsApp chatbot itself | P3 |
| AI itinerary adjustment | P3 |
| An admin screen or CMS for the team (the Supabase dashboard is used instead) | Not before P2: **[OQ-13]** |
| A separate API server | Not planned |
| Extra pages beyond `/` | None in P0 and P1, except legal pages if a lawyer asks for them: **[OQ-10]**. P2 adds one: My account. |
| Light theme | Not planned |
| A mobile app | Not planned |
| Travel outside India, languages other than English | Not planned |
| Matching strangers into shared rooms to cut cost | Never, by the founder's rule |
| Reviews, ratings, a traveller social feed | Not planned |

---

## 9. Risks and how each is reduced

| Risk | Likelihood | Impact | How it is reduced |
|------|------------|--------|-------------------|
| A shown price is higher than the partner's direct price, or goes stale. The promise breaks in public. | Medium | High | Totals are calculated, not typed (4.2, 4.3). Partner rates live in one place (`partners`, cost lines). The team re-checks rates on a fixed schedule **[OQ-7]**. |
| "We earn ₹X" is wrong. | Low | High | Calculated from stored partner earnings, covered by automated tests (4.7). |
| Travellers do not believe "₹0". | Medium | High | The "How we earn" section explains it in three facts. The earning is shown per trip, not in fine print. |
| A harmful incident between travellers who met through the site. | Low | Very high | Own room by default, verified members only, report and remove (6.4–6.8). Terms checked by a lawyer. |
| Aadhaar or phone data is leaked or mishandled. | Low | Very high | The Aadhaar number and card are never stored (7.5). A licensed provider does the check (7.4). Leads are readable only by named team members (5.8). Confirm duties under the Aadhaar Act and the DPDP Act 2023 with a lawyer before P2. |
| Requiring Aadhaar turns away travellers who cannot or will not use it. | Medium | Medium | Verification is asked only at booking or joining, never while browsing (7.1). Whether another ID can be accepted is open: **[OQ-6]**. |
| Leads arrive and nobody calls back in time. | Medium | High | Decide where leads are worked and who owns them before P1 launches **[OQ-3]**. Track time to first call (section 4). |
| The loader costs visitors on slow phones. | Medium | Medium | Skippable, once per session, off for reduced motion, page loads behind it (1.5–1.8). Leave-during-loader is a guardrail metric. |
| The call-back form is abused with fake or other people's numbers. | Medium | Medium | Server-side validation and rate limiting (5.2, 5.9). |
| The site launches with dummy trips and no real partners. | Medium | High | Sample data is labelled (4.8). P0 stays on the trial link. The site does not go public without real cities, trips and rates **[OQ-5]**, **[OQ-19]**. |
| The problem is not real: travellers do not value a shown margin. | Unknown | High | Treat P0 and P1 as the test. Measure lead rate and lead-to-trip rate. Talk to the first 10 leads of each traveller type before building P2. |
| The margin is unclear on travel done by the group's own cabs, or on trains and flights. | Medium | Medium | Decide what "We earn" shows on those lines before real data goes in **[OQ-4]**. |
| P2 and P3 grow before P1 is proven. | Medium | Medium | Each later phase starts only after the earlier phase's metrics are reviewed. P3 items each need their own PRD. |

---

## 10. Open questions

Nothing below is decided. The site uses clearly marked placeholders until each is answered. Owner for all: the founder, unless noted. These are the product questions; `MEMORY.md` holds the single merged list for the whole project, including the technical and hosting ones, and cites these numbers.

| No. | Question | Needed before |
|-----|----------|---------------|
| OQ-1 | What is the cab company's name, and may the site name it? | Public launch |
| OQ-2 | What is the WhatsApp number? Later, which chatbot vendor? | Number: trial round 1 if possible, public launch at the latest. Vendor: P3 |
| OQ-3 | Where are leads worked: a CRM, or the group's own OS? Who calls back, in what hours, and how are they told a lead arrived? | P1 |
| OQ-4 | What does "We earn" show on a travel line when the group's own cab company does the trip? And for train or flight travel, where there may be no referral margin? | P1 |
| OQ-5 | What are the real cities, trips and partner rates? Which partners have agreed to the 5–10% referral? | P1 |
| OQ-6 | Which KYC provider? Can a traveller without Aadhaar (for example a foreign national) verify another way? Does a private company need to offer an alternative to Aadhaar? Confirm with a lawyer. | P2 |
| OQ-7 | How often does the team re-check partner prices against the direct price, and who does it? | P1 |
| OQ-8 | At booking, does the traveller pay each partner directly, or pay through the site? If through the site, which payment gateway, and does money passing through Unraveled Road change the "You pay us ₹0" wording? | P3 |
| OQ-9 | Which analytics tool measures the metrics in section 4? None is chosen. Does it need a cookie or consent notice? Confirm with a lawyer. | Trial round 1, if visits are to be measured there |
| OQ-10 | Are a privacy policy and terms page needed before the call-back form collects phone numbers? Confirm with a lawyer. This would add pages beyond `/`. | P1 |
| OQ-11 | In a meet-up, what can verified members see of each other, and when: name, phone, photo? | P2 |
| OQ-12 | When does opt-in stay sharing ship, and what are the "agreed terms"? Recommendation: not until meet-ups have run for a while without incident, and with terms written by a lawyer. | P2 |
| OQ-13 | When does the team need its own admin screen instead of the Supabase dashboard? | After P1 |
| OQ-14 | For a corporate booking, is only the person who books verified, or every team member? | P3 |
| OQ-15 | Should the corporate call-back form also ask for company name and team size? Recommendation: yes, both optional. `leads` has no columns for them yet. | P1 |
| OQ-16 | Is there a minimum age for joining a meet-up or booking? Confirm with a lawyer. | P2 |
| OQ-17 | Should solo travellers be able to limit meet-ups, for example women-only groups? | P2 |
| OQ-18 | Is the 5–10% margin a fixed rule the product should enforce, or only the usual range? | P1 |
| OQ-19 | Does the site go public at the end of P1 (recommended), or earlier with labelled sample trips? | Trial round 1 |
| OQ-20 | What targets should the business metrics in section 4 have? | After the first weeks of real traffic |
