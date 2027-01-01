# Stays and partner dashboard: backend design

Status: **DRAFT 2 for adi's approval. Nothing here is built.** Written 24 Dec 2026.
Draft 2 folds in an independent review of draft 1 (section 13 lists what changed).

Asked for (adi, 24 Dec): design the backend first, then the frontend around the budget
slider; every stay shows its details, lets the traveller add people, and gives trip
information about the area and amenities; a dashboard for owners of hotels, PGs, stays and
dormitories with a sign-up that takes all basic details including GST number if they have
one; travellers see stay photos by budget with a "Team verified in person" badge; the
location stays hidden until payment; the YouPI gateway is added later.

Lines marked **(my call)** are choices adi did not make. Each can be changed.

> **Changed on 28 Dec 2026:** a price no longer goes live by itself. Only an approval in `/ops/prices/` puts it on the site. Wherever this document says 36 to 72 or 48 hours, that part is out of date.

## Decided by adi on 24 Dec 2026 (these override anything below that differs)

1. **Unraveled Road is the seller.**
2. **Prices show on the stays pages.** This reverses the 18 Nov "no prices" decision for stays.
3. **Build steps 1 to 3 only.** No online payment yet; a stay is requested through the enquiry form.
4. **The price rule.** The owner proposes, in their dashboard, the price they receive per
   night, lower than their regular price. The backend adds the company's share and that
   is the traveller's price. The proposal then goes to the admin panel. If the admin
   neither approves nor declines, the price goes live by itself in 36 to 72 hours.

How rule 4 is built (in `web/private_lib/stays.php`, tested in `web/tests/stays.php`):
- Traveller price = owner's price ÷ 0.90, rounded up to the next ₹50. Our share is 10%
  or a little more, never under the 8% floor **(the 10% is my call)**.
- The traveller price may never be above the owner's regular price, so nobody pays more
  with us than by booking direct. An owner who asks for too much is told the most they
  can ask **(my call)**.
- A proposal goes live by itself 48 hours after it is made **(48 is my call, inside the
  36 to 72 hours asked for)**. The admin can approve it sooner, approve it with a
  different traveller price, or decline it.
- Going live by itself applies to prices only. A stay still appears on the site only
  after a team visit, with our photos and our words.
- So section 3's "admin prices each rate" and the "÷ 0.90 suggestion" are replaced by this.

---

## 1. What this changes in the recorded decisions

`new DOCS/CLAUDE.md` says its decisions are binding until changed there. Building this
changes the ones below. None of the documents has been edited; that happens only after a yes.

| Recorded decision | What this design does |
|---|---|
| 18 Nov: no prices on the website | The slider works on real prices, so stays show a price |
| 22 Dec: payments and bookings are Gate B, "do not build before 5 paid bookings" | Built at 0 bookings (build steps 4–5 only) |
| 22 Dec: budget slider and live inventory are Gate C (30–50 bookings a month) | Built now |
| PRD: no online checkout, "never a public checkout" | A traveller can pay for a stay on the site (steps 4–5 only) |
| PRD: vendors never see the website; deals happen on WhatsApp and email | Owners get a login |
| Rule 6.7: never reveal the sell price to vendors | Cannot hold for stays: the price is public and an owner can open their own listing. Still true for trips and quotes |
| Rule 6.5: numbered invoice for every payment | Stay payments need their own receipt numbers (added in section 5) |
| Rule 6.10: 8–12 live trips a month for one person | Every stay booking is three manual jobs for adi: match the payment, chase the owner, pay the owner |
| TRD: Razorpay payment links | YouPI is asked for instead (section 8) |
| GST: not registered, never shown or charged | Unchanged in the design, but selling stays online may force registration (section 12) |

Unchanged and still enforced: no check-in date before 1 February 2027 (a database check),
own photos only, no reviews, no fake urgency, no Aadhaar or ID numbers stored, margin
floor of 8% on a stay-only sale, "women only" shown as a fact about a room and never as a
filter chip, the loader stays on the home page.

