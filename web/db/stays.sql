-- Stays and the partner dashboard: build steps 1 to 3 of design/STAYS-BACKEND-DESIGN.md.
-- Run ONCE, after "new DOCS/schema.sql" (phpMyAdmin -> Import). MySQL 8 / MariaDB 10.4+.
-- No booking, payment or payout tables here: those belong to step 4, which is not built.
-- Money is in paise. Times are written by PHP in Jaipur time.

ALTER TABLE vendors
  MODIFY kind ENUM('homestay','hotel','camp','cab','tempo_traveller','dmc','guide','activity','bus','other','hostel','pg') NOT NULL,
  ADD COLUMN address_line   VARCHAR(200) NULL,
  ADD COLUMN district       VARCHAR(60)  NULL,
  ADD COLUMN state          VARCHAR(40)  NULL,
  ADD COLUMN pincode        CHAR(6)      NULL,
  ADD COLUMN reg_number     VARCHAR(40)  NULL,               -- tourism or homestay registration, if the owner has one
  ADD COLUMN account_status ENUM('none','pending','approved','suspended') NOT NULL DEFAULT 'none', -- 'none': entered by us, no login
  ADD COLUMN terms_version  VARCHAR(8)   NULL,
  ADD COLUMN terms_accepted_at DATETIME  NULL;

