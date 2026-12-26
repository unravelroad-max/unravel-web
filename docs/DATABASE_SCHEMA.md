# Unraveled Road: database schema (Supabase Postgres)

Date: 2026-12-19. Read `docs/design.md` first; this file does not repeat it.
Scope: every table the site needs through phase 3, the full SQL for phase 1, and the access rules.
The SQL in this file was run against Postgres 15 with stand-ins for Supabase's roles and `auth` schema (see "How this was checked"). It has not yet been run on a real Supabase project.
This file owns table, column and function names and their types. If another document differs, this one wins and the other is corrected.

## 1. Who decided what

| Item | Status |
|---|---|
| Traveller pays ₹0; company earns 5–10% from partners; "We earn ₹X" shown on every trip | Decided (founder) |
| Budget is door to door, per person | Decided (founder) |
| Verification by Aadhaar + phone before booking or joining a meet-up; none while browsing | Decided (founder) |
| No room sharing by default; sharing a stay is opt-in with agreed terms | Decided (founder) |
| Backend is Supabase with Postgres | Decided (founder) |
| Table names, Mumbai region, RLS on every table, service-role key only on the server, whole rupees as integers, never store an Aadhaar number | Shared architecture decision |
| Every column, type, constraint, index, view and policy below | Recommendation (assistant) |
| Indian mobile numbers only; one fare per trip per departure city; fares are round trip | Assumption, listed in section 12 |
| Cab company, KYC provider, CRM, payment gateway, real data | Open question: section 12 here, merged list in `MEMORY.md` |

## 2. Phases

| Phase | Tables added | What it enables |
|---|---|---|
| P0 | none | Front end on dummy data files |
| P1 | `cities`, `partners`, `trips`, `trip_cost_lines`, `trip_travel_fares`, `leads`, view `trip_prices`, function `create_lead()` | Trips come from the database. "Call me back" saves a lead. Team edits trips in the Supabase dashboard. |
| P2 | `travellers`, `traveller_verifications`, `meetup_routes`, `meetup_members`, function `open_meetups()` | Phone OTP login, ID verification, meet-ups between verified travellers. The columns for opt-in stay sharing are here too, but the feature stays switched off until the founder and a lawyer have agreed the terms. |
| P3 | `bookings` (outline only) | Bookings, AI-adjusted trips, WhatsApp hand-off |

## 3. Entity-relationship diagram

```mermaid
erDiagram
  trips ||--o{ trip_cost_lines : "costs at destination"
  trips ||--o{ trip_travel_fares : "travel from each city"
  cities ||--o{ trip_travel_fares : "departure city"
  partners |o--o{ trip_cost_lines : "provides"
  partners |o--o{ trip_travel_fares : "provides"
  trips |o--o{ leads : "asked about"
  cities |o--o{ leads : "travelling from"
  cities |o--o{ travellers : "home city"
  travellers ||--o{ traveller_verifications : "ID checks"
  trips |o--o{ meetup_routes : "based on"
  meetup_routes ||--o{ meetup_members : "has"
  travellers ||--o{ meetup_members : "joins"
  travellers ||--o{ bookings : "makes"
  trips ||--o{ bookings : "of"
  cities ||--o{ bookings : "departing from"

  cities {
    text id PK
    text name
  }
  partners {
    uuid id PK
    text name
    numeric commission_pct
  }
  trips {
    uuid id PK
    text slug UK
    traveller_type traveller_type
    text status
  }
  trip_cost_lines {
    uuid id PK
    uuid trip_id FK
    uuid partner_id FK
    cost_category category
    int amount
    int partner_earning
  }
  trip_travel_fares {
    uuid trip_id PK
    text city_id PK
    uuid partner_id FK
    travel_mode mode
    int amount
    int partner_earning
  }
  leads {
    uuid id PK
    text phone
    uuid trip_id FK
    text from_city_id FK
    timestamptz consent_at
  }
  travellers {
    uuid id PK
    text phone UK
    text home_city_id FK
  }
  traveller_verifications {
    uuid id PK
    uuid traveller_id FK
    text status
    text aadhaar_last4
  }
  meetup_routes {
    uuid id PK
    uuid trip_id FK
    date starts_on
    date ends_on
  }
  meetup_members {
    uuid route_id PK
    uuid traveller_id PK
    text display_name
  }
  bookings {
    uuid id PK
    uuid traveller_id FK
    uuid trip_id FK
    text from_city_id FK
  }
```

## 4. Conventions

- **Money**: whole rupees, `integer`. No decimals, no paise. Every amount is **per person**.
- **Ids**: `uuid` everywhere except `cities.id`, which is a short text slug (`delhi`) because it appears in the URL (`?from=delhi`).
- **Time**: `timestamptz`, stored in UTC. Every table has `created_at` and `updated_at`; a trigger keeps `updated_at` current.
- **Enums** for the three sets the front end already has as TypeScript unions (`traveller_type`, `cost_category`, `travel_mode`). **Text with a CHECK** for workflow statuses, because those lists will change and a CHECK is easy to edit.
- **Phone numbers**: `+91` followed by ten digits starting 6–9, for example `+919876543210`. The server normalises what the user types before saving.
- **Environments**: local, trial and production, as named in `docs/DEPLOYMENT.md`.
- **Nothing derived is stored**: totals and "we earn" come from the view `trip_prices`. The one exception is `bookings` (P3), which copies the price at booking time because a booking is a commitment that must not change when a trip is re-priced.

## 5. Tables

"Null" = may be empty. Indexes are listed in section 6.

### 5.1 `cities` (P1): departure cities

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | text, PK | no | | Slug used in URLs, e.g. `delhi`. Lower-case letters, digits, hyphens. |
| `name` | text, unique | no | | Display name, 1–60 characters |
| `sort_order` | integer | no | 0 | Order in the city picker |
| `is_active` | boolean | no | true | False hides the city from the site without deleting it |
| `created_at`, `updated_at` | timestamptz | no | now() | |

### 5.2 `partners` (P1): hotels, cab company, activity providers. Never visible to the browser.

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `name` | text | no | | Business name |
| `kind` | text | no | | `stay`, `food`, `activity`, `transport` or `other` |
| `is_group_company` | boolean | no | false | True for the group's own cab company |
| `commission_pct` | numeric(5,2) | yes | | Agreed referral rate in percent, 0–100. For the team's reference. The site never reads it. |
| `contact_name`, `contact_phone` | text | yes | | Partner's contact person |
| `notes` | text | yes | | Contract terms, anything internal |
| `is_active` | boolean | no | true | |
| `created_at`, `updated_at` | timestamptz | no | now() | |