The 1 January lead-collection launch should go ahead with the site as it is now. This work
is a separate section (`/stays/`) that goes live when it has real stays in it.

The old `CLAUDE.md` in the project root still describes the "₹0, no markup, Supabase"
product and is loaded into every session. It contradicts this design and `new DOCS/` until
adi retires it.

---

## 2. The main calls

1. **Unraveled Road is the seller. (my call)** The owner enters the amount they receive
   per night. Unraveled Road sets the price the traveller pays. The traveller pays
   Unraveled Road; Unraveled Road pays the owner. It matches "payment to the business
   account only" and it is the only model where hiding the property makes sense. The other
   model (owner is the seller, we take a commission) is compared in section 12.
2. **A stay goes public only after a team visit, and public photos are only the ones the
   team took. (my call)** The badge is then true for every listing. Owner photos are
   usually already on maps and booking sites, where an image search finds the property.
   This caps growth at how many places the team can visit. That is the honest version of
   the badge.
3. **Booking is on request, as decided on 16 Nov.** Pay, then the owner confirms, or the
   traveller gets a full refund. No live room inventory. Owners mark sold-out dates to
   keep refusals rare.
4. **The location is revealed when the booking is confirmed, not at the moment of
   payment. (my call)** If it were revealed on payment and the owner then said no, the
   traveller would get the address and a refund, and could book direct.
5. **After the reveal, cancelling costs at least the first night. (my call, subject to
   section 12)** Otherwise the address costs 10% of one night: book far ahead, read the
   address, cancel under the trip policy, book direct. Proposed stay policy: full refund
   any time before the owner confirms; after that the first night is kept, the rest is
   refunded up to 7 days before check-in, nothing inside 7 days.
6. **Travellers get no account. (my call)** A booking is opened with one private link
   sent by email and shown on the confirmation page.
7. **Public text is written by us, not by the owner. (my call)** The owner has a reason
   to slip the property name into a description. Owners propose rooms and rates and mark
   sold-out dates; the words and photos travellers see are entered by adi at the visit.
8. **Owners are paid within 2 working days after check-out. (my call)** The voucher says
   "Prepaid. Collect nothing at the property." Nothing is owed on a booking we refund.
   Both go into the partner terms the owner accepts at sign-up.
9. **Stays are priced per night only, one room type per booking. (my call)** A PG that
   rents only by the month is not covered. A group of five across a double and a triple
   makes two bookings.

---

## 3. How it works

**Traveller**
1. Opens `/stays/`. Sets the budget slider (per person, per night) and the number of
   people (starts at 2). Region, kind and dates are optional.
2. Sees cards: team photos, kind of stay, area (for example "Old Manali"), price for that
   many people, badge with the month of the visit. No property name. All cards load with
   the page and the slider filters them in the browser, so it responds at once. The
   server is asked again only when dates are picked.
3. Opens a stay: photos, rooms and beds with prices, amenities, house rules, meal plan,
   what is near in words, cancellation in plain %. A solo traveller in a double room pays
   for the room; the page says so.
4. **Until online payment is built (build step 3):** "Request this stay" opens the
   existing enquiry form with the stay code filled in. adi quotes and takes payment as today.
5. **With online payment (build step 4):** picks room and dates, adds each person (name,
   age band, adult or child, Indian or foreign national), gives WhatsApp number and
   email, ticks consent, and gets a private booking link. The pay screen shows the amount, a UPI QR code and a "Pay in UPI app" button for
   the business account. After paying, the traveller types the UPI reference number.
6. adi matches the payment against the bank statement. The owner then accepts. The
   booking link now shows the property name, address, map link, contact, directions and a
   printable voucher. If the owner declines or cannot be reached: full refund.
7. The confirmed page offers "Add a cab or plan the rest of the trip", which opens the
   existing enquiry form with the booking filled in.

