# Unraveled Road: app flow

Date: 2026-12-19. Companion to `docs/design.md` (the founder's decisions). This document lists every path a person takes through the site, screen by screen.

**How to read the tags**

| Tag | Meaning |
|---|---|
| **(F)** | From the founder's brief in `docs/design.md`: either under "Decided (founder)", which is fixed, or part of "Page, top to bottom", which follows the mock-up the founder saw but has not been confirmed line by line. |
| **(R)** | The assistant's recommendation, including everything under "Builder's calls" in `docs/design.md`. Can be changed. |
| **(A)** | An assumption, made so the flow is complete. Needs a yes or no. |
| **(Q)** | Open question. Not decided. Listed again in section 11. |

**Phases**

| Phase | What a person can do |
|---|---|
| P0 (being built) | See the loader, answer the pop-up, browse and filter dummy trips, open WhatsApp, ask for a call back (forwarded to a webhook). Shown on the trial link only. |
| P1 | The same paths. Trips come from Supabase. The call-back form saves a lead in `leads`. The public launch is recommended at the end of P1; the founder has not confirmed. |
| P2 | Sign up by phone OTP, verify ID through a licensed KYC provider, join a route meet-up. Opting in to a shared stay is built here but stays switched off until the founder and a lawyer have agreed the terms. |
| P3 | Book a trip. AI adjusts a base trip. WhatsApp opens a chatbot. |

Table and column names in `code font` are the ones in `docs/DATABASE_SCHEMA.md`, which owns them. Routes (`/api/...`) are the ones in `docs/TRD.md` section 8.

---

## 1. First visit (P0)

```mermaid
flowchart TD
  A["Opens unraveledroad.com"] --> B{"Reduced motion set, or loader already played in this browser session?"}
  B -->|"Yes"| D["Homepage"]
  B -->|"No"| C["Loader, about 5.5 s"]
  C -->|"Finishes, or tap / Escape to skip"| D
  D --> E{"Pop-up seen before, or link already carries choices?"}
  E -->|"Yes"| H["Homepage with saved or linked choices"]
  E -->|"No"| F["Pop-up: who, city, budget"]
  F -->|"Finishes all 3 steps"| G["Choices saved"]
  F -->|"Closes early"| G2["Answers so far saved, rest stay default"]
  G --> H
  G2 --> H
  H --> I["Browse, filter, WhatsApp, Call me back"]
```

**Steps**

1. The person opens the site. The loader plays: seen from behind the yellow 4x4, dark tunnel, exit into the snowy valley, then the scene drops and the hero appears **(F)**.
2. The pop-up opens over the general homepage **(F)**. It asks three things in order: who is travelling, from which city, budget per person **(F)**.
3. Each answer takes effect at once on the page behind the pop-up **(R)**. The page is personalised when the pop-up closes.
4. The person lands on the homepage with the pill switch, city and budget already set.

**Variations**

| Case | What happens |
|---|---|
| Skips the loader (tap, click, Escape) | Loader ends at once. Flow continues at step 2 **(R)**. |
| Device set to reduced motion | No loader at all. Homepage and pop-up appear directly **(R)**. |
| Closes the pop-up early (X, Escape, tap outside) | Answers given so far are kept. Unanswered ones stay at defaults: All, Delhi, ₹1,00,000. The pop-up does not open by itself again **(R)**. "Personalise" in the top bar reopens it **(R)**. |
| Returning visitor, new browser session | Loader plays again (it plays once per session **(R)**). No pop-up. Saved choices are applied. |
| Returning visitor, same session (reload, back) | No loader, no pop-up. Saved choices are applied. |
| Opens a link that carries choices (`?for=solo&from=delhi&budget=25000`) | The link's choices win and are saved. The pop-up does not open by itself **(R)**. Useful for shared links and ads. Not built: on 2026-12-19 the P0 code still opens the pop-up for a first-time visitor on such a link. |
| Link carries a bad value (unknown city, budget out of range) | That value falls back to its default without an error. The URL is corrected **(R)**. |

### Screen: Loader

| | |
|---|---|
| Shows | The tunnel-to-valley scene. A "Skip" control. |
| Person can | Wait, or skip by tap, click or Escape. |
| Reads | Session flag "loader played" (sessionStorage key `ur:intro`). The reduced-motion setting. |
| Writes | Session flag "loader played". |
| Loading | The loader is itself the loading screen. The homepage loads behind it. |
| Empty | Not applicable. |
| Error | If the scene fails to start, skip straight to the homepage. Never block the site on the loader **(R)**. |

### Dialog: Onboarding pop-up

| | |
|---|---|
| Shows | Step 1: Solo / Couple / Corporate team. Step 2: city list. Step 3: budget slider with a live rupee value. Step count. Close button. |
| Person can | Pick an answer, go back a step, finish, or close at any step. |
| Reads | P0: city list from `site/src/data/cities.ts`. P1+: `cities`. |
| Writes | Traveller type, city, budget to the URL and localStorage (key `ur:prefs`). "Pop-up seen" flag to localStorage. Nothing goes to a server. |
| Loading | None. The city list arrives with the page. |
| Empty | Not applicable. The city list is never empty; if it were, step 2 is skipped. |
| Error | None possible; nothing is sent. |
| Accessibility | Focus stays inside the dialog. Escape closes. Focus returns to the page. |

---

## 2. Browsing and filtering (P0, P1)

```mermaid
flowchart TD
  A["Homepage"] --> B["Changes pill switch, city, or budget slider"]
  B --> C["Trip list re-filters in the browser, no reload"]
  C --> D{"Any trips fit?"}
  D -->|"Yes"| E["Count line and trip cards re-flow"]
  D -->|"No"| F["Empty state with a nudge"]
  F -->|"Taps the nudge"| B
  E --> G["Reads a card, then WhatsApp or Call me back"]
  B --> H["URL and localStorage updated"]
```

**Steps**

1. The person taps All / Solo / Couple / Corporate in the top bar **(F)**. The switch is always visible, also on phones.
2. They pick a departure city and drag the budget slider **(F)**. The rupee value updates live.
3. The trip list filters at once, with no page reload **(F)**. A trip is shown when its type matches, it can start from the chosen city, and its door-to-door total per person is at or under the budget. A trip exactly on the budget is shown.
4. The count line updates ("6 trips fit your budget"). Cards re-flow smoothly.
5. Every change is written to the URL (without adding browser history entries **(R)**) and to localStorage.

**Slider range (A):** ₹5,000 to ₹1,00,000 in steps of ₹1,000, starting at ₹1,00,000 so a new visitor sees every trip. These are the mock-up's values. The real range must follow real trip prices.

### Screen: Homepage (one page, `/`)

| Section | Shows | Person can |
|---|---|---|
| Top bar (sticky) | Wordmark, pill switch, "Personalise", "Call me back". From P2: "Sign in" or the person's name. | Switch type, reopen the pop-up, open the call-back form. |
| Hero | Headline "Door to door trips. You pay us ₹0." **(F)**, one supporting line, city select, budget slider. | Change city and budget. "Plan on WhatsApp". "Call me back". |
| How we earn | Three facts: you pay us ₹0; same price as booking direct; we earn 5–10% from partners **(F)**. | Read. |
| Trips | Count line, grid of trip cards, or the empty state. | See section 2 and the card below. |
| Meet travellers on your route | Route, dates, number of verified travellers, "Own room always. Sharing only if you choose." **(F)**. Shown in All and Solo only **(F)**. | P0, P1: read only (dummy data). P2: join, see section 8. |
| Why trust us | Own cabs, every traveller ID-verified before booking or meeting, plans built by our team **(F)**. | Read. |
| Footer + floating WhatsApp button | Links, the button on every screen **(F)**. | Open WhatsApp. |

| Homepage data and states | |
|---|---|
| Reads, P0 | `site/src/data/trips.ts`, `cities.ts`, `meetups.ts` (all marked placeholder). |
| Reads, P1 | Published `trips` with their `trip_cost_lines` and `trip_travel_fares`, and active `cities`. The server reads them with the anon key when it builds the page; the browser itself makes no database call in P1. `partners` is never readable with that key. Meet-ups stay dummy until P2. |
| Writes | URL and localStorage only. |
| Loading, P0 | None. Data ships with the page. |
| Loading, P1 | All published trips arrive inside the page, which is rebuilt in the background every 5 minutes; filtering stays in the browser, so the switch and slider never wait on the network **(R)**. |
| Empty | See the two empty states below. |
| Error, P1 | If trips cannot be read during a rebuild, the last good copy of the page keeps being served. A first build that cannot read trips fails and is not released, so a visitor never sees a page without trips **(R)**. |

### Component: Trip card

| | |
|---|---|
| Shows | Type, title, days, from-city, total per person, lines for Travel (with Cab / Train / Flight), Stay, Food, Activities, "You pay us ₹0", "We earn ₹X from partners" **(F)**. |
| Person can | "Plan on WhatsApp" (section 3). "Call me back" (section 4). P3: "Book". |
| Reads | The trip, its cost lines, and the travel fare for the chosen city. |
| Rule | Total and "We earn" are always added up from the lines. Never typed by hand. A trip with no travel fare from the chosen city is not shown; it is never priced as free travel. |

### Empty states

| Case | Shows | Nudge |
|---|---|---|
| Budget too low | "No trips fit ₹X from Delhi." Names the cheapest matching trip and its price **(R)**. | One tap raises the budget to that price **(F: nudge to raise the budget)**. WhatsApp as the second option. |
| No trips of this type from this city (possible from P1, with real data) | "No Couple trips from Jaipur yet." | Change city, switch to All, or "Tell us where you want to go" on WhatsApp **(R)**. |

---

## 3. Trip card → "Plan on WhatsApp" (P0, P1)

```mermaid
flowchart TD
  A["Taps Plan on WhatsApp"] --> B{"Where from?"}
  B -->|"Trip card"| C["Message includes the trip"]
  B -->|"Hero or floating button"| D["Message has no trip"]
  C --> E["wa.me link opens in a new tab or the WhatsApp app"]
  D --> E
  E --> F["Message is prefilled. The person presses Send."]
  F --> G["The team replies on WhatsApp. P3: the chatbot replies."]
```

**Steps**

1. The person taps "Plan on WhatsApp" on a trip card, in the hero, or on the floating button.
2. WhatsApp opens with a prefilled message. The person can edit it. Nothing is sent until they press Send.
3. The conversation continues in WhatsApp. The site's job ends here.

**Prefilled message** (as built in `site/src/lib/whatsapp.ts`):

```
Hi Unraveled Road, I want to plan a trip.
Trip: Spiti road trip (7 days, ₹24,500 per person from Delhi)   <- only from a trip card
Travelling: Solo                                                <- left out when the switch is on All
From: Delhi
Budget: ₹25,000 per person, door to door
```

From a trip card, the trip's own type is used, not the switch. A corporate trip reads "per head" even in the All view.

| | |
|---|---|
| Reads | Current type, city, budget; the trip if tapped from a card; `NEXT_PUBLIC_WHATSAPP_NUMBER`. |
| Writes | Nothing, in P0 and P1. The person's phone number reaches the team only inside WhatsApp. |
| Loading | None. It is a link. |
| Empty | Not applicable. |
| Error | WhatsApp not installed: WhatsApp's own page offers the app or WhatsApp Web. Outside our control. |
| Placeholder number | Until `NEXT_PUBLIC_WHATSAPP_NUMBER` is set, the link carries no number (`https://wa.me/?text=...`), so WhatsApp asks the person to choose a contact, and the hero and the floating button show a visible "number not set yet" mark (built on 2026-12-19). No wrong chat can open, which is what PRD requirement 5.12 asks. Production must not launch without the real number **(R)**. |

**(Q)** Should a WhatsApp tap be counted (anonymous, no personal data) so the team can compare it with call-backs?

---

## 4. "Call me back" form (P0, P1)

```mermaid
flowchart TD
  A["Taps Call me back: top bar, hero, or trip card"] --> B["Dialog: name, phone, preferred time"]
  B --> C["Presses Send"]
  C --> D{"Fields valid in the browser?"}
  D -->|"No"| E["Validation error: message under each wrong field"]
  E --> B
  D -->|"Yes"| F["Sending: button disabled"]
  F --> G{"Server answer"}
  G -->|"Saved"| H["Success: we will call you"]
  G -->|"Rejected by server checks"| E
  G -->|"Not set up, server error, or no network"| I["Failure: nothing was saved, values kept"]
  I -->|"Try again"| C
  I -->|"WhatsApp instead"| J["WhatsApp hand-off, section 3"]
  H --> K["Closes dialog, back to where they were"]
```

**Steps**

1. The person opens the form from the top bar or hero (no trip attached) or from a trip card (that trip attached).
2. They enter name, phone and preferred time **(R)**. From P1 a line under the button says what they agree to.
3. They press Send. The form is checked in the browser, then again on the server.
4. They see one of three results: success, validation error, or failure. The form never shows success unless the lead was really accepted **(R: "never pretends to succeed", a builder's call in `docs/design.md`)**.

### Dialog: Call me back

| | |
|---|---|
| Shows | Name, phone, preferred time. If opened from a card: the trip title as a read-only line. From P1: the consent line. Send button. |
| Person can | Fill in, send, close (Escape, X). On a phone the dialog is a full-height sheet. |
| Sent with the form | P0, as built: `name`, `phone`, `time`, and `tripId` when opened from a card. P1 adds `consent` and what the person was looking at (traveller type, city, budget), so the caller knows the context. Field names are in `docs/TRD.md` section 8.1. |
| Reads | Current type, city, budget, trip. |
| Writes, P0 | `POST /api/callback` → server validates → forwards to the webhook in `CALLBACK_WEBHOOK_URL`. Nothing is stored by the site. |
| Writes, P1 | `POST /api/callback` → server validates → calls `create_lead()` with the service-role key, which checks the rate limits and inserts one row in `leads`. The browser cannot read or write `leads` directly. |
| Loading | "Sending…". Send button disabled so a double tap cannot send twice. |
| Empty | Not applicable. |

**Field rules (R)**

| Field | Rule | Message when wrong |
|---|---|---|
| Name | 2 to 60 characters. Letters in any script, spaces, dots, apostrophes, hyphens. | "Enter your name, in letters only." |
| Phone | Indian mobile: 10 digits starting 6–9. `+91`, a leading `0` and spaces are accepted and stripped. | "Enter a 10-digit mobile number." |
| Preferred time **(A)** | One choice: Morning / Afternoon / Evening / Any time (sent as `morning`, `afternoon`, `evening`, `anytime`). Starts on "Any time", so it cannot be left empty. | None needed. |

**Result states**

| State | When | The person sees | What was saved |
|---|---|---|---|
| Success | Server accepted the lead (200). | "Request sent. We will call {phone} {time}." A Done button. | P0: sent to the webhook. P1: one `leads` row. |
| Validation error | A field breaks a rule, in the browser or on the server (400). | Red message under each wrong field. Focus moves to the first one. Typed values stay. | Nothing. |
| Failure: not set up | `CALLBACK_WEBHOOK_URL` is missing in P0, or the database settings are missing in P1 (503) **(R)**. | "Call-back is not set up yet. Nothing was sent. Message us on WhatsApp instead." | Nothing. |
| Failure: server or network | Webhook or database error (502), or the phone is offline. | "We could not save your request. Nothing was sent. Try again, or message us on WhatsApp." Typed values stay. | Nothing. |
| Failure: too many tries **(R)** | P1: too many requests for the same phone number or from the same network address (429). | "Too many requests. Nothing new was saved. Try again later, or message us on WhatsApp." | Nothing. |

**Consent and privacy**

- Name and phone are personal data. The form states its purpose in one line, for example: "By sending, you agree that Unraveled Road may call or WhatsApp you about this trip." **(R)**
- Only named team members can read `leads`. In P1 that means the few people with a Supabase dashboard login (`docs/DEPLOYMENT.md` section 12).
- Whether a tick box is needed, the exact wording, and how long leads are kept: **confirm with a lawyer** (DPDP Act 2023).

**(Q)** What call-back time can the team promise in the success message (for example "within 2 hours, 9 am to 9 pm")? **(Q)** Where are leads worked: a CRM or the group's own OS?

---

## 5. Differences by traveller type (P0, P1)

| | All | Solo | Couple | Corporate |
|---|---|---|---|---|
| Trips shown | Every type | Solo only | Couple only | Corporate only |
| Price label | Each card uses its own type's label | "per person" | "per person" | "per head" **(F)** |
| Hero supporting line | General | General | General | Changed to suit a team offsite **(F)**. Exact copy not written yet **(A)**. |
| Meet-up section | Shown **(F)** | Shown **(F)** | Hidden **(F)** | Hidden **(F)** |
| WhatsApp message | No "Travelling" line | "Travelling: Solo" | "Travelling: Couple" | "Travelling: Corporate team" |
| Call-back lead | Type left blank unless a trip is attached | Solo | Couple | Corporate |
| URL | no `for` | `for=solo` | `for=couple` | `for=corporate` |
| Budget | Door to door, per person, for every type **(F)** | | | |
| Later phases | | Meet-ups and opt-in shared stay (P2) | Booking (P3) | Corporate enquiry (section 9), booking (P3) |

---

## 6. Sign-up by phone OTP (P2)

A person is asked to sign up only when they join a meet-up or book. Never while browsing **(F)**.

```mermaid
flowchart TD
  A["Taps Join this route, Book, or Sign in"] --> B["Enters mobile number, agrees to the consent line"]
  B --> C["OTP sent by SMS"]
  C --> D["Enters the 6-digit code"]
  D --> E{"Code correct and not expired?"}
  E -->|"No"| F["Error: wrong or expired code. Resend after a short wait."]
  F --> D
  E -->|"Yes"| G{"First time?"}
  G -->|"Yes"| H["Asks their name, creates the traveller record"]
  G -->|"No"| I["Signed in"]
  H --> I
  I --> J["Returns to what they were doing"]
```

### Dialog: Sign in / sign up

| | |
|---|---|
| Shows | Step 1: phone field and consent line. Step 2: code field, "Resend" with a countdown, "Change number". Step 3 (first time only): their name (`travellers.full_name`). |
| Person can | Enter phone, enter code, resend, change number, close. |
| Reads | Supabase Auth. `travellers` (own row: does this person already have a record?). |
| Writes | Supabase Auth user and session. One row in `travellers` on first sign-in, created by the server. The person can then edit their own name, usual traveller type and home city, never the phone. |
| Loading | "Sending code…", "Checking…". Buttons disabled while waiting. |
| Empty | Not applicable. |
| Error | Wrong code: "That code is not right." Expired: "Code expired. Send a new one." Too many tries: locked for a few minutes. SMS not sent: "We could not send the code. Try again." with WhatsApp as the fallback. |

After sign-in the top bar shows the person's name with a small menu: My account, Sign out. Filters (type, city, budget) keep working exactly as before.

### Screen: My account (P2) (R)

| | |
|---|---|
| Shows | Name, phone (masked), verification status, routes joined, shared-stay choice per route. Path `/account` (provisional, TRD 8.2). |
| Person can | Start or retry verification, leave a route, change the shared-stay choice, sign out, ask for their data to be deleted. |
| Reads | `travellers`, `traveller_verifications`, `meetup_members`, `meetup_routes`. Only the person's own rows. |
| Writes | `meetup_members`: leaving a route and changing the display name directly; the shared-stay choice only through the server (`/api/meetups/{routeId}/share-stay`). A deletion request goes to the team (`POST /api/account/delete`). |
| Loading | Skeleton rows. |
| Empty | "You have not joined a route yet." with a link to the meet-up section. |
| Error | "Could not load your account. Retry." |

**(Q)** Which SMS provider sends the OTP? As far as the assistant knows, business SMS in India needs a registered sender and message template, which takes time to approve. This was not verified: ask the provider, and start early.

---

## 7. ID verification (P2)

Required before joining a meet-up or booking **(F)**. Phone is verified by the OTP in section 6; this step adds Aadhaar **(F)**.

```mermaid
flowchart TD
  A["Signed in, taps Join or Book, not yet verified"] --> B["Explainer: why, what we store, what we never store"]
  B --> C{"Agrees?"}
  C -->|"No"| D["Back to browsing. Nothing stored."]
  C -->|"Yes"| E["Goes to the licensed KYC provider: DigiLocker or Aadhaar offline e-KYC"]
  E --> F{"Provider result"}
  F -->|"Verified"| G["The provider tells our server by signed webhook; the server records the result"]
  F -->|"Cancelled or failed"| H["Not verified: reason shown, Try again"]
  F -->|"No answer yet"| I["Pending: we are checking"]
  I --> G
  H --> B
  G --> J["Verified badge. Continues to Join or Book."]
```

### Screen: Verify your ID

| | |
|---|---|
| Shows | Why: "Everyone you meet on a route is verified, and so are you." What is stored: verified yes/no, last 4 digits, the provider's reference, the time. What is never stored: the Aadhaar number, any copy of the card. A consent button. |
| Person can | Agree and continue to the provider, or go back. |
| Reads | `traveller_verifications` (current status, own row only). |
| Writes | Nothing from the browser. `POST /api/verification/start` opens the provider's page. The provider then calls `POST /api/webhooks/kyc`; the server checks the signature and writes `traveller_verifications` with the service-role key, keeping only the status, the last 4 digits, the provider's reference and the time. The person cannot set their own status. |
| Loading | "Opening the verification service…". After return: "Checking your result…". |
| Empty | Not applicable. |
| Error | Cancelled: "You stopped before finishing." Failed: "We could not verify this ID." Provider down: "The verification service is not answering. Try later." Each has Try again. Nothing is recorded as verified. |

| Status | Meaning | What the person can do |
|---|---|---|
| Not started | Never tried. | Browse. Asked to verify when they join or book. |
| Pending | Provider has not confirmed yet. | Wait. Cannot join or book. |
| Verified | Confirmed by the provider. | Join routes, book. |
| Failed | Provider said no, or the person cancelled. | Try again. |
| Revoked | The team withdrew a verification, for example after a complaint. | Cannot join or book, and no longer sees other members. Contact the team. |

**Confirm with a lawyer** before building: who may run Aadhaar-based checks and through which method (Aadhaar Act); the consent wording and retention (DPDP Act 2023); whether another ID must be offered to people who cannot or will not use Aadhaar. **(Q)** Which KYC provider?

---

## 8. Route meet-ups and shared stay (P2)

In P0 and P1 the meet-up section is read-only with dummy data. From P2 it is real.

```mermaid
flowchart TD
  A["Meet-up section, All or Solo view"] --> B["Taps Join this route"]
  B --> C{"Signed in?"}
  C -->|"No"| C1["Sign-up by OTP, section 6"]
  C1 --> D
  C -->|"Yes"| D{"Verified?"}
  D -->|"No"| D1["ID verification, section 7"]
  D1 --> E
  D -->|"Yes"| E["Join screen: what others will see, house rules"]
  E -->|"Agrees"| F["Now a member. Appears on the route to other verified members."]
  E -->|"Cancels"| A
  F --> G{"Wants to share a stay?"}
  G -->|"No, the default"| H["Own room. Nothing more to do."]
  G -->|"Yes"| I["Shared-stay terms shown in full"]
  I -->|"Agrees"| J["Marked open to sharing. Used only if another member also opts in."]
  I -->|"Declines"| H
  F --> K["Can leave the route at any time"]
```

**Rules**

- Own room is the default. Sharing a stay happens only if the person chooses it and agrees to the terms **(F)**.
- Only verified travellers can join **(F: verified before meeting)**, and only verified members of a route can see who else is on it **(R)**.
- A visitor who is not a member sees the route, dates and the count of verified travellers. Never names or phone numbers **(R)**.
- Phone numbers are never shown on the site. The team introduces members after each one agrees **(R)**. See the open question below.
- Routes are created by the team in the Supabase dashboard **(A)**.

### Section and dialogs: Meet-ups

| | Meet-up list (homepage section) | Join dialog | Shared-stay dialog |
|---|---|---|---|
| Shows | Route, dates, count of verified travellers, "Own room always. Sharing only if you choose." | What other members will see about you: the display name you choose here and nothing else **(A)**. House rules, a confirm button. | The full shared-stay terms, a tick box that starts unticked, a confirm button. |
| Person can | Join. Members: see the other members, leave. | Agree or cancel. | Opt in, or close without opting in. Withdraw later from My account. |
| Reads | Open `meetup_routes` and the counts from `open_meetups()`. Verified members only: `meetup_members.display_name` for that route. | `travellers`, `traveller_verifications` (own). | `meetup_members` (own row). |
| Writes | Nothing. | One row in `meetup_members` (`POST /api/meetups/{routeId}/join`). | `open_to_share_stay` and `share_terms_accepted_at` on the person's `meetup_members` row, written by the server only. |
| Loading | Skeleton cards. | "Joining…". | "Saving…". |
| Empty | No routes: "No routes open right now. Tell us where you are going." (WhatsApp). Route with nobody: "Be the first on this route." | Not applicable. | Not applicable. |
| Error | "Could not load routes. Retry." | "Could not join. Nothing was changed. Try again." Not verified: sent to section 7. | "Could not save your choice. You are still on own room." |

**(Q)** How do members contact each other: a team-run WhatsApp group, a team introduction one to one, or something on the site? **(Q)** The shared-stay terms: who writes them, and who is responsible if something goes wrong? Needs the founder and a lawyer. **(Q)** Is there a limit on members per route?

---

## 9. Corporate enquiry (later phase)

Until this exists, a corporate visitor uses the same WhatsApp and call-back paths, with "Corporate" attached. That already works in P0.

**(A)** No document gives this a phase, and the founder has not asked for it. It needs `leads` plus a few new columns, so it could ship any time after P1.

1. Corporate view → "Plan a team trip" in the hero or on a corporate card.
2. Form: contact name, phone, company, work email, team size, month or dates, departure city, budget per head, a note.
3. Same result states as section 4 (success, validation error, failure).
4. The team calls back with a plan.

| | |
|---|---|
| Reads | Current city, budget, trip. |
| Writes | One row in `leads` with `traveller_type` = `corporate`, through the server. `leads` has no columns for company, work email, team size, dates or a note today; they need a migration once the founder fixes the fields. |
| States | Same as the call-back form. |

**(Q)** For a team booking, is every team member ID-verified, or only the organiser?

---

## 10. Booking (P3, outline only)

```mermaid
flowchart TD
  A["Trip card: Book"] --> B{"Signed in and verified?"}
  B -->|"No"| C["Sections 6 and 7"]
  C --> D
  B -->|"Yes"| D["Chooses dates and number of travellers"]
  D --> E["Review: the same cost breakdown, You pay us ₹0, We earn ₹X"]
  E --> F["Confirms the request"]
  F --> G["Booking recorded as requested"]
  G --> H["Team and partners confirm"]
  H --> I["Confirmed: shown in My account"]
  H --> J["Not available: the team offers other dates"]
```

| | |
|---|---|
| Reads | `trips`, `trip_cost_lines`, `trip_travel_fares`, `travellers`, `traveller_verifications`. |
| Writes | `bookings` (outline only in the schema). The server copies the price from `trip_prices`; an amount sent by the browser is ignored. |
| States | Requested, confirmed, cancelled, completed. Loading and error states follow the call-back form pattern: never show "booked" unless it was saved. |

Also in P3: "Adjust this trip" (AI changes a base trip to the person's days and budget) and the WhatsApp chatbot at the other end of the same WhatsApp link. Neither changes the flows above.

**(Q)** How does money move? The founder's promise is that the traveller pays the partner's normal price and pays Unraveled Road ₹0. Whether the traveller pays each partner directly or pays once through a gateway is not decided, and it affects that promise. **(Q)** Which payment gateway, if any?

---

## 11. Screen inventory

| # | Screen or dialog | Kind | Phase | Opened from | Reads | Writes |
|---|---|---|---|---|---|---|
| 1 | Loader | Full screen | P0 | First page load in a session | sessionStorage | sessionStorage |
| 2 | Onboarding pop-up | Dialog | P0 | After the loader on a first visit; "Personalise" | `cities` | URL, localStorage |
| 3 | Homepage | Page `/` | P0 | Always | `trips`, `trip_cost_lines`, `trip_travel_fares`, `cities` | URL, localStorage |
| 4 | Trip card | Component | P0 | Trips section | Same as homepage | None |
| 5 | Empty state | Component | P0 | Trips section, when nothing fits | Same as homepage | Budget (on nudge) |
| 6 | WhatsApp hand-off | External link | P0 | Hero, trip card, floating button | Type, city, budget, trip | None |
| 7 | Call me back | Dialog | P0 | Top bar, hero, trip card | Type, city, budget, trip | P0 webhook; P1 `leads` |
| 8 | Meet-up section | Section | P0 dummy, P2 real | Homepage, All and Solo | `open_meetups()`, `meetup_routes`; members: `meetup_members` | None |
| 9 | Sign in / sign up | Dialog | P2 | Join, Book, top bar | Supabase Auth, `travellers` | Supabase Auth, `travellers` |
| 10 | Verify your ID | Screen + provider's pages | P2 | Join or Book when not verified; My account | `traveller_verifications` | `traveller_verifications` (server only) |
| 11 | Join route | Dialog | P2 | Meet-up section | `travellers`, `traveller_verifications` | `meetup_members` |
| 12 | Shared-stay consent | Dialog | P2, off until the terms exist | After joining; My account | `meetup_members` | `meetup_members` (server only) |
| 13 | My account | Page `/account` | P2 | Top bar menu | `travellers`, `traveller_verifications`, `meetup_members`, `meetup_routes` | `meetup_members` |
| 14 | Corporate enquiry | Dialog | No phase yet | Corporate hero and cards | Type, city, budget, trip | `leads` |
| 15 | Booking | Screens | P3 | Trip card | `trips` and price tables, `travellers`, `traveller_verifications` | `bookings` |

Not a visitor screen: in P1 the team edits `cities`, `partners`, `trips`, `trip_cost_lines` and `trip_travel_fares` in the Supabase dashboard. There is no admin screen on the site.

---

## 12. What is remembered between visits

When the page opens, each choice is taken from the first place that has a valid value: **URL, then localStorage, then the default** **(R)**.

| What | URL | localStorage (this browser) | Account (P2+, any device) | Default | Notes |
|---|---|---|---|---|---|
| Traveller type | `for=solo` / `couple` / `corporate`; absent means All | Yes | No | All | A shared link carries it. |
| Departure city | `from=delhi` | Yes | No | Delhi | Unknown city falls back to the default. |
| Budget | `budget=25000` (whole rupees) | Yes | No | ₹1,00,000 | Out-of-range values are pulled into range. |
| Pop-up already seen | No | Yes | No | Not seen | Set on finish or on close. |
| Loader already played | No | No (sessionStorage only) | No | Not played | Forgotten when the browser session ends, so the loader plays once per session **(R)**. |
| Call-back form contents | No | No | No | Empty | Name and phone are never kept in the browser **(R)**. |
| Lead | No | No | `leads` (server, not tied to a login) | None | Read only by the team. |
| Sign-in session | No | Kept by Supabase Auth in the browser | Yes | Signed out | Sign out clears it. |
| Verification status | No | No | `traveller_verifications` | Not started | Never stored in the browser. There is no "verified" column on `travellers`. |
| Routes joined, display name, shared-stay choice | No | No | `meetup_members` | None; own room | Follows the person across devices. |
| Bookings (P3) | No | No | `bookings` | None | |

Clearing browser data resets the first five rows only. The person then sees the pop-up again. Nothing on their account changes.

---

## 13. Open questions for the founder

These are the ones that change a screen. The single merged list for the whole project is in `MEMORY.md`.

1. The real WhatsApp number. Until then the WhatsApp buttons carry no number and WhatsApp asks the person to choose a contact.
2. Where call-back leads are worked: a CRM or the group's own OS.
3. What call-back time the success message may promise.
4. Final slider range and default budget, once real trip prices exist.
5. Does closing the pop-up early count as "seen"? This document says yes.
6. Should a link that already carries choices skip the pop-up? This document says yes.
7. Preferred-time choices on the call-back form.
8. The corporate hero line, and the fields of the corporate enquiry form.
9. Should WhatsApp taps be counted anonymously?
10. SMS provider for OTP, and the business SMS registration it needs.
11. KYC provider. Is there another ID route for people without Aadhaar? (lawyer)
12. How meet-up members contact each other. Member limit per route. What members see about each other.
13. Shared-stay terms and who carries the risk. (founder and lawyer)
14. Team bookings: is every member verified or only the organiser?
15. Booking: does the traveller pay partners directly or through a gateway? Which gateway?
16. Consent wording, tick box or not, and how long leads and verification records are kept. (lawyer, DPDP Act 2023)