### 5.3 `trips` (P1): team-built base trips

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `slug` | text, unique | no | | Stable public id, e.g. `solo-rishikesh`. This is `Trip.id` in the front end. |
| `traveller_type` | enum `traveller_type` | no | | `solo`, `couple` or `corporate` |
| `title` | text | no | | 1–120 characters |
| `blurb` | text | no | '' | One line under the title |
| `days` | smallint | no | | 1–60 |
| `status` | text | no | `draft` | `draft`, `published` or `archived`. Only `published` is visible on the site. |
| `sort_order` | integer | no | 0 | Order on the page |
| `created_at`, `updated_at` | timestamptz | no | now() | |

### 5.4 `trip_cost_lines` (P1): costs at the destination, per person

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `trip_id` | uuid, FK → `trips` | no | | Deleting a trip deletes its lines |
| `category` | enum `cost_category` | no | | `stay`, `food` or `activities` |
| `partner_id` | uuid, FK → `partners` | yes | | Who provides it. Hidden from the browser. A partner in use cannot be deleted. |
| `description` | text | yes | | Internal note, e.g. "Hostel, 3 nights". Hidden from the browser. |
| `amount` | integer | no | | What the traveller pays the partner: the partner's normal direct price. 0 to 10,00,000. |
| `partner_earning` | integer | no | 0 | What the partner pays Unraveled Road on this line. **Must be between 0 and `amount`.** |
| `sort_order` | integer | no | 0 | |
| `created_at`, `updated_at` | timestamptz | no | now() | |

A trip may have more than one line in a category (two hotels on one route). The site adds them up per category.

### 5.5 `trip_travel_fares` (P1): travel from one departure city, per person

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `trip_id` | uuid, FK → `trips`, PK part | no | | |
| `city_id` | text, FK → `cities`, PK part | no | | Departure city |
| `mode` | enum `travel_mode` | no | | `cab`, `train` or `flight` |
| `partner_id` | uuid, FK → `partners` | yes | | Usually the group's cab company. Hidden from the browser. |
| `amount` | integer | no | | Home to destination **and back**, per person. 0 to 10,00,000. |
| `partner_earning` | integer | no | 0 | Between 0 and `amount` |
| `created_at`, `updated_at` | timestamptz | no | now() | |

Primary key is (`trip_id`, `city_id`): exactly one fare per trip per city. A trip with no fare from a city is simply not offered from that city, which matches `filterTrips` in the front end.

### 5.6 `leads` (P1): call-back requests. Personal data.

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `name` | text | no | | 1–80 characters |
| `phone` | text | no | | `+91` and ten digits starting 6–9 |
| `preferred_time` | text | yes | | The form's choice: `morning`, `afternoon`, `evening` or `anytime` today (`site/src/app/api/callback/validate.ts`). Text up to 80 characters with no fixed list, so the choices can change without a migration. |
| `traveller_type` | enum `traveller_type` | yes | | What the pill switch showed when they asked |
| `from_city_id` | text, FK → `cities` | yes | | City they had selected |
| `budget` | integer | yes | | Budget slider value in rupees, if set |
| `trip_id` | uuid, FK → `trips` | yes | | Trip card they clicked from, if any |
| `consent_at` | timestamptz | no | | When they agreed to be contacted. Set by the server. |
| `consent_version` | text | no | | Which consent wording they saw, e.g. `v1` |
| `ip_hash` | text | yes | | Keyed hash (HMAC-SHA256, 64 hex characters) of the caller's IP address, used only for rate limiting. Never the address itself. Emptied after a day (section 10). |
| `status` | text | no | `new` | `new`, `contacted`, `converted`, `closed` or `spam` |
| `notes` | text | yes | | Team notes after the call |
| `created_at`, `updated_at` | timestamptz | no | now() | |

Deleting a trip or city keeps the lead and empties the link. Rows are written only by the function `create_lead()` (section 7), which also applies the rate limits.

### 5.7 `travellers` (P2): one row per logged-in person

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK, FK → `auth.users` | no | | Same id as the Supabase Auth user. Deleting the auth user deletes this row. |
| `phone` | text, unique | no | | Same format as leads. Copied from Auth by the server; the traveller cannot edit it. |
| `full_name` | text | yes | | Up to 80 characters |
| `traveller_type` | enum `traveller_type` | yes | | Their usual choice |
| `home_city_id` | text, FK → `cities` | yes | | |
| `created_at`, `updated_at` | timestamptz | no | now() | |

There is no "verified" column. Verified status is read from `traveller_verifications`, so it cannot drift.

### 5.8 `traveller_verifications` (P2): one row per ID check attempt

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `traveller_id` | uuid, FK → `travellers` | no | | |
| `provider` | text | no | | KYC provider's name (not chosen yet) |
| `provider_ref` | text | no | | The provider's reference for this check. Unique per provider. Hidden from the browser. |
| `status` | text | no | `pending` | `pending`, `verified`, `failed` or `revoked` |
| `aadhaar_last4` | text | yes | | Exactly four digits. Never the full number. |
| `verified_at` | timestamptz | yes | | Required when status is `verified` |
| `created_at`, `updated_at` | timestamptz | no | now() | |

A traveller can have at most one `verified` row (unique partial index).

### 5.9 `meetup_routes` (P2): a route and dates where solo travellers can meet

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid, PK | no | random | |
| `trip_id` | uuid, FK → `trips` | yes | | Trip the route is based on, if any |
| `route_label` | text | no | | e.g. "Delhi to Rishikesh" |
| `starts_on`, `ends_on` | date | no | | `ends_on` cannot be before `starts_on` |
| `status` | text | no | `draft` | `draft`, `open` or `closed` |
| `created_at`, `updated_at` | timestamptz | no | now() | |

### 5.10 `meetup_members` (P2): who joined which route

| Column | Type | Null | Default | Meaning |
|---|---|---|---|---|
| `route_id` | uuid, FK → `meetup_routes`, PK part | no | | |
| `traveller_id` | uuid, FK → `travellers`, PK part | no | | |
| `display_name` | text | no | | The name other members see, 1–40 characters. The traveller chooses it. |
| `open_to_share_stay` | boolean | no | false | Founder's rule: own room unless the traveller opts in |
| `share_terms_accepted_at` | timestamptz | yes | | Required when `open_to_share_stay` is true. Written by the server, not the browser. |
| `joined_at` | timestamptz | no | now() | |

Leaving a route deletes the row. Members never see each other's phone number or `travellers` row.

### 5.11 `bookings` (P3, outline only: do not build yet)

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid, PK | |
| `traveller_id` | uuid, FK → `travellers` | Must be verified at booking time |
| `trip_id` | uuid, FK → `trips` | |
| `from_city_id` | text, FK → `cities` | |
| `start_date` | date | |
| `party_size` | smallint | 1 or more |
| `total_per_person`, `company_earning` | integer | Copied by the server from `trip_prices` at booking time. Never typed. |
| `status` | text | e.g. `requested`, `confirmed`, `cancelled`, `completed` |
| payment columns | | Not designed. Depends on the payment gateway and on whether the traveller pays partners directly. |