**Owner (partner dashboard)**
1. Signs up at `/partners/`: owner name, property name, kind (hotel, homestay, hostel or
   dormitory, PG, camp), WhatsApp number, email, password, full address with PIN and
   state, number of rooms or beds, GST number if registered (optional, format- and
   checksum-checked), partner terms accepted. Confirms the email by a link.
2. Admin approves the account. Before that the owner can do nothing else.
3. Proposes rooms or dorm beds and the rate they want per night. A rate change is always
   a new proposal with a start date; it never alters a booking already made and is not
   used until adi has priced it.
4. Marks sold-out dates.
5. Is told of each booking by email, and adi phones or messages them by hand (the rule
   against automated WhatsApp stands). Accepts or declines in the dashboard. Sees the
   lead guest's name, the dates, the room and the number of people; not the phone number
   **(my call)**.
6. Sees past and coming bookings and what has been paid out.

**Admin (`/ops/`, adi)**
Approve or suspend owners (suspending pauses their stays). Enter the public text and
upload the visit photos. Record the visit (date, who, notes), which turns the badge on.
Price each proposed rate (the screen suggests the owner's rate ÷ 0.90, rounded to ₹50, and
the database blocks anything under the 8% floor). Match payments: adi types the amount
from the bank statement and it must equal the booking total. Accept or decline on an
owner's behalf after a phone call, recorded as such. A refund-due list with the age of
each. Record owner payouts.

**Booking states (build step 4)**

```
awaiting_payment ─traveller enters UPI ref─► payment_claimed ─adi matches─► paid
       │                                                                      │
       └─ lapses after 24 h unpaid                     owner accepts (or adi on their behalf)
                                                                              ▼
 refund_due ◄─ owner declines / cannot be reached ─────────────────────── confirmed ─► completed
      │                                                                       │
      └─► refunded ◄──────────── traveller cancels (policy in call 5) ────────┘
```

- There is no timed hold. A room counts as taken only once payment is claimed, paid or
  confirmed. Two people paying for the last room means one refund.
- `payment_claimed` never lapses by itself; adi resolves it. A late payment on a lapsed
  booking re-checks availability and is otherwise refunded.
- Every change of state is one database update that names the state it expects, so two
  clicks or two people cannot both win. Each change is written to an events table (from,
  to, who, when) for "I accepted in time" disputes.
- The owner's 2-hour clock runs only 08:00–21:00 India time. The scheduled job never
  moves money or declines a booking; it emails adi a list of what is overdue.
- The price is fixed when the booking is made: the booking stores both the traveller
  total and the owner total. This is the answer to the earlier question about owners
  asking for more in season.

---

## 4. Keeping the location hidden

Hidden until the booking is confirmed: property name, street address, PIN, map
coordinates, map link, owner's name and phone, directions, and our own visit notes.

How it is enforced:
- Those fields live in their own table (`stay_private`). The public stay is built by one
  function with a fixed list of columns; nothing else may read stays for a public page.
