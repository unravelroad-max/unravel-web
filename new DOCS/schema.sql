-- Unraveled Road — database schema v1.0 (23 Dec 2026)
-- Target: MySQL 8.0.16+ or MariaDB 10.6+ (Hostinger). InnoDB, utf8mb4.
-- Money is stored in PAISE as BIGINT (₹1 = 100). Never store money as FLOAT.
-- Gate tags: [A] build now · [B] after 5 paid bookings · [C] after 30–50 bookings/month
-- Tested on MariaDB 10.11.

SET NAMES utf8mb4;

-- =====================================================================
-- [A] LEADS
-- =====================================================================
CREATE TABLE IF NOT EXISTS leads (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_ref          VARCHAR(16)  NOT NULL,                 -- UR-2701-0042, set by app
  type              ENUM('quote','custom','waitlist') NOT NULL,
  source            ENUM('web_form','waitlist','whatsapp_direct','instagram_dm','referral','csv_import','bunny') NOT NULL DEFAULT 'web_form',
  package_slug      VARCHAR(80)  NULL,                     -- matches packages.json / packages.slug
  name              VARCHAR(60)  NOT NULL,
  whatsapp          VARCHAR(16)  NULL,                     -- normalised +91XXXXXXXXXX; required by the API for quote/custom
  email             VARCHAR(120) NULL,
  travel_month      CHAR(7)      NULL,                     -- YYYY-MM
  date_from         DATE         NULL,
  date_to           DATE         NULL,
  pax               TINYINT UNSIGNED NULL,
  hub               ENUM('jaipur','delhi','self') NULL,
  budget_band       ENUM('lt15','15_25','25_40','40_60','60p') NULL,  -- per person, ₹ thousands
  stay_category     ENUM('homestay','3star','4star','boutique','unsure') NULL,
  traveller_type    ENUM('couple','friends','solo','women_group','family','unknown') NOT NULL DEFAULT 'unknown',
  destination_idea  VARCHAR(120) NULL,                     -- custom trips
  note              VARCHAR(500) NULL,
  status            ENUM('new','contacted','qualified','sourcing','quoted','won','lost','declined_by_us','spam') NOT NULL DEFAULT 'new',
  lost_reason       ENUM('price','dates','went_elsewhere','no_reply','not_serious','other') NULL,
  consent_at        DATETIME     NOT NULL,
  consent_version   VARCHAR(10)  NOT NULL DEFAULT 'v1',
  utm_source        VARCHAR(120) NULL,
  utm_medium        VARCHAR(120) NULL,
  utm_campaign      VARCHAR(120) NULL,
  referrer          VARCHAR(255) NULL,
  landing_path      VARCHAR(255) NULL,
  ip_hash           CHAR(64)     NULL,                     -- sha256(ip + secret salt); never raw IP
  first_contacted_at DATETIME    NULL,
  quoted_at         DATETIME     NULL,
  won_at            DATETIME     NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_leads_ref (lead_ref),
  KEY ix_leads_dedupe (whatsapp, package_slug, created_at),
  KEY ix_leads_status (status, created_at),
  KEY ix_leads_package (package_slug, created_at),
  CONSTRAINT chk_leads_contact CHECK (whatsapp IS NOT NULL OR email IS NOT NULL),
  CONSTRAINT chk_leads_pax CHECK (pax IS NULL OR pax BETWEEN 1 AND 20),
  CONSTRAINT chk_leads_lost CHECK (status <> 'lost' OR lost_reason IS NOT NULL),
  CONSTRAINT chk_leads_dates CHECK (date_to IS NULL OR date_from IS NULL OR date_to >= date_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_events (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id     BIGINT UNSIGNED NOT NULL,
  event       ENUM('created','updated','contacted','followup_d2','followup_d5','qualified','sourcing','quoted','won','lost','declined_by_us','spam','note') NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status   VARCHAR(20) NULL,
  note        VARCHAR(500) NULL,
  actor       VARCHAR(30) NOT NULL DEFAULT 'system',      -- 'system' | 'adi' | 'bunny'
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_le_lead (lead_id, created_at),
  CONSTRAINT fk_le_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limit_hits (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bucket     VARCHAR(30) NOT NULL,                         -- 'lead_form' | 'bunny' | 'ops_login'
  ip_hash    CHAR(64)    NOT NULL,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_rl (bucket, ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- [B] CATALOG  (Gate A reads private_data/packages.json instead)
-- =====================================================================
CREATE TABLE IF NOT EXISTS cancellation_policies (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  version      VARCHAR(10) NOT NULL,                       -- 'v1'
  tiers        JSON NOT NULL,                              -- [{"min_days":30,"refund_pct":90}, ...]
  notes        VARCHAR(500) NULL,
  published_at DATETIME NULL,
  UNIQUE KEY uq_cp_version (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS packages (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug               VARCHAR(80)  NOT NULL,
  title              VARCHAR(120) NOT NULL,
  nights             TINYINT UNSIGNED NOT NULL,
  days               TINYINT UNSIGNED NOT NULL,
  trip_type          ENUM('couple','group','weekend','family','custom') NOT NULL,
  region             VARCHAR(60)  NOT NULL,                -- 'Meghalaya', 'Rajasthan'
  status             ENUM('draft','enquiry_only','waitlist','bookable','archived') NOT NULL DEFAULT 'draft',
  departures_from    DATE NULL,                            -- nothing before 2027-02-01 unless approved
  hubs               SET('jaipur','delhi','self') NOT NULL DEFAULT 'jaipur,delhi,self',
  summary            VARCHAR(300) NOT NULL,
  content            JSON NOT NULL,                        -- highlights, itinerary[], included[], not_included[], likely_extras[], faq[], images[]
  stay_category      VARCHAR(40)  NULL,
  best_season        VARCHAR(80)  NULL,
  cancellation_policy_id INT UNSIGNED NULL,
  -- the 18 Nov listing rule, as data. 'bookable' requires all three (checked below)
  has_written_rate   TINYINT(1) NOT NULL DEFAULT 0,
  has_confirmed_cab  TINYINT(1) NOT NULL DEFAULT 0,
  stay_options_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_enquiry_at    DATETIME NULL,                        -- archive/rework if > 60 days
  seo_title          VARCHAR(60)  NULL,
  seo_description    VARCHAR(155) NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_packages_slug (slug),
  KEY ix_packages_status (status),
  CONSTRAINT fk_pk_cp FOREIGN KEY (cancellation_policy_id) REFERENCES cancellation_policies(id),
  CONSTRAINT chk_pk_nd CHECK (days = nights + 1),
  CONSTRAINT chk_pk_bookable CHECK (
    status <> 'bookable'
    OR (has_written_rate = 1 AND has_confirmed_cab = 1 AND stay_options_count >= 2)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- [B] SUPPLY: vendors, rate sheets, who serves which package
-- =====================================================================
CREATE TABLE IF NOT EXISTS vendors (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  kind           ENUM('homestay','hotel','camp','cab','tempo_traveller','dmc','guide','activity','bus','other') NOT NULL,
  region         VARCHAR(60)  NOT NULL,
  town           VARCHAR(60)  NULL,
  contact_name   VARCHAR(80)  NULL,
  whatsapp       VARCHAR(16)  NULL,
  email          VARCHAR(120) NULL,
  gstin          VARCHAR(15)  NULL,
  vehicle_state  CHAR(2)      NULL,                        -- cab registration state: ML, HP, RJ…
  rooms_count    TINYINT UNSIGNED NULL,
  google_rating  DECIMAL(2,1) NULL,
  pipeline       ENUM('found','called','rates_asked','negotiating','rate_received','contracted','dropped') NOT NULL DEFAULT 'found',
  red_flags      VARCHAR(300) NULL,
  audited_at     DATE NULL,                                -- personal / mystery visit
  notes          VARCHAR(1000) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_vendors_region (region, kind, pipeline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_sheets (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id      INT UNSIGNED NOT NULL,
  valid_from     DATE NOT NULL,
  valid_to       DATE NOT NULL,
  meal_plan      ENUM('EP','CP','MAP','AP','NA') NOT NULL DEFAULT 'NA',
  payment_terms  VARCHAR(200) NULL,
  cancellation_terms VARCHAR(300) NULL,                    -- ours must be stricter
  blackout_dates VARCHAR(300) NULL,
  leader_room_foc TINYINT(1) NOT NULL DEFAULT 0,
  document_path  VARCHAR(255) NULL,                        -- private storage path of the signed sheet
  status         ENUM('received','signed','expired','superseded') NOT NULL DEFAULT 'received',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_rs_vendor (vendor_id, valid_to),
  CONSTRAINT fk_rs_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT chk_rs_dates CHECK (valid_to >= valid_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_lines (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rate_sheet_id   INT UNSIGNED NOT NULL,
  item            VARCHAR(120) NOT NULL,                   -- 'Deluxe twin, MAP', '12-seater TT per day all-in'
  unit            ENUM('room_night','person_night','vehicle_day','vehicle_trip','person','group','km') NOT NULL,
  season          ENUM('peak','shoulder','off','all') NOT NULL DEFAULT 'all',
  weekend_surcharge_paise BIGINT NOT NULL DEFAULT 0,
  net_paise       BIGINT NOT NULL,
  min_units       SMALLINT UNSIGNED NULL,
  KEY ix_rl_sheet (rate_sheet_id),
  CONSTRAINT fk_rl_sheet FOREIGN KEY (rate_sheet_id) REFERENCES rate_sheets(id) ON DELETE CASCADE,
  CONSTRAINT chk_rl_net CHECK (net_paise > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS package_suppliers (
  package_id  INT UNSIGNED NOT NULL,
  stop        VARCHAR(60)  NOT NULL,                       -- 'Sohra', 'Shillong', 'transport'
  vendor_id   INT UNSIGNED NOT NULL,
  role        ENUM('primary','backup') NOT NULL,
  PRIMARY KEY (package_id, stop, vendor_id),
  CONSTRAINT fk_ps_pkg FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE,
  CONSTRAINT fk_ps_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- [B] DEPARTURES (fixed-date micro-groups)
-- =====================================================================
CREATE TABLE IF NOT EXISTS departures (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  package_id         INT UNSIGNED NOT NULL,
  start_date         DATE NOT NULL,
  end_date           DATE NOT NULL,
  hub                ENUM('jaipur','delhi','guwahati','self') NOT NULL,
  capacity           TINYINT UNSIGNED NOT NULL DEFAULT 10,
  min_to_run         TINYINT UNSIGNED NOT NULL DEFAULT 6,
  go_no_go_date      DATE NOT NULL,                        -- default start_date − 21 days
  captain_name       VARCHAR(80) NULL,
  captain_female     TINYINT(1) NOT NULL DEFAULT 0,
  price_per_pax_paise BIGINT NOT NULL,                     -- internal; not shown publicly at Gate A/B
  variable_cost_per_pax_paise BIGINT NOT NULL,
  fixed_cost_paise   BIGINT NOT NULL,                      -- vehicle, leader room, captain fee
  status             ENUM('draft','open','confirmed','full','cancelled','completed') NOT NULL DEFAULT 'draft',
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_dep_pkg (package_id, start_date),
  CONSTRAINT fk_dep_pkg FOREIGN KEY (package_id) REFERENCES packages(id),
  CONSTRAINT chk_dep_dates CHECK (end_date >= start_date AND go_no_go_date < start_date),
  CONSTRAINT chk_dep_cap CHECK (capacity BETWEEN 4 AND 12 AND min_to_run <= capacity),
  CONSTRAINT chk_dep_feb2027 CHECK (start_date >= '2027-02-01' OR status IN ('draft','cancelled')),
  CONSTRAINT chk_dep_unit CHECK (price_per_pax_paise > variable_cost_per_pax_paise)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- [B] CUSTOMERS, QUOTES, BOOKINGS, MONEY
-- =====================================================================
CREATE TABLE IF NOT EXISTS customers (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(80)  NOT NULL,
  whatsapp    VARCHAR(16)  NOT NULL,
  email       VARCHAR(120) NULL,
  city        VARCHAR(60)  NULL,
  referred_by_customer_id BIGINT UNSIGNED NULL,           -- track past traveller → next trip
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customers_wa (whatsapp),
  CONSTRAINT fk_cust_ref FOREIGN KEY (referred_by_customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quotes (
  id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id               BIGINT UNSIGNED NOT NULL,
  version               TINYINT UNSIGNED NOT NULL DEFAULT 1,
  option_label          ENUM('good','better','best','single') NOT NULL DEFAULT 'single',
  quote_kind            ENUM('couple_fit','group_seat','private_group','weekend','family','custom','hotel_only','cab_only') NOT NULL,
  package_id            INT UNSIGNED NULL,
  departure_id          INT UNSIGNED NULL,
  pax                   TINYINT UNSIGNED NOT NULL,
  travel_start          DATE NULL,
  travel_end            DATE NULL,
  total_net_cost_paise  BIGINT NOT NULL,                   -- sum of quote_items, kept in sync by app
  buffer_pct_bp         SMALLINT UNSIGNED NOT NULL DEFAULT 400,   -- 3–5% contingency inside cost
  margin_floor_bp       SMALLINT UNSIGNED NOT NULL DEFAULT 2000,  -- 20.00%
  total_sell_paise      BIGINT NOT NULL,
  gross_margin_paise    BIGINT AS (total_sell_paise - total_net_cost_paise) STORED,
  status                ENUM('draft','sent','accepted','expired','rejected','superseded','declined_by_us') NOT NULL DEFAULT 'draft',
  valid_until           DATETIME NULL,                     -- sent_at + 48 h
  sent_at               DATETIME NULL,
  pdf_path              VARCHAR(255) NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_q_lead (lead_id, version),
  CONSTRAINT fk_q_lead FOREIGN KEY (lead_id) REFERENCES leads(id),
  CONSTRAINT fk_q_pkg FOREIGN KEY (package_id) REFERENCES packages(id),
  CONSTRAINT fk_q_dep FOREIGN KEY (departure_id) REFERENCES departures(id),
  -- product floors (22 Dec decision: every trip ≥ 20%; hotel-only 8%; cab-only 10%)
  CONSTRAINT chk_q_floor_by_kind CHECK (
       (quote_kind IN ('couple_fit','group_seat','private_group','weekend','family','custom') AND margin_floor_bp >= 2000)
    OR (quote_kind = 'cab_only'   AND margin_floor_bp >= 1000)
    OR (quote_kind = 'hotel_only' AND margin_floor_bp >= 800)
  ),
  -- the hard block: anything leaving draft must clear the % floor AND ₹6,000 (600000 paise)
  CONSTRAINT chk_q_margin CHECK (
       status IN ('draft','declined_by_us')
    OR (
         total_sell_paise > 0
     AND (total_sell_paise - total_net_cost_paise) * 10000 >= total_sell_paise * margin_floor_bp
     AND (quote_kind IN ('hotel_only','cab_only') OR total_sell_paise - total_net_cost_paise >= 600000)
       )
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_items (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  quote_id         BIGINT UNSIGNED NOT NULL,
  rate_line_id     INT UNSIGNED NULL,                      -- traceability to a signed rate
  vendor_id        INT UNSIGNED NULL,
  description      VARCHAR(200) NOT NULL,
  qty              DECIMAL(8,2) NOT NULL,
  unit_net_paise   BIGINT NOT NULL,
  line_net_paise   BIGINT AS (ROUND(qty * unit_net_paise)) STORED,
  show_to_customer TINYINT(1) NOT NULL DEFAULT 0,          -- never itemise the cab; never show net
  KEY ix_qi_quote (quote_id),
  CONSTRAINT fk_qi_quote FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
  CONSTRAINT fk_qi_rl FOREIGN KEY (rate_line_id) REFERENCES rate_lines(id),
  CONSTRAINT fk_qi_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bookings (
  id                   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_ref          VARCHAR(16) NOT NULL,               -- URB-2702-0007
  quote_id             BIGINT UNSIGNED NOT NULL,
  customer_id          BIGINT UNSIGNED NOT NULL,
  departure_id         INT UNSIGNED NULL,
  pax                  TINYINT UNSIGNED NOT NULL,
  travel_start         DATE NOT NULL,
  travel_end           DATE NOT NULL,
  total_paise          BIGINT NOT NULL,
  advance_due_paise    BIGINT NOT NULL,
  balance_due_date     DATE NOT NULL,                      -- 10–15 days before travel_start
  cancellation_policy_id INT UNSIGNED NOT NULL,
  status               ENUM('pending_advance','advance_paid','supplier_confirmed','voucher_sent','balance_paid','travelling','completed','cancelled','refunded') NOT NULL DEFAULT 'pending_advance',
  voucher_sent_at      DATETIME NULL,
  founding_traveller   TINYINT(1) NOT NULL DEFAULT 0,      -- first 10 bookings: free add-on ≤ ₹2,000
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_booking_ref (booking_ref),
  KEY ix_b_dates (travel_start, status),
  CONSTRAINT fk_b_quote FOREIGN KEY (quote_id) REFERENCES quotes(id),
  CONSTRAINT fk_b_cust FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_b_dep FOREIGN KEY (departure_id) REFERENCES departures(id),
  CONSTRAINT fk_b_cp FOREIGN KEY (cancellation_policy_id) REFERENCES cancellation_policies(id),
  CONSTRAINT chk_b_adv CHECK (advance_due_paise * 100 BETWEEN total_paise * 30 AND total_paise * 50),
  CONSTRAINT chk_b_bal CHECK (balance_due_date <= travel_start - INTERVAL 10 DAY),
  CONSTRAINT chk_b_dates CHECK (travel_end >= travel_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_travellers (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id        BIGINT UNSIGNED NOT NULL,
  name              VARCHAR(80) NOT NULL,
  gender            ENUM('female','male','other','undisclosed') NOT NULL DEFAULT 'undisclosed', -- room-sharing policy only
  age_band          ENUM('u18','18_25','26_35','36_50','50p') NULL,
  whatsapp          VARCHAR(16) NULL,
  emergency_contact VARCHAR(80) NULL,
  id_verified       TINYINT(1) NOT NULL DEFAULT 0,         -- never store ID numbers
  KEY ix_bt_booking (booking_id),
  CONSTRAINT fk_bt_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (                       -- customer money in / refunds out
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id          BIGINT UNSIGNED NOT NULL,
  kind                ENUM('advance','balance','refund','adjustment') NOT NULL,
  amount_paise        BIGINT NOT NULL,                     -- positive in, negative for refund
  method              ENUM('razorpay_link','bank_transfer','upi_business') NOT NULL,  -- never personal UPI
  razorpay_payment_id VARCHAR(40) NULL,
  gateway_fee_paise   BIGINT NOT NULL DEFAULT 0,
  received_at         DATETIME NOT NULL,
  note                VARCHAR(200) NULL,
  UNIQUE KEY uq_rzp (razorpay_payment_id),
  KEY ix_pay_booking (booking_id),
  CONSTRAINT fk_pay_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT chk_pay_sign CHECK ((kind = 'refund' AND amount_paise < 0) OR (kind <> 'refund' AND kind <> 'adjustment' AND amount_paise > 0) OR kind = 'adjustment')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS supplier_payments (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id        BIGINT UNSIGNED NULL,
  departure_id      INT UNSIGNED NULL,
  vendor_id         INT UNSIGNED NOT NULL,
  amount_paise      BIGINT NOT NULL,
  paid_at           DATETIME NOT NULL,
  confirmation_ref  VARCHAR(120) NOT NULL,                 -- written confirmation must exist before paying
  KEY ix_sp_vendor (vendor_id),
  CONSTRAINT fk_sp_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_sp_dep FOREIGN KEY (departure_id) REFERENCES departures(id),
  CONSTRAINT fk_sp_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT chk_sp_target CHECK (booking_id IS NOT NULL OR departure_id IS NOT NULL),
  CONSTRAINT chk_sp_conf CHECK (CHAR_LENGTH(confirmation_ref) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (                        -- numbered invoice for every payment
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_no    VARCHAR(20) NOT NULL,                      -- UR/2026-27/0001 (financial year)
  payment_id    BIGINT UNSIGNED NOT NULL,
  gst_charged   TINYINT(1) NOT NULL DEFAULT 0,             -- must stay 0 until GST registration
  pdf_path      VARCHAR(255) NULL,
  issued_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_invoice_no (invoice_no),
  CONSTRAINT fk_inv_pay FOREIGN KEY (payment_id) REFERENCES payments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incidents (                       -- margin after emergencies
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id     BIGINT UNSIGNED NULL,
  departure_id   INT UNSIGNED NULL,
  vendor_id      INT UNSIGNED NULL,
  severity       ENUM('low','medium','high','critical') NOT NULL,
  category       ENUM('vendor_no_show','vehicle_breakdown','road_closure','weather','health','safety','complaint','other') NOT NULL,
  description    VARCHAR(1000) NOT NULL,
  cost_paise     BIGINT NOT NULL DEFAULT 0,                -- extra cost we absorbed
  resolution     VARCHAR(500) NULL,
  occurred_at    DATETIME NOT NULL,
  CONSTRAINT fk_inc_b FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_inc_d FOREIGN KEY (departure_id) REFERENCES departures(id),
  CONSTRAINT fk_inc_v FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id      BIGINT UNSIGNED NOT NULL,
  nps             TINYINT UNSIGNED NULL,
  review_text     VARCHAR(1000) NULL,
  publish_consent TINYINT(1) NOT NULL DEFAULT 0,
  photo_consent   TINYINT(1) NOT NULL DEFAULT 0,
  google_review_left TINYINT(1) NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fb_b FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT chk_fb_nps CHECK (nps IS NULL OR nps <= 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- [post-launch] BUNNY
-- =====================================================================
CREATE TABLE IF NOT EXISTS bunny_sessions (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_key      CHAR(32) NOT NULL,
  ip_hash          CHAR(64) NULL,
  messages         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  input_tokens     INT UNSIGNED NOT NULL DEFAULT 0,
  output_tokens    INT UNSIGNED NOT NULL DEFAULT 0,
  recommended_slugs VARCHAR(200) NULL,
  summary          VARCHAR(1000) NULL,                     -- no phone numbers
  handed_off       TINYINT(1) NOT NULL DEFAULT 0,          -- tapped "Get my exact quote"
  lead_id          BIGINT UNSIGNED NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bunny_key (session_key),
  CONSTRAINT fk_bunny_lead FOREIGN KEY (lead_id) REFERENCES leads(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- REPORTING VIEWS
-- =====================================================================

-- [A] Weekly funnel: leads → contacted → quoted → won
CREATE OR REPLACE VIEW v_funnel_weekly AS
SELECT
  YEARWEEK(l.created_at, 3)                                   AS iso_week,
  COUNT(*)                                                    AS leads,
  SUM(l.status NOT IN ('new','spam'))                         AS contacted,
  SUM(l.quoted_at IS NOT NULL)                                AS quoted,
  SUM(l.status = 'won')                                       AS won,
  ROUND(AVG(TIMESTAMPDIFF(MINUTE, l.created_at, l.first_contacted_at)))  AS avg_minutes_to_first_reply
FROM leads l
WHERE l.status <> 'spam'
GROUP BY YEARWEEK(l.created_at, 3);

-- [A] Which channels and packages produce leads that turn into money
CREATE OR REPLACE VIEW v_leads_by_source AS
SELECT
  COALESCE(l.utm_source, l.source) AS channel,
  l.package_slug,
  COUNT(*)                         AS leads,
  SUM(l.status = 'won')            AS won
FROM leads l
WHERE l.status <> 'spam'
GROUP BY COALESCE(l.utm_source, l.source), l.package_slug;

-- [B] Realised margin per booking: after gateway fees, refunds and incidents
CREATE OR REPLACE VIEW v_booking_margin AS
SELECT
  b.id AS booking_id,
  b.booking_ref,
  b.total_paise,
  q.total_net_cost_paise                                        AS planned_cost_paise,
  COALESCE(p.net_in_paise, 0)                                   AS cash_in_paise,
  COALESCE(p.fees_paise, 0)                                     AS gateway_fees_paise,
  COALESCE(sp.paid_paise, 0)                                    AS supplier_paid_paise,
  COALESCE(i.incident_paise, 0)                                 AS incident_cost_paise,
  COALESCE(p.net_in_paise, 0) - COALESCE(p.fees_paise, 0)
    - COALESCE(sp.paid_paise, 0) - COALESCE(i.incident_paise, 0) AS realised_margin_paise
FROM bookings b
JOIN quotes q ON q.id = b.quote_id
LEFT JOIN (SELECT booking_id, SUM(amount_paise) AS net_in_paise, SUM(gateway_fee_paise) AS fees_paise
           FROM payments GROUP BY booking_id) p ON p.booking_id = b.id
LEFT JOIN (SELECT booking_id, SUM(amount_paise) AS paid_paise
           FROM supplier_payments WHERE booking_id IS NOT NULL GROUP BY booking_id) sp ON sp.booking_id = b.id
LEFT JOIN (SELECT booking_id, SUM(cost_paise) AS incident_paise
           FROM incidents WHERE booking_id IS NOT NULL GROUP BY booking_id) i ON i.booking_id = b.id;

-- [B] Break-even occupancy per departure. If breakeven_pax > 8, the route is mispriced.
CREATE OR REPLACE VIEW v_departure_breakeven AS
SELECT
  d.id AS departure_id,
  d.start_date,
  d.capacity,
  d.min_to_run,
  CEIL(d.fixed_cost_paise / (d.price_per_pax_paise - d.variable_cost_per_pax_paise)) AS breakeven_pax,
  COALESCE(SUM(CASE WHEN b.status NOT IN ('cancelled','refunded','pending_advance') THEN b.pax END), 0) AS paid_pax
FROM departures d
LEFT JOIN bookings b ON b.departure_id = d.id
GROUP BY d.id, d.start_date, d.capacity, d.min_to_run, d.fixed_cost_paise, d.price_per_pax_paise, d.variable_cost_per_pax_paise;

-- [B] Rate sheets expiring in the next 30 days (re-negotiate before they lapse)
CREATE OR REPLACE VIEW v_rates_expiring AS
SELECT v.name, v.kind, v.region, rs.valid_to
FROM rate_sheets rs JOIN vendors v ON v.id = rs.vendor_id
WHERE rs.status = 'signed' AND rs.valid_to BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY;

-- =====================================================================
-- SEED
-- =====================================================================
INSERT INTO cancellation_policies (version, tiers, notes)
SELECT 'v1',
       '[{"min_days":30,"refund_pct":90},{"min_days":15,"refund_pct":50},{"min_days":7,"refund_pct":25},{"min_days":0,"refund_pct":0}]',
       'DRAFT — confirm against every supplier on the trip; ours must be stricter'
WHERE NOT EXISTS (SELECT 1 FROM cancellation_policies WHERE version = 'v1');
