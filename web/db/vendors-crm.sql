-- The vendor CRM: applying, checking, inviting, and prices that wait for our approval.
-- Run ONCE, after db/stays.sql (phpMyAdmin -> Import). MySQL 8 / MariaDB 10.4+.
-- A price an owner proposed that nobody had decided leaves the site when this and the new code are in: approve it in /ops/prices/.

ALTER TABLE vendors
  MODIFY account_status ENUM('none','pending','approved','suspended','declined') NOT NULL DEFAULT 'none', -- 'none': entered by us, no login
  ADD COLUMN checks            VARCHAR(100) NOT NULL DEFAULT '',  -- comma list of keys from UR_OPS_CHECKS: what we have verified
  ADD COLUMN follow_up_on      DATE         NULL,                 -- the day we get back to them
  ADD COLUMN invite_token_hash CHAR(64)     NULL,
  ADD COLUMN invite_sent_at    DATETIME     NULL,
  ADD COLUMN invite_expires_at DATETIME     NULL,
  ADD UNIQUE KEY uq_vendor_invite (invite_token_hash),
  ADD KEY ix_vendor_account (account_status, created_at),
  ADD KEY ix_vendor_follow (follow_up_on);

CREATE TABLE IF NOT EXISTS vendor_events (                        -- the history of one vendor; never edited
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id  INT UNSIGNED  NOT NULL,
  kind       ENUM('system','call','whatsapp','email','visit','note') NOT NULL DEFAULT 'system', -- 'system': written by the site
  note       VARCHAR(1000) NOT NULL,
  created_at DATETIME      NOT NULL,
  KEY ix_ve_vendor (vendor_id, id),
  CONSTRAINT fk_ve_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- An owner's price no longer goes live by itself (founder, 28 Dec 2026).
ALTER TABLE stay_rates
  DROP KEY ix_rate_pending,
  DROP COLUMN auto_live_at,
  ADD KEY ix_rate_pending (status, created_at);