- Public listings use a code and a title written by us ("Riverside homestay, Old Manali ·
  UR-S-0142"). The property name never appears in a web address, file name or image text.
- Public text and photos are entered by adi only (calls 2 and 7). Photos are re-encoded
  on upload, which removes the camera's GPS data, and saved under random file names. No
  photo of the front, gate or signboard.
- Pages show "available" or "not available", never how many rooms exist. What is nearby
  is given in rough words ("about 10 minutes on foot to the market"), with no map pin.
- Stay pages carry no hotel markup for search engines. `/booking/`, `/partner/` and
  `/ops/` are marked no-index and no-store.
- The booking link is the only way into a booking. The reference number
  (URS-2702-0007) is for reading aloud and is never a way to look one up. The voucher
  shows the reference only: no link, no QR code, no amount.
- Sign-up and password reset give the same answer whether or not an email is already
  registered, so nobody can test which properties are partners.
- One automatic test: for every live stay, fetch its page and the card data and fail if
  the property name, phone, PIN, coordinates or owner's name appears.

Known limit: a determined traveller can sometimes still work out the property from the
photos and the area. The aim is to make booking direct more effort than booking with us.

---

## 5. Data

Added to the existing `new DOCS/schema.sql` (MySQL/MariaDB, InnoDB, money in paise). The
existing `vendors` table is extended, not replaced. Stay bookings get their own tables
because the existing `bookings` table is built for quoted trips (it needs a quote and a
30–50% advance).

| Table | What it holds | Key columns |
|---|---|---|
| `vendors` (extend) | The owner's business | add `legal_name`, `address_line`, `city`, `district`, `state`, `pincode`, `account_status` (pending, approved, suspended), `signup_source` (ops, self), `terms_version`, `terms_accepted_at`. The owner's pages never read `red_flags`, `notes` or `pipeline` |
| `vendor_users` | Dashboard logins | `vendor_id`, `email` (unique), `password_hash`, `email_verified_at`, `reset_token_hash`, `reset_expires_at`, `last_login_at` |
| `stays` | Public facts | `vendor_id`, `code` (unique), `kind`, `public_title`, `region`, `area_label`, `state`, `description`, `nearby`, `house_rules`, `amenities` (from a fixed list), `meal_plan`, `checkin_time`, `checkout_time`, `status` (draft, live, paused), `verified_on` |
| `stay_private` | Hidden facts | `stay_id`, `property_name`, `address`, `pincode`, `lat`, `lng`, `maps_url`, `contact_name`, `contact_phone`, `directions`, `verified_by`, `verify_note` |
| `stay_rooms` | Room types and dorms | `stay_id`, `name`, `unit` (room_night, bed_night), `max_guests`, `units_total`, `bathroom`, `women_only`, `status` (proposed, live) |
| `stay_rates` | Prices from a start date | `room_id`, `valid_from` (unique with `room_id`), `net_paise`, `weekend_net_paise`, `sell_paise`, `weekend_sell_paise`. Checks: `sell × 92 ≥ net × 100` for both pairs; both weekend columns set or both empty |
| `stay_blocks` | Sold-out dates | `room_id`, `date_from`, `date_to`, `units` |
| `stay_photos` | Team photos | `stay_id`, `room_id`, `file`, `sort`, `alt_text`, `taken_on` |
| `stay_bookings` | One booking | `ref`, `token_hash`, `stay_id`, `room_id`, `checkin`, `checkout`, `units`, `guests`, `lead_name`, `whatsapp`, `email`, `sell_total_paise`, `net_total_paise`, `status`, `owner_deadline_at`, `revealed_at`, `consent_at`. Checks: `checkin ≥ 2027-02-01`, at most 14 nights |
| `stay_booking_guests` | The people | `booking_id`, `name`, `age_band`, `gender` (asked only for shared dorms) |
| `stay_payments` | Money in and refunds | `booking_id`, `kind` (payment, refund), `amount_paise`, `claimed_ref` (what the traveller typed), `bank_ref` (unique, set by adi when matched), `receipt_no` (unique), `matched_at` |
| `vendor_payouts` | Money to owners | `booking_id`, `vendor_id`, `amount_paise`, `paid_at`, `bank_ref` |
| `stay_booking_events` | History of each booking | `booking_id`, `from_status`, `to_status`, `actor` (traveller, owner, admin, system), `at` |

How the numbers work:
- **Rate for a night** = the newest priced row for that room that starts on or before
  that night. Rows cannot overlap or leave gaps. An unpriced row is ignored. If any night
  has no priced rate, the booking is refused rather than under-charged.
- **Price** = each night's rate (weekend rate on Friday and Saturday nights if set) ×
  units. Units = people for dorm beds; people ÷ `max_guests`, rounded up, for rooms.
- **Slider** compares the budget with total ÷ (people × nights). With no dates, the card
  uses tonight's rate.
- **Available** = `units_total` − units in bookings that are claimed, paid or confirmed −
  units blocked, checked with the room row locked.
- Guest names are blanked 90 days after check-out **(my call)**; booking and payment rows stay.

---

## 6. Pages and endpoints

| Address | Who | What |
|---|---|---|
| `/stays/` | public | Slider, filters, all cards |
| `/stays/{code}/` | public | Stay detail, rooms, prices, "Request this stay" |
| `GET /api/stay-dates.php` | public | Which stays are free and at what price for chosen dates |
| `POST /api/stay-book.php` | public | Creates the booking, returns the private link (step 4) |
| `/booking/{token}/` | private link | Every stage: add people, pay, status, then address and voucher (step 4) |
| `/partners/` | public | What we offer owners, sign-up |
| `/partner/…` | owner login | Profile, rooms and rate proposals, sold-out dates, bookings, payouts |
| `/ops/…` | admin | Section 3 |
| `tools/cron/run.php` | scheduled job | One file for all scheduled jobs; for stays it only emails adi the overdue list |

Reused from the site already built: database connection and prepared statements
(`ur_db`), honeypot and rate limiter, validation helpers, same-origin check
(`ur_lead_same_origin`), mail sending, page layout, design tokens, the enquiry form.
Each new address has to be added to the allow-list in `.htaccess`.

---

## 7. Security rules

- Owner passwords hashed with PHP `password_hash`. Session cookie HttpOnly, Secure,
  SameSite=Lax, strict mode, saved in a private folder, renewed at login, 30-minute idle
  timeout.
- Wrong passwords are slowed down by the existing rate limiter. An account is never
  hard-locked, so nobody can lock an owner out during a booking.
- Password reset by an emailed link that works once, lasts 30 minutes and ends all
  sessions. Changing the email needs the new address confirmed.
- Every request that changes something in `/partner/` or `/ops/` must pass the
  same-origin check and carry a token tied to that login session. The public form token
  already in the code is not tied to a user and is not enough here.
- One helper checks that a room, rate or sold-out row belongs to the logged-in owner.
  Owners can write only a fixed list of fields, never a price to the traveller, a status
  or a visit date. One test logs in as owner A and tries to change owner B's rows.
- Owners upload no files in this version.
- Booking link token is 128 bits of randomness; only its hash is stored.
- No Aadhaar, passport or ID numbers anywhere. ID is shown to the property at check-in.
- Logs hold no names, phone numbers or IP addresses, as now.
- Every form: honeypot, rate limit, server-side validation, prepared statements, as now.

---

## 8. Payment and YouPI

- **First version: manual UPI to the business account**, as in section 3. No account,
  key or fee. It needs adi for every payment, so it suits the first bookings only.
  Not yet checked: whether the "Pay in UPI app" button works in every UPI app for a
  non-merchant account. Test with ₹1 before relying on it.
- No gateway code is written until one is chosen. Adding one later means one new
  endpoint that sets a payment to matched; the states above do not change.
- **YouPI (github.com/youpi-pg/YouPI-PG), from reading its README and file list:**
  - A Node.js 24 server with its own SQLite database, plus an Android phone that reads
    the bank's SMS and notification alerts. It cannot run on Hostinger shared hosting.
    It needs a separate always-on server and a phone that stays on with the bank SIM.
  - Its README calls it an experimental research project, "not for critical payments",
    and advises no more than 20 payment attempts a day per receiving account.
  - It treats a payment as final only when matched to the bank statement, not when the
    alert is seen. The states above already work that way.
  - It says not to use it to collect money on behalf of other businesses. That fits only
    if Unraveled Road is the seller (call 1).
  - Refunds are manual bank transfers.
- **Razorpay payment links** remain the documented plan and need a business current
  account and KYC.

All of these need the business current account to exist. The documents still list that
as unconfirmed.

---

## 9. Hosting

Everything above runs on the planned stack: PHP 8, MySQL or MariaDB, Hostinger shared
hosting, one scheduled job. Not checked: Hostinger's shortest job interval and its memory
limit for resizing large phone photos. YouPI is the only part that does not fit.

---

## 10. Not in this version

Live room inventory and channel-manager sync. Monthly PG rentals. More than one room
type in a booking. Date changes (cancel and rebook). Traveller accounts, wishlists,
reviews, coupons. Owner photo upload and owner-written public text. Stored bank details
for owners (adi takes them by phone and saves the payee in the bank app). Automatic
refunds and payouts. Maps. Owner mobile app. Automatic WhatsApp messages. Several staff
logins for one owner. Cabs and transport as bookable items.

---

## 11. Build order

Each step is usable on its own.

1. Database changes, owner sign-up, login, password reset, admin approval.
2. Owner room and rate proposals and sold-out dates; admin stay entry, photos, visit record, pricing.
3. Public `/stays/` slider and stay pages, booking by the enquiry form.
4. Online booking: people, manual UPI payment, matching, owner accept or decline, reveal, voucher, refunds, payouts.
5. A payment gateway.

**Stop at step 3 first. (my recommendation)** It gives the slider, real prices, real
photos and the badge, with adi taking payment the way he does today. It needs no new
payment handling, no refund rules and none of the cancellation questions in section 12.
Steps 4 and 5 are where the reviewer found most of the ways to lose money.

Size, ESTIMATE: steps 1–3 are about as much work as the site rebuild just finished;
step 4 about half of that again. The frontend design for the slider and dashboard is
done after this document is approved.

A slider over two or three stays looks empty. ESTIMATE: at least 8–10 visited stays in
one region before `/stays/` is linked from the home page.

---

## 12. Tax and law

This is research to brief adi, not legal advice. It was done on 24 Dec 2026 from official
texts where they could be opened and from law-firm and tax-site notes otherwise. Each
line says which. A chartered accountant and a lawyer must confirm it before step 4.

**The two models compared**

| | Unraveled Road is the seller (call 1) | Owner is the seller, we take a commission |
|---|---|---|
| GST registration | Not compulsory until yearly sales pass ₹20 lakh, counted on full room prices, not on margin (official text, section 22) | Compulsory from the first booking. For an unregistered owner the platform itself pays 5% on the full room price (official notification 17/2017, read directly) |
| Tax deducted from owners | None | 0.1% on each owner's sales, with a tax deduction number and quarterly filings; small individual owners under ₹5 lakh a year are exempt (secondary sources) |
| Reserve Bank rules | Low risk: own sales into own current account | High risk: holding owners' money in our account fits the definition of a payment aggregator, which needs authorisation and ₹15 crore net worth (official directions of Sept 2025, read directly; the conclusion is the researcher's reading) |
| Hiding the property before payment | No rule found that requires the property's name before payment | Not allowed: a marketplace must show each seller's name and address before purchase (rule 5(3)(a), read directly), and more from 1 Jan 2027 |
| Verdict for a non-registered sole founder | Workable, if it really is a resale | Not workable as asked |