CREATE TABLE IF NOT EXISTS vendor_users (                    -- one login per owner
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id         INT UNSIGNED NOT NULL,
  email             VARCHAR(120) NOT NULL,
  password_hash     VARCHAR(255) NOT NULL,
  email_verified_at DATETIME NULL,
  verify_token_hash CHAR(64) NULL,
  reset_token_hash  CHAR(64) NULL,
  reset_expires_at  DATETIME NULL,
  session_epoch     INT UNSIGNED NOT NULL DEFAULT 0,          -- raised by a password reset: older sessions stop working
  last_login_at     DATETIME NULL,
  created_at        DATETIME NOT NULL,
  UNIQUE KEY uq_vu_email (email),
  KEY ix_vu_vendor (vendor_id),
  CONSTRAINT fk_vu_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What the public may see. Every word here is written by us, never by the owner.
CREATE TABLE IF NOT EXISTS stays (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id     INT UNSIGNED NOT NULL,
  code          VARCHAR(12)  NOT NULL,                       -- UR-S-0142; lower-case in web addresses
  kind          ENUM('hotel','homestay','hostel','pg','camp') NOT NULL,
  public_title  VARCHAR(120) NOT NULL DEFAULT '',            -- "Riverside homestay, Old Manali": never the property's name
  region        VARCHAR(60)  NOT NULL DEFAULT '',
  area_label    VARCHAR(80)  NOT NULL DEFAULT '',
  state         VARCHAR(40)  NOT NULL DEFAULT '',
  description   TEXT NULL,
  nearby        VARCHAR(600) NULL,                           -- rough words, no exact distances
  house_rules   VARCHAR(1000) NULL,
  amenities     VARCHAR(400) NOT NULL DEFAULT '',            -- comma list of keys from UR_STAY_AMENITIES
  meal_plan     ENUM('EP','CP','MAP','AP') NOT NULL DEFAULT 'EP',
  checkin_time  TIME NULL,
  checkout_time TIME NULL,
  status        ENUM('draft','live','paused') NOT NULL DEFAULT 'draft',
  verified_on   DATE NULL,                                   -- the day someone from the team was there
  created_at    DATETIME NOT NULL,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_stay_code (code),
  KEY ix_stay_live (status, region),
  KEY ix_stay_vendor (vendor_id),
  CONSTRAINT fk_stay_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT chk_stay_visited CHECK (status <> 'live' OR verified_on IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What stays hidden until a booking is confirmed. No public page or API reads this table.
CREATE TABLE IF NOT EXISTS stay_private (
  stay_id       INT UNSIGNED PRIMARY KEY,
  property_name VARCHAR(120) NULL,
  address       VARCHAR(300) NULL,
  pincode       CHAR(6) NULL,
  lat           DECIMAL(9,6) NULL,
  lng           DECIMAL(9,6) NULL,
  maps_url      VARCHAR(300) NULL,
  contact_name  VARCHAR(80) NULL,
  contact_phone VARCHAR(16) NULL,
  directions    VARCHAR(1000) NULL,
  verified_by   VARCHAR(80) NULL,
  verify_note   VARCHAR(1000) NULL,
  CONSTRAINT fk_sp_stay FOREIGN KEY (stay_id) REFERENCES stays(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stay_rooms (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stay_id     INT UNSIGNED NOT NULL,
  name        VARCHAR(80) NOT NULL,                          -- the owner's own words: never shown to the public
  public_name VARCHAR(80) NULL,                              -- ours: "Double room", "Bed in a 6-bed dorm"
  unit        ENUM('room_night','bed_night') NOT NULL,
  max_guests  TINYINT UNSIGNED NOT NULL DEFAULT 2,           -- per room; always 1 for a dorm bed
  units_total SMALLINT UNSIGNED NOT NULL DEFAULT 1,          -- never shown to the public
  bathroom    ENUM('private','shared') NOT NULL DEFAULT 'private',
  women_only  TINYINT(1) NOT NULL DEFAULT 0,
  status      ENUM('proposed','live','off') NOT NULL DEFAULT 'proposed',
  created_at  DATETIME NOT NULL,
  KEY ix_room_stay (stay_id, status),
  CONSTRAINT fk_room_stay FOREIGN KEY (stay_id) REFERENCES stays(id) ON DELETE CASCADE,
  CONSTRAINT chk_room_guests CHECK (max_guests >= 1 AND units_total >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A price from a start date. A change is always a new row: old prices are never rewritten.
-- The price for a night is the newest LIVE row that starts on or before it. Live means: approved,
-- or still pending when auto_live_at has passed (the founder's rule: it goes live by itself in
-- 36 to 72 hours unless he approves or declines first).
CREATE TABLE IF NOT EXISTS stay_rates (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id               INT UNSIGNED NOT NULL,
  valid_from            DATE NOT NULL,
  regular_paise         BIGINT NOT NULL,                     -- the owner's normal price per night
  net_paise             BIGINT NOT NULL,                     -- what the owner receives from us
  sell_paise            BIGINT NOT NULL,                     -- what the traveller pays: worked out by ur_stay_sell()
  weekend_regular_paise BIGINT NULL,                         -- Friday and Saturday nights, if different
  weekend_net_paise     BIGINT NULL,
  weekend_sell_paise    BIGINT NULL,
  status                ENUM('pending','approved','declined') NOT NULL DEFAULT 'pending',
  auto_live_at          DATETIME NOT NULL,
  decided_at            DATETIME NULL,
  created_at            DATETIME NOT NULL,
  KEY ix_rate_room (room_id, valid_from),
  KEY ix_rate_pending (status, auto_live_at),
  CONSTRAINT fk_rate_room FOREIGN KEY (room_id) REFERENCES stay_rooms(id) ON DELETE CASCADE,
  CONSTRAINT chk_rate_net CHECK (net_paise > 0 AND net_paise < regular_paise),
  CONSTRAINT chk_rate_floor CHECK (sell_paise * 92 >= net_paise * 100),               -- 8% floor
  CONSTRAINT chk_rate_cap CHECK (sell_paise <= regular_paise),                         -- never dearer than booking direct
  CONSTRAINT chk_rate_weekend CHECK (
    (weekend_regular_paise IS NULL AND weekend_net_paise IS NULL AND weekend_sell_paise IS NULL)
    OR (weekend_regular_paise IS NOT NULL AND weekend_net_paise IS NOT NULL AND weekend_sell_paise IS NOT NULL  -- a NULL would pass a bare comparison
        AND weekend_net_paise > 0 AND weekend_net_paise < weekend_regular_paise
        AND weekend_sell_paise * 92 >= weekend_net_paise * 100
        AND weekend_sell_paise <= weekend_regular_paise))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stay_blocks (                     -- sold-out dates, set by the owner
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id    INT UNSIGNED NOT NULL,
  date_from  DATE NOT NULL,
  date_to    DATE NOT NULL,                                  -- the last sold-out night
  units      SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  KEY ix_block_room (room_id, date_to),
  CONSTRAINT fk_block_room FOREIGN KEY (room_id) REFERENCES stay_rooms(id) ON DELETE CASCADE,
  CONSTRAINT chk_block_dates CHECK (date_to >= date_from AND units >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stay_photos (                     -- taken by the team on the visit, uploaded in /ops/
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stay_id    INT UNSIGNED NOT NULL,
  room_id    INT UNSIGNED NULL,
  file       VARCHAR(64) NOT NULL,                           -- random name in public_html/assets/stays/
  width      SMALLINT UNSIGNED NOT NULL,
  height     SMALLINT UNSIGNED NOT NULL,
  alt_text   VARCHAR(160) NOT NULL DEFAULT '',
  sort       SMALLINT NOT NULL DEFAULT 0,
  taken_on   DATE NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_photo_file (file),
  KEY ix_photo_stay (stay_id, sort),
  CONSTRAINT fk_photo_stay FOREIGN KEY (stay_id) REFERENCES stays(id) ON DELETE CASCADE,
  CONSTRAINT fk_photo_room FOREIGN KEY (room_id) REFERENCES stay_rooms(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