Also expected in P3, not designed here: `leads.source` and a conversation reference for the WhatsApp hand-off, and a way to store an AI-adjusted copy of a base trip (likely `trips.base_trip_id` plus an owner). Both wait on open questions.

## 6. Indexes and the query each serves

At launch these tables hold tens of rows and Postgres will read them whole regardless. The indexes that matter from day one are on `leads` and on foreign keys.

| Index | Phase | Serves |
|---|---|---|
| `trips_published_idx (traveller_type, sort_order) where status = 'published'` | P1 | Homepage: published trips of one type, in order |
| `trips.slug` unique | P1 | Open one trip by its public id |
| `trip_cost_lines_trip_id_idx (trip_id)` | P1 | Load a trip's lines; the `trip_prices` view; cascade delete |
| `trip_cost_lines_partner_id_idx (partner_id)` | P1 | "Which trips use this partner?"; blocks deleting a partner in use |
| `trip_travel_fares` primary key `(trip_id, city_id)` | P1 | Fare for one trip from one city |
| `trip_travel_fares_city_id_idx (city_id)` | P1 | All trips offered from one city |
| `trip_travel_fares_partner_id_idx (partner_id)` | P1 | Same as for cost lines |
| `leads_status_created_idx (status, created_at desc)` | P1 | Team's list: new leads, newest first |
| `leads_phone_idx (phone, created_at desc)` | P1 | Rate limit per phone in `create_lead()`; find and delete a person's leads on request |
| `leads_ip_hash_idx (ip_hash, created_at desc) where ip_hash is not null` | P1 | Rate limit per caller address in `create_lead()` |
| `leads_trip_id_idx`, `leads_from_city_id_idx` | P1 | Leads per trip and per city; fast delete of a trip or city |
| `traveller_verifications_one_verified (traveller_id) where status = 'verified'` unique | P2 | "Is this traveller verified?" on every meet-up check |
| `traveller_verifications_traveller_id_idx (traveller_id)` | P2 | A traveller's verification history |
| `meetup_routes_open_idx (starts_on) where status = 'open'` | P2 | Open routes by date |
| `meetup_members` primary key `(route_id, traveller_id)` | P2 | Members of a route; "am I a member?" |
| `meetup_members_traveller_id_idx (traveller_id)` | P2 | A traveller's routes |
| `travellers_home_city_id_idx`, `meetup_routes_trip_id_idx` | P2 | Fast delete or rename of a city or trip that travellers or routes point to |

## 7. Phase 1 migration (full SQL)

Create the file with `supabase migration new p1_core` (the CLI adds the timestamp to the name) and paste this in.