So the commission model breaks three things at once: GST from day one, payment rules,
and the hidden location. **The request as adi described it only works with Unraveled
Road as the seller.** That conflicts with the older "travellers pay us ₹0, we earn a
commission from partners" idea, and it is the first thing adi has to decide.

**The risk that remains with call 1**
- If owners list and price rooms themselves on a dashboard, a tax officer could treat the
  site as a marketplace anyway. Call 7 (we write the listing, owners only propose a rate
  they receive, we set the price, we issue the receipt, we carry the refund) is what makes
  the resale real. Ask the accountant what contract and receipt wording is needed.
- ₹20 lakh of full room prices arrives fast. `/ops/` should show the running total for the year.
- Once registered, tax is charged on the full price on top of the hotel's own tax
  (secondary sources; rulings disagree on the exact category).

**What the site must show before payment (rules 4 and 7, read directly)**
- A plain statement that the name and exact address are given after the booking is confirmed.
- Area, kind of stay, amenities, and real current photos of that property.
- House rules that can spoil a trip: couples policy, local-ID policy, check-in times.
- One all-in price with nothing added at checkout, and the cancellation and refund terms.
- "Valid government photo ID for every adult at check-in; passport and visa for foreign nationals."
- The business's legal name, address, and a named grievance officer who replies within
  48 hours. The site has none of these yet; this was already an open item.
