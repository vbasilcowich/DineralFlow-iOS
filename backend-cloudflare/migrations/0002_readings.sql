-- Archive of public observations and of the editions published from them.
--
-- This migration only adds tables. The account, entitlement, paywall, webhook,
-- snapshot and history tables created by 0001 are no longer read or written by
-- the Worker; they are left in place so that applying this file can never
-- delete data. See the README for the optional clean-up.

CREATE TABLE IF NOT EXISTS observations (
  series_key TEXT NOT NULL,
  obs_date TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (series_key, obs_date)
) WITHOUT ROWID;

-- One row per edition, never rewritten. `summary` is the small part the
-- history endpoint needs; `payload` is the full reading with its text.
CREATE TABLE IF NOT EXISTS readings (
  edition_date TEXT PRIMARY KEY,
  as_of TEXT NOT NULL,
  origin TEXT NOT NULL CHECK (origin IN ('published', 'reconstructed')),
  regime_key TEXT NOT NULL,
  input_signature TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
) WITHOUT ROWID;