```sql
-- P1: cities, partners, trips, trip_cost_lines, trip_travel_fares, leads, view trip_prices,
-- function create_lead().

-- ---------- Enums ----------
create type public.traveller_type as enum ('solo', 'couple', 'corporate');
create type public.cost_category  as enum ('stay', 'food', 'activities');
create type public.travel_mode    as enum ('cab', 'train', 'flight');

-- ---------- updated_at ----------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- Tables ----------
create table public.cities (
  id         text primary key,
  name       text not null unique,
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cities_id_is_slug check (id ~ '^[a-z][a-z0-9-]{1,39}$'),
  constraint cities_name_length check (char_length(btrim(name)) between 1 and 60)
);

create table public.partners (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  kind             text not null,
  is_group_company boolean not null default false,
  commission_pct   numeric(5,2),
  contact_name     text,
  contact_phone    text,
  notes            text,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint partners_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint partners_kind_known check (kind in ('stay', 'food', 'activity', 'transport', 'other')),
  constraint partners_commission_pct_range check (commission_pct between 0 and 100)
);

create table public.trips (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  traveller_type public.traveller_type not null,
  title          text not null,
  blurb          text not null default '',
  days           smallint not null,
  status         text not null default 'draft',
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint trips_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint trips_title_length check (char_length(btrim(title)) between 1 and 120),
  constraint trips_days_range check (days between 1 and 60),
  constraint trips_status_known check (status in ('draft', 'published', 'archived'))
);

create table public.trip_cost_lines (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips (id) on delete cascade,
  category        public.cost_category not null,
  partner_id      uuid references public.partners (id) on delete restrict,
  description     text,
  amount          integer not null,
  partner_earning integer not null default 0,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- The upper bound is a typo guard for hand entry in the dashboard, not a business rule.
  constraint trip_cost_lines_amount_range check (amount between 0 and 1000000),
  constraint trip_cost_lines_earning_within_amount check (partner_earning between 0 and amount)
);

create table public.trip_travel_fares (
  trip_id         uuid not null references public.trips (id) on delete cascade,
  city_id         text not null references public.cities (id) on update cascade on delete restrict,
  mode            public.travel_mode not null,
  partner_id      uuid references public.partners (id) on delete restrict,
  amount          integer not null,
  partner_earning integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (trip_id, city_id),
  constraint trip_travel_fares_amount_range check (amount between 0 and 1000000),
  constraint trip_travel_fares_earning_within_amount check (partner_earning between 0 and amount)
);

create table public.leads (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  phone           text not null,
  preferred_time  text,
  traveller_type  public.traveller_type,
  from_city_id    text references public.cities (id) on update cascade on delete set null,
  budget          integer,
  trip_id         uuid references public.trips (id) on delete set null,
  consent_at      timestamptz not null,
  consent_version text not null,
  status          text not null default 'new',
  notes           text,
  ip_hash         text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint leads_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint leads_phone_indian_mobile check (phone ~ '^\+91[6-9][0-9]{9}$'),
  constraint leads_preferred_time_length check (char_length(preferred_time) <= 80),
  constraint leads_budget_positive check (budget > 0),
  -- A keyed hash only: an IP address itself cannot be saved here by mistake.
  constraint leads_ip_hash_format check (ip_hash ~ '^[0-9a-f]{64}$'),
  constraint leads_status_known check (status in ('new', 'contacted', 'converted', 'closed', 'spam'))
);

-- Shown as column help in the Supabase dashboard, where the team types these.
comment on column public.trip_cost_lines.amount is 'Rupees per person the traveller pays the partner (the partner''s normal direct price).';
comment on column public.trip_cost_lines.partner_earning is 'Rupees per person the partner pays Unraveled Road. Between 0 and amount.';
comment on column public.trip_travel_fares.amount is 'Rupees per person, home to destination and back.';
comment on column public.trip_travel_fares.partner_earning is 'Rupees per person the travel partner pays Unraveled Road. Between 0 and amount.';
comment on column public.partners.commission_pct is 'Agreed referral rate in percent. Internal. Never exposed to the site.';
comment on table public.leads is 'Personal data. Service role only. See docs/DATABASE_SCHEMA.md section 10.';

-- ---------- Indexes ----------
create index trips_published_idx on public.trips (traveller_type, sort_order) where status = 'published';
create index trip_cost_lines_trip_id_idx on public.trip_cost_lines (trip_id);
create index trip_cost_lines_partner_id_idx on public.trip_cost_lines (partner_id);
create index trip_travel_fares_city_id_idx on public.trip_travel_fares (city_id);
create index trip_travel_fares_partner_id_idx on public.trip_travel_fares (partner_id);
create index leads_status_created_idx on public.leads (status, created_at desc);
create index leads_phone_idx on public.leads (phone, created_at desc);
create index leads_trip_id_idx on public.leads (trip_id);
create index leads_from_city_id_idx on public.leads (from_city_id);
create index leads_ip_hash_idx on public.leads (ip_hash, created_at desc) where ip_hash is not null;

-- ---------- updated_at triggers ----------
create trigger cities_set_updated_at before update on public.cities
  for each row execute function public.set_updated_at();
create trigger partners_set_updated_at before update on public.partners
  for each row execute function public.set_updated_at();
create trigger trips_set_updated_at before update on public.trips
  for each row execute function public.set_updated_at();
create trigger trip_cost_lines_set_updated_at before update on public.trip_cost_lines
  for each row execute function public.set_updated_at();
create trigger trip_travel_fares_set_updated_at before update on public.trip_travel_fares
  for each row execute function public.set_updated_at();
create trigger leads_set_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

-- ---------- Derived prices: one row per trip per departure city ----------
-- security_invoker: the view obeys the caller's RLS and column grants (needs Postgres 15+).
create view public.trip_prices
with (security_invoker = true) as
select
  f.trip_id,
  f.city_id,
  f.mode                                              as travel_mode,
  f.amount                                            as travel_amount,
  coalesce(l.stay_amount, 0)::integer                 as stay_amount,
  coalesce(l.food_amount, 0)::integer                 as food_amount,
  coalesce(l.activities_amount, 0)::integer           as activities_amount,
  (f.amount + coalesce(l.lines_amount, 0))::integer   as total_per_person,
  (f.partner_earning + coalesce(l.lines_earning, 0))::integer as we_earn
from public.trip_travel_fares f
left join (
  select
    trip_id,
    sum(amount) filter (where category = 'stay')       as stay_amount,
    sum(amount) filter (where category = 'food')       as food_amount,
    sum(amount) filter (where category = 'activities') as activities_amount,
    sum(amount)                                        as lines_amount,
    sum(partner_earning)                               as lines_earning
  from public.trip_cost_lines
  group by trip_id
) l on l.trip_id = f.trip_id;

-- ---------- Saving a lead: the only way a lead is written ----------
-- Called by POST /api/callback with the service-role key. One request, with the phone in
-- the request body and never in a URL. Checks the rate limits, then inserts.
-- The limits (3 per phone in 24 hours, 10 per address in 1 hour) are starting values: TRD 5.3.
create function public.create_lead(
  p_name            text,
  p_phone           text,
  p_preferred_time  text,
  p_consent_version text,
  p_ip_hash         text default null,
  p_traveller_type  public.traveller_type default null,
  p_from_city_id    text default null,
  p_budget          integer default null,
  p_trip_slug       text default null
)
returns table (outcome text, lead_id uuid)
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- One request per phone at a time, so two fast taps cannot both pass the count.
  perform pg_advisory_xact_lock(hashtextextended(p_phone, 0));

  if (select count(*) from public.leads l
      where l.phone = p_phone and l.created_at > now() - interval '24 hours') >= 3 then
    return query select 'rate_limited_phone'::text, null::uuid;
    return;
  end if;

  if p_ip_hash is not null and
     (select count(*) from public.leads l
      where l.ip_hash = p_ip_hash and l.created_at > now() - interval '1 hour') >= 10 then
    return query select 'rate_limited_ip'::text, null::uuid;
    return;
  end if;

  -- An unknown city, trip or budget is dropped, not refused: a stale page must not block a lead.
  insert into public.leads (name, phone, preferred_time, traveller_type, from_city_id, budget,
                            trip_id, consent_at, consent_version, ip_hash)
  values (
    btrim(p_name), p_phone, p_preferred_time, p_traveller_type,
    (select c.id from public.cities c where c.id = p_from_city_id),
    case when p_budget > 0 then p_budget end,
    (select t.id from public.trips t where t.slug = p_trip_slug),
    now(), p_consent_version, p_ip_hash
  )
  returning id into v_id;

  return query select 'saved'::text, v_id;
end;
$$;

-- Supabase grants execute on new public functions to anon and authenticated by default.
revoke all on function public.create_lead(text, text, text, text, text, public.traveller_type, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.create_lead(text, text, text, text, text, public.traveller_type, text, integer, text)
  to service_role;

-- ---------- Row Level Security ----------
alter table public.cities            enable row level security;
alter table public.partners          enable row level security;
alter table public.trips             enable row level security;
alter table public.trip_cost_lines   enable row level security;
alter table public.trip_travel_fares enable row level security;
alter table public.leads             enable row level security;

-- Grants are explicit so the result does not depend on Supabase's default grants.
revoke all on public.cities, public.partners, public.trips, public.trip_cost_lines,
              public.trip_travel_fares, public.leads, public.trip_prices
  from anon, authenticated;

grant select on public.cities, public.trips, public.trip_prices to anon, authenticated;
-- Column grants: partner_id and description stay hidden from the browser.
grant select (id, trip_id, category, amount, partner_earning, sort_order)
  on public.trip_cost_lines to anon, authenticated;
grant select (trip_id, city_id, mode, amount, partner_earning)
  on public.trip_travel_fares to anon, authenticated;

grant select, insert, update, delete
  on public.cities, public.partners, public.trips, public.trip_cost_lines,
     public.trip_travel_fares, public.leads
  to service_role;
grant select on public.trip_prices to service_role;

create policy "Anyone can read active cities"
  on public.cities for select to anon, authenticated
  using (is_active);

create policy "Anyone can read published trips"
  on public.trips for select to anon, authenticated
  using (status = 'published');

create policy "Anyone can read cost lines of published trips"
  on public.trip_cost_lines for select to anon, authenticated
  using (exists (
    select 1 from public.trips t
    where t.id = trip_cost_lines.trip_id and t.status = 'published'
  ));

create policy "Anyone can read travel fares of published trips"
  on public.trip_travel_fares for select to anon, authenticated
  using (exists (
    select 1 from public.trips t
    where t.id = trip_travel_fares.trip_id and t.status = 'published'
  ));

-- partners and leads: RLS is on and there is no policy, so anon and authenticated
-- can neither read nor write them. Only the service role (which bypasses RLS) can.
-- This is deliberate: "RLS on every table" means RLS enabled, not a policy on every table.
```