- Consent by an un-ticked box.

**Two points that touch the design**
- Rule 4(8) says no cancellation charge unless the business bears a similar charge when
  it cancels. Call 5 (keep the first night after the reveal) must be checked against this.
  The researcher suggested a short free-cancellation window after the reveal for safety;
  the reviewer showed that such a window gives the address away almost free. A lawyer
  has to settle which wins.
- The e-commerce rules were amended in 2026 with effect from 1 Jan 2027 (yearly
  dark-pattern self-check with a displayed certificate, labelled sponsored listings).
  Read from law-firm notes only; whether a sole proprietor is covered was not confirmed.

**The badge**
A factual claim must be provable on request, and a seller that vouches for something
carries the liability (rule 7(5), read directly). Lawful: someone from the team visited
that property, a dated record with photos exists, and the badge says what and when, for
example "Visited by our team, Nov 2026: rooms, photos and listed amenities checked".
Not lawful: a video call, owner documents, or a badge on every listing by default. The
badge should come off after 12 months without a new visit **(my call)**.

**Changes this makes to the booking and sign-up forms**
- Booking: number of adults and children, and an Indian or foreign-national flag (the
  property must report foreign guests within 24 hours). Bookings by adults only.
- Owner sign-up: optional tourism or homestay registration number, for example under
  Rajasthan's 2026 homestay scheme (news report only).
