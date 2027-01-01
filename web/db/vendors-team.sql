-- The team, notifications, and who did what.
-- Run ONCE, after db/vendors-crm.sql and BEFORE the new code is uploaded (phpMyAdmin -> Import). MySQL 8 / MariaDB 10.4+.
-- It only adds: nothing that is stored now is changed or removed, and the code before it keeps working on it.

CREATE TABLE IF NOT EXISTS team_users (                           -- logins to /ops/ besides the founder's own in config.php
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(60)  NOT NULL,
  email          VARCHAR(120) NOT NULL,                           -- the user name, in lower case
  role           ENUM('member','founder') NOT NULL DEFAULT 'member',
  active         TINYINT UNSIGNED NOT NULL DEFAULT 1,
  password_hash  VARCHAR(255) NULL,                               -- NULL: has not opened the emailed link yet
  session_epoch  INT UNSIGNED NOT NULL DEFAULT 0,                 -- raised to end every session of this login
  set_token_hash CHAR(64)     NULL,                               -- the one-time link that sets a password
  set_expires_at DATETIME     NULL,
  last_login_at  DATETIME     NULL,
  created_at     DATETIME     NOT NULL,
  UNIQUE KEY uq_team_email (email),
  UNIQUE KEY uq_team_token (set_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_events (                          -- what was done to the team; vendor_events holds the rest
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor      VARCHAR(80)  NOT NULL,
  note       VARCHAR(300) NOT NULL,
  created_at DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notices (                              -- one row per person told; written only by ur_notify()
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  recipient  VARCHAR(24)  NOT NULL,                               -- 'founder', 'team:5' or 'owner:7' (7 is the vendor)
  kind       VARCHAR(30)  NOT NULL,
  title      VARCHAR(200) NOT NULL,
  link       VARCHAR(160) NOT NULL,
  dedupe_key VARCHAR(120) NOT NULL,                               -- one event tells one person once
  read_at    DATETIME     NULL,
  created_at DATETIME     NOT NULL,
  UNIQUE KEY uq_notice (recipient, dedupe_key),
  KEY ix_notice_unread (recipient, read_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE vendor_events
  ADD COLUMN actor VARCHAR(80) NULL AFTER kind;                   -- who on our side; NULL: the owner, the site, or before this file