To undo it (local or trial only; on production this deletes the data):

```sql
drop function public.create_lead(text, text, text, text, text, public.traveller_type, text, integer, text);
drop view public.trip_prices;
drop table public.leads, public.trip_travel_fares, public.trip_cost_lines, public.trips,
           public.partners, public.cities;
drop function public.set_updated_at();
drop type public.travel_mode, public.cost_category, public.traveller_type;
```

## 8. Totals and "we earn": derived, never typed

`trip_prices` gives one row per trip per departure city:

| Column | Meaning |
|---|---|
| `trip_id`, `city_id` | Which trip, from which city |
| `travel_mode`, `travel_amount` | The fare for that city |
| `stay_amount`, `food_amount`, `activities_amount` | Cost lines added up per category |
| `total_per_person` | Door-to-door price: travel plus all cost lines. Same sum as `tripTotal()` in `site/src/lib/pricing.ts`. |
| `we_earn` | What partners pay Unraveled Road on this trip from this city. Same sum as `tripEarning()`. |

Rules that follow from it:

- Nobody types a total or a "we earn" figure anywhere. The team types `amount` and `partner_earning` per line; everything else is this view.
- A trip with no fare from a city has no row for that city, so it cannot show a price that leaves out travel.
- A trip with a fare but no cost lines gets a row with only the travel amount. Check 1 below catches that before publishing.
- The view obeys the caller's access: the browser sees published trips only; the team in the dashboard also sees drafts, which lets them check a price before publishing.