- Pay screen: the bank's merchant QR for the business current account, never a personal UPI ID.
- Keep, for each booking, the bank reference, receipt and check-in record together: a
  fraud complaint by any payer can freeze money in the account.

**Data protection**
The main duties of the data-protection rules start on 13 May 2027 (secondary sources).
Until then: a plain privacy notice listing each item and why, minimum data, no ID
numbers, deletion when no longer needed, a contact for data requests. The privacy page
needs a new section for stays and for owners.

**PGs**
Monthly PG stays of 90 days or more up to ₹20,000 a person a month are exempt from GST
(secondary sources), and hiding the identity fits a monthly rental badly. Leaving monthly
PGs out of this version (call 9) stands.

**Ask an accountant or lawyer, in this order**
1. Is the resale in call 1, with an owner dashboard, safe from being treated as a marketplace?
2. Does call 5 pass rule 4(8)?
3. Do the 2027 e-commerce amendments apply to a sole proprietor, read from the official text?
4. Tax category and place of supply for room-only resale once registered.

---

## 13. What changed from draft 1 after review

- Reveal can no longer be bought cheaply: stay-specific cancellation (call 5).
- One private link per booking; the reference number no longer opens anything.
- Public text and photos come only from us; visit notes moved to the hidden table.
- The 15-minute hold is gone; it let anyone block every room for free.
- Manual payment has its own "claimed" state and a separate bank reference, so a mistyped
  or reused number cannot block the real payer or expire a paid booking.
- Rates are "from a start date" rows, so overlaps and gaps cannot happen; weekend prices
  are checked too.
- The owner clock pauses overnight, and the scheduled job only reports.
- Login gained password reset, no hard lock-out and session-bound request tokens.
- Cut: stored bank details, owner uploads, the general audit log, the amenities tables,
  the card API, the payment-provider layer.

---

## 14. Decisions needed from adi

1. Who is the seller: Unraveled Road (call 1) or the owner with us taking a commission?
   Section 12 shows the commission model cannot hide the location and needs GST
   registration from the first booking.
2. Do prices now show on the site? This reverses the 18 Nov decision.
3. Stop at step 3 first, or build online payment now?
4. Is "only visited stays go public, with our photos and our words" acceptable, or must
   owners be able to publish by themselves?
5. Does the business current account exist?