**What the browser can use.** The homepage has to re-filter instantly as the budget slider moves (founder's decision), so it loads all published trips once and filters in the browser with the existing, unit-tested `pricing.ts`. The server uses `trip_prices` wherever it needs a total itself: a lead notification ("saw Rishikesh from Delhi at ₹8,500"), page metadata, and bookings in P3. Required by TRD section 7: one test in P1 that compares `trip_prices` with `tripTotal()` and `tripEarning()` on the seed data, so the two can never disagree silently.

Run these two checks before publishing a trip (SQL editor in the dashboard). Both should return no rows:

```sql
-- 1. Published trips that cannot be priced: no travel fare, or no cost lines.
select t.slug
from public.trips t
where t.status = 'published'
  and (not exists (select 1 from public.trip_travel_fares f where f.trip_id = t.id)
    or not exists (select 1 from public.trip_cost_lines l where l.trip_id = t.id));

-- 2. Lines where our earning is outside the 5-10% the site states.
select t.slug, 'cost line: ' || l.category::text as line, l.amount, l.partner_earning
from public.trip_cost_lines l
join public.trips t on t.id = l.trip_id
where l.partner_earning * 100 not between l.amount * 5 and l.amount * 10
union all
select t.slug, 'travel from ' || f.city_id, f.amount, f.partner_earning
from public.trip_travel_fares f
join public.trips t on t.id = f.trip_id
where f.partner_earning * 100 not between f.amount * 5 and f.amount * 10;
```

The 5–10% band is not a database constraint, because a real partner may sit outside it (the group's own cab company may pay nothing). The hard rule in the database is only: earning is never negative and never more than the price. Whether 5–10% should become a hard rule is an open question for the founder.

Not in the schema yet: a "price checked on" date per line (TRD risk R6). It waits on the founder's answer about who re-checks partner prices and how often, and arrives as its own migration.

## 9. Row Level Security

RLS is enabled on every table. With RLS on and no policy, a table is closed to the browser. The service role bypasses RLS and is used only in server code (route handlers in P1, TRD decision 13). Public trip data is read with the anon key, on the server in P1 and also in the browser from P2. The Supabase dashboard also bypasses RLS: anyone with dashboard access can read leads, so keep that list of people short.

### 9.1 Access by role

| Table | `anon` (visitor) | `authenticated` (logged-in traveller, P2) | Service role (server) |
|---|---|---|---|
| `cities` | Read active rows | Same | All |
| `trips` | Read published rows | Same | All |
| `trip_cost_lines` | Read lines of published trips; columns `id, trip_id, category, amount, partner_earning, sort_order` only | Same | All |
| `trip_travel_fares` | Read fares of published trips; columns `trip_id, city_id, mode, amount, partner_earning` only | Same | All |
| `trip_prices` (view) | Read; shows published trips only | Same | Read, all trips |
| `partners` | Nothing | Nothing | All |
| `leads` | Nothing, not even insert | Nothing | All. New rows only through `create_lead()`. |
| `create_lead()` | Cannot call it | Cannot call it | Call it |
| `travellers` | Nothing | Read own row. Edit own `full_name`, `traveller_type`, `home_city_id`. | All; creates the row at first login |
| `traveller_verifications` | Nothing | Read own rows, without `provider` and `provider_ref` | All; only the server writes |
| `meetup_routes` | Read open routes | Same | All |
| `meetup_members` | Nothing | Read own membership, and members of routes they have joined if they are verified. Join an open route if verified. Edit own `display_name`. Leave. | All; writes the stay-sharing opt-in |
| `open_meetups()` | Call it: open routes with a member count, no names | Same | Same |

**Because of the column grants, the browser must name the columns it wants.** `select *` on `trip_cost_lines` or `trip_travel_fares` is refused for `anon`. This is intended: a column added later stays hidden until someone grants it.

### 9.2 Partner terms and "We earn ₹X"

- **Founder's decision**: the rupee amount the company earns on a trip is shown openly. Showing it is the product's intent, not a leak.
- **Hidden from the browser**: which partner is behind a line (`partner_id`), the agreed rate (`partners.commission_pct`), contacts, contract notes, and the whole `partners` table.
- **What a visitor can still work out**: each line's price and earning in rupees are readable, so the effective percentage per category of a trip can be calculated (earning ÷ price). It cannot be tied to a named partner from the database. The site already says "5–10%" publicly.
- **If that is too much (open question 6 in section 12)**: remove the `partner_earning` column from the browser's grants, turn `trip_prices` into a view that runs with the owner's rights and is limited to published trips, and have the front end read `we_earn` from the view. The visitor then sees one total per trip per city and no per-line earning. This changes the front end's `CostLine` type, so decide before P1 is built.

### 9.3 Phase 2 migration (draft SQL, tested, apply when P2 starts)

```sql
-- P2 draft: travellers, traveller_verifications, meetup_routes, meetup_members.
-- Helper functions live in a schema the API does not expose.
create schema if not exists private;

create table public.travellers (
  id             uuid primary key references auth.users (id) on delete cascade,
  phone          text not null unique,
  full_name      text,
  traveller_type public.traveller_type,
  home_city_id   text references public.cities (id) on update cascade on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint travellers_phone_indian_mobile check (phone ~ '^\+91[6-9][0-9]{9}$'),
  constraint travellers_full_name_length check (char_length(full_name) <= 80)
);

create table public.traveller_verifications (
  id            uuid primary key default gen_random_uuid(),
  traveller_id  uuid not null references public.travellers (id) on delete cascade,
  provider      text not null,
  provider_ref  text not null,
  status        text not null default 'pending',
  aadhaar_last4 text,
  verified_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (provider, provider_ref),
  constraint traveller_verifications_status_known check (status in ('pending', 'verified', 'failed', 'revoked')),
  -- Four digits at most: a full Aadhaar number cannot be saved here by mistake.
  constraint traveller_verifications_last4_format check (aadhaar_last4 ~ '^[0-9]{4}$'),
  constraint traveller_verifications_verified_has_time check (status <> 'verified' or verified_at is not null)
);

create table public.meetup_routes (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid references public.trips (id) on delete set null,
  route_label text not null,
  starts_on   date not null,
  ends_on     date not null,
  status      text not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint meetup_routes_label_length check (char_length(btrim(route_label)) between 1 and 120),
  constraint meetup_routes_dates_in_order check (ends_on >= starts_on),
  constraint meetup_routes_status_known check (status in ('draft', 'open', 'closed'))
);

create table public.meetup_members (
  route_id                uuid not null references public.meetup_routes (id) on delete cascade,
  traveller_id            uuid not null references public.travellers (id) on delete cascade,
  display_name            text not null,
  open_to_share_stay      boolean not null default false,
  share_terms_accepted_at timestamptz,
  joined_at               timestamptz not null default now(),
  primary key (route_id, traveller_id),
  constraint meetup_members_display_name_length check (char_length(btrim(display_name)) between 1 and 40),
  constraint meetup_members_sharing_needs_terms check (not open_to_share_stay or share_terms_accepted_at is not null)
);

create unique index traveller_verifications_one_verified
  on public.traveller_verifications (traveller_id) where status = 'verified';
create index traveller_verifications_traveller_id_idx on public.traveller_verifications (traveller_id);
create index travellers_home_city_id_idx on public.travellers (home_city_id);
create index meetup_routes_open_idx on public.meetup_routes (starts_on) where status = 'open';
create index meetup_routes_trip_id_idx on public.meetup_routes (trip_id);
create index meetup_members_traveller_id_idx on public.meetup_members (traveller_id);

create trigger travellers_set_updated_at before update on public.travellers
  for each row execute function public.set_updated_at();
create trigger traveller_verifications_set_updated_at before update on public.traveller_verifications
  for each row execute function public.set_updated_at();
create trigger meetup_routes_set_updated_at before update on public.meetup_routes
  for each row execute function public.set_updated_at();

-- ---------- Helpers used by the policies ----------
-- security definer: they must read rows the caller cannot see, and a policy on
-- meetup_members that queried meetup_members directly would recurse.
create function private.is_verified_traveller()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.traveller_verifications v
    where v.traveller_id = (select auth.uid()) and v.status = 'verified'
  );
$$;

create function private.is_route_member(p_route_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.meetup_members m
    where m.route_id = p_route_id and m.traveller_id = (select auth.uid())
  );
$$;

-- Public count of verified travellers per open route. Returns no names and no ids of people.
create function public.open_meetups()
returns table (id uuid, route text, starts_on date, ends_on date, travellers integer)
language sql stable security definer
set search_path = ''
as $$
  select r.id, r.route_label, r.starts_on, r.ends_on, count(m.traveller_id)::integer
  from public.meetup_routes r
  left join public.meetup_members m on m.route_id = r.id
    -- The site calls this number "verified travellers", so a revoked member is not counted.
    and exists (select 1 from public.traveller_verifications v
                where v.traveller_id = m.traveller_id and v.status = 'verified')
  where r.status = 'open' and r.ends_on >= current_date
  group by r.id
  order by r.starts_on;
$$;

revoke all on function private.is_verified_traveller(), private.is_route_member(uuid),
              public.open_meetups() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_verified_traveller(), private.is_route_member(uuid) to authenticated;
grant execute on function public.open_meetups() to anon, authenticated, service_role;

-- ---------- Row Level Security ----------
alter table public.travellers              enable row level security;
alter table public.traveller_verifications enable row level security;
alter table public.meetup_routes           enable row level security;
alter table public.meetup_members          enable row level security;

revoke all on public.travellers, public.traveller_verifications, public.meetup_routes,
              public.meetup_members from anon, authenticated;
grant select, insert, update, delete
  on public.travellers, public.traveller_verifications, public.meetup_routes, public.meetup_members
  to service_role;

-- travellers: own row only. phone and id are not editable (no column grant).
grant select on public.travellers to authenticated;
grant update (full_name, traveller_type, home_city_id) on public.travellers to authenticated;

create policy "Traveller reads own row"
  on public.travellers for select to authenticated
  using (id = (select auth.uid()));

create policy "Traveller edits own row"
  on public.travellers for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- traveller_verifications: read own status. Only the server writes.
grant select (id, traveller_id, status, aadhaar_last4, verified_at, created_at)
  on public.traveller_verifications to authenticated;

create policy "Traveller reads own verifications"
  on public.traveller_verifications for select to authenticated
  using (traveller_id = (select auth.uid()));

-- meetup_routes: open routes are public.
grant select on public.meetup_routes to anon, authenticated;

create policy "Anyone can read open meet-up routes"
  on public.meetup_routes for select to anon, authenticated
  using (status = 'open');

-- meetup_members: visible only to verified members of the same route.
grant select, delete on public.meetup_members to authenticated;
grant insert (route_id, traveller_id, display_name) on public.meetup_members to authenticated;
grant update (display_name) on public.meetup_members to authenticated;

create policy "Own membership, or members of a route I joined if I am verified"
  on public.meetup_members for select to authenticated
  using (
    traveller_id = (select auth.uid())
    or ((select private.is_verified_traveller()) and private.is_route_member(route_id))
  );

create policy "A verified traveller joins an open route as themself"
  on public.meetup_members for insert to authenticated
  with check (
    traveller_id = (select auth.uid())
    and (select private.is_verified_traveller())
    and exists (
      select 1 from public.meetup_routes r
      where r.id = meetup_members.route_id and r.status = 'open'
    )
  );

create policy "Member edits own membership"
  on public.meetup_members for update to authenticated
  using (traveller_id = (select auth.uid()))
  with check (traveller_id = (select auth.uid()));

create policy "Member leaves a route"
  on public.meetup_members for delete to authenticated
  using (traveller_id = (select auth.uid()));
```

Notes on P2:

- The `travellers` row is created by the server (service role) after the first successful OTP login. Supabase Auth stores the phone without the `+`; the server adds it.
- The stay-sharing opt-in is written by the server, which stamps `share_terms_accepted_at`. The browser has no grant on those two columns, so it cannot switch sharing on without the terms step.
- If a verification is later set to `revoked`, the traveller loses sight of other members at once, is no longer counted by `open_meetups()`, cannot join another route, and can still see and delete their own membership. This is how the team blocks a traveller (PRD 6.8); removing them from a route is deleting the `meetup_members` row.
- The site joins and leaves through `POST` and `DELETE /api/meetups/{routeId}/join` (TRD 8.2), run with the traveller's own session, so the policies above are what allow or refuse the write. The request carries the display name.
- Not designed yet, no table: a member reporting another member (PRD 6.8), and how members contact each other. Both wait on the founder.

## 10. Personal data: what is kept, and how little

Legal points here are flags, not conclusions. **Confirm with a lawyer** before P1 goes live with real leads (DPDP Act 2023) and before P2 (Aadhaar Act and the rules on who may use Aadhaar-based verification, and through which route).

| Data | Where | Rule |
|---|---|---|
| Aadhaar number | Nowhere | Never stored, never logged. No copy or photo of the card. The KYC provider's raw response is not stored either. |
| Aadhaar last 4 digits | `traveller_verifications.aadhaar_last4` | A CHECK allows exactly four digits, so a full number cannot be saved by mistake |
| Verification result | `traveller_verifications` | Status, provider, provider's reference, time. Nothing else from the ID: no name-as-on-card, date of birth, address or photo. |
| Phone number | `leads.phone`, `travellers.phone`, Supabase Auth | Leads: service role only. Travellers: own row only. Never shown to other travellers. |
| Lead details | `leads` | Only what the form asks: name, phone, preferred time, plus what they were looking at. No IP address and no device data. |
| Caller's IP address | `leads.ip_hash` | Only a keyed hash, for rate limiting (TRD 5.3). The key is `LEAD_HASH_SECRET`, held by the server and not by the database. Emptied after a day. |
| Consent | `leads.consent_at`, `leads.consent_version` | Both required. The server sets the time; the form cannot submit without the consent tick. |
| Stay-sharing consent | `meetup_members.share_terms_accepted_at` | Required by a CHECK whenever sharing is on |
| Partner contacts | `partners` | Business contacts; closed to the browser |

Retention (recommendation). The periods below are placeholders, not decisions: the founder sets them after a lawyer's advice.

- Delete spam leads after 30 days, and leads that did not convert after 12 months. Empty `ip_hash` after a day, because the longest rate-limit window is 24 hours. Run the statements below daily with Supabase's `pg_cron` extension.
- When a person asks to be removed, delete their leads by phone number (`leads_phone_idx` serves this) and, in P2, delete their Auth user, which removes `travellers`, verifications and memberships by cascade.
- Backups and exported dumps contain leads. Keep them access-controlled and for no longer than the live data.

```sql
delete from public.leads
where (status = 'spam' and created_at < now() - interval '30 days')
   or (status <> 'converted' and created_at < now() - interval '12 months');

update public.leads set ip_hash = null
where ip_hash is not null and created_at < now() - interval '1 day';
```

The Supabase project is in Mumbai (ap-south-1), so the database sits in India. Whether that is required, and what it means that Vercel's logs may be processed elsewhere, are questions for the lawyer.

## 11. Front-end types, seed data, migrations, backups

### 11.1 How the TypeScript types map to tables

| Front end (`site/src/lib/types.ts`) | Database |
|---|---|
| `TravellerType` | enum `traveller_type`, same three values |
| `City { id, name }` | `cities.id`, `cities.name` |
| `Trip.id` | `trips.slug` (the uuid stays internal) |
| `Trip.type` | `trips.traveller_type` |
| `Trip.title`, `days`, `blurb` | same column names |
| `Trip.lines[]` → `CostLine { label, amount, partnerEarning }` | `trip_cost_lines`: `category` (`stay` → `'Stay'`, capitalise), `amount`, `partner_earning`. Add up rows that share a category. |
| `Trip.travel[cityId]` → `TravelLeg { amount, partnerEarning, mode }` | `trip_travel_fares` row for that `city_id`: `amount`, `partner_earning`, `mode` (`cab` → `'Cab'`) |
| `MeetUp { id, route, from, to, travellers }` | P2: `open_meetups()` returns `id, route, starts_on, ends_on, travellers` |
| Call-back form `{ name, phone, time, tripId }` + current filter | `leads`: `name`, `phone` (normalised), `preferred_time`, `traveller_type`, `from_city_id`, `budget`, `trip_id` (looked up from the trip's slug) |

One request loads the whole homepage, with no query per trip. It runs on the server with the anon key when the page is built (TRD 4.1), so RLS returns published trips only:

```ts
const { data } = await supabase
  .from('trips')
  .select(`
    slug, traveller_type, title, days, blurb,
    trip_cost_lines ( category, amount, partner_earning ),
    trip_travel_fares ( city_id, mode, amount, partner_earning )
  `)
  .order('sort_order');
```

A small mapper turns each row into the existing `Trip` type, so `pricing.ts` and its tests stay unchanged. Generate database types with `supabase gen types typescript` rather than writing them by hand.

Saving a lead (route handler, service role): trim the name; strip spaces, dashes and a leading `0`, `91` or `+91` from the phone and prefix `+91`; reject if it does not match the format; then call `create_lead()` once:

```ts
const { data, error } = await admin.rpc('create_lead', {
  p_name: name, p_phone: phone, p_preferred_time: time, p_consent_version: CONSENT_VERSION,
  p_ip_hash: ipHash, p_traveller_type: travellerType, p_from_city_id: cityId,
  p_budget: budget, p_trip_slug: tripId,
});
// data[0].outcome is 'saved', 'rate_limited_phone' or 'rate_limited_ip'
```

The function drops a city, trip or budget the database does not accept rather than failing, and sets `consent_at` to the database's time. Answer with an error if the call fails. Never report success for a lead that was not saved.

### 11.2 Seed data

- `supabase/seed.sql` holds the placeholder cities, trips and fares, ported from `site/src/data/`. It runs automatically on `supabase db reset` (local) and is loaded once into the trial project.
- **It is never run on production.** Real cities, trips and partner rates are typed by the team in the dashboard, as `draft`, and published after the two checks in section 8 return no rows.
- No leads, travellers or other personal data in seed files, not even invented ones that look real.

Shape of one seeded trip (placeholder numbers from the current dummy data):

```sql
insert into public.cities (id, name, sort_order) values
  ('delhi', 'Delhi', 1), ('chandigarh', 'Chandigarh', 2), ('jaipur', 'Jaipur', 3);

with t as (
  insert into public.trips (slug, traveller_type, title, days, blurb, status)
  values ('solo-rishikesh', 'solo', 'Rishikesh backpacking', 4,
          'Riverside hostel, a rafting day and the evening aarti.', 'published')
  returning id
), lines as (
  insert into public.trip_cost_lines (trip_id, category, amount, partner_earning)
  select t.id, v.category, v.amount, v.partner_earning
  from t, (values
    ('stay'::public.cost_category, 2400, 192),
    ('food',                       1600,  80),
    ('activities',                 2700, 270)
  ) as v (category, amount, partner_earning)
)
insert into public.trip_travel_fares (trip_id, city_id, mode, amount, partner_earning)
select t.id, v.city_id, v.mode, v.amount, v.partner_earning
from t, (values
  ('delhi',      'cab'::public.travel_mode, 1800,  90),
  ('chandigarh', 'cab',                     2200, 110),
  ('jaipur',     'train',                   1400,  70)
) as v (city_id, mode, amount, partner_earning);
-- trip_prices now shows Delhi: total_per_person 8500, we_earn 632.
```

### 11.3 Migrations

| Rule | Why |
|---|---|
| Schema changes only as files in `supabase/migrations/`, named `<timestamp>_<what>.sql` (`supabase migration new <what>`) | One history for local, trial and production |
| The dashboard is for editing **data**, never tables, columns or policies | A change made by hand in the dashboard exists in one environment only. `supabase db diff` shows such drift. |
| Order: `supabase db reset` locally → `supabase db push` to trial → check the site → `supabase db push` to production (`docs/DEPLOYMENT.md` section 9 says who runs each) | Production never sees an untried migration |
| Never edit a migration that has been applied anywhere. Write a new one. | Applied files are skipped, so an edit silently does nothing there |
| Supabase has no automatic "down". Put the undo SQL in a comment at the top of each migration. | So a bad change can be reversed quickly |
| Every new table: enable RLS, revoke from `anon` and `authenticated`, then grant only what is needed, in the same migration | A table is never open by accident, even for a minute |
| Later changes to tables that hold data: `set lock_timeout = '2s'` before `alter table`, and `create index concurrently` in a migration file of its own | Keeps the site responsive while the change runs |
| Adding a value to an enum is easy; removing one is not | Be sure before adding a traveller type, category or mode |

### 11.4 Backups

- **Recommendation**: run production on a paid Supabase plan. As far as the assistant knows, the free plan has no backups and pauses idle projects, and the paid plan keeps daily backups. This was not checked: read Supabase's pricing page for current terms. Point-in-time recovery is a paid add-on; turn it on before P2, when identity records exist (`docs/DEPLOYMENT.md` section 10).
- Also take a scheduled logical dump (`supabase db dump`, schema and data) to storage the group controls, so recovery does not depend on one vendor. These dumps contain leads; see section 10.
- Before every production migration: confirm a backup from the last 24 hours exists.
- The trial project can stay on the free plan. It holds seed data and a copy of trip content, never real leads, and the schema is fully rebuilt from the migration files.
- Test a restore once before launch. An untested backup is a guess.

### 11.5 How this was checked

The P1 migration, the undo script, the seed example, both check queries, the retention statement and the P2 draft were run on Postgres 15 with stand-in `anon`, `authenticated` and `service_role` roles, Supabase-style default grants, and a stub `auth.uid()`. Assertions covered: totals and "we earn" from `trip_prices`; a visitor sees published trips only and cannot read `partner_id`, `partners` or `leads`, or insert a lead; the money, phone and Aadhaar-last-4 checks reject bad values; a traveller reads and edits only their own row and cannot change their phone; an unverified traveller cannot join a route; members of one route cannot see another route's members. After the documents were reconciled on 2026-12-19, everything was run again on a fresh Postgres 15 with the additions made then: `leads.ip_hash`, `create_lead()` and the verified-only count in `open_meetups()`. `create_lead()` saved a lead, dropped an unknown city, trip and budget, refused the fourth lead for one phone in 24 hours and the eleventh for one address in an hour, and could not be called by `anon` or `authenticated`; a raw IP address in `ip_hash` was refused; a revoked member dropped out of the public count; the undo script again left nothing behind.

Not checked: behaviour on a real Supabase project (PostgREST, Auth, `pg_cron`). Run `supabase db reset` and repeat the role checks there before the trial project.

## 12. Assumptions and open questions

Assumptions made here (say if any is wrong):

1. Indian mobile numbers only. A traveller with a foreign number cannot leave a lead or log in.
2. `trip_travel_fares.amount` is the round trip, per person, because the budget is "door to door".
3. One fare per trip per departure city, with one mode. No choice between cab and train for the same city.
4. Prices do not vary by date or season. One price per line.
5. Couple and corporate prices are per person too ("per head" is only wording).
6. In P1, WhatsApp clicks are not recorded; only the call-back form creates a lead.
7. Meet-up members see each other's chosen display name and nothing else.

Open questions for the founder that touch the schema. The single merged list for the whole project is in `MEMORY.md`.

1. **Cab company**: its name, and does it pay Unraveled Road a referral on travel, or is "we earn" on cab legs ₹0?
2. **Where leads are worked**: Supabase dashboard, a CRM, or the group's own OS? If elsewhere, `leads` needs a "sent on" time and that system's reference.
3. **KYC provider** and method (DigiLocker or Aadhaar offline e-KYC). It decides what goes in `provider` and whether the last 4 digits are available. Lawyer to confirm the route is permitted for this business.
4. **Real data**: departure cities, trips, partners and rates.
5. **Retention periods** for leads, the consent wording, and whether a keyed hash of the caller's IP address may be kept for a day. Lawyer to confirm.
6. **Per-line earnings**: is it acceptable that a visitor can work out the percentage earned on each category of a trip (section 9.2), or should only the trip total be visible?
7. **Stay-sharing terms**: what exactly a traveller agrees to. The table stores only when they agreed.
8. **How meet-up members contact each other**: in-site chat, a WhatsApp group run by the team, or revealing phone numbers by mutual consent. Not designed.
9. **Payment gateway**, and whether travellers pay partners directly or through the site. `bookings` waits on this.
10. **WhatsApp number and chatbot vendor**, for the P3 hand-off.
