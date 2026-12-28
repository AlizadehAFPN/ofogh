-- Everything one person keeps in step between their devices. Each account is one sync code;
-- only the code's SHA-256 is stored, never the code itself.

CREATE TABLE account (
  id         TEXT PRIMARY KEY NOT NULL,   -- hex SHA-256 of the sync code
  seq        INTEGER NOT NULL DEFAULT 0,  -- the last number given to a change
  created_at INTEGER NOT NULL
);

-- One row for each field of each task, category and expense, holding its latest value.
-- The later edit (`at`) wins; equal stamps are settled by the value, as the app does too.
-- `seq` numbers every accepted change, one by one, so a device can ask for what came after N.
CREATE TABLE field (
  account_id TEXT NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  field      TEXT NOT NULL,
  kind       TEXT NOT NULL,
  value      TEXT NOT NULL,               -- JSON
  at         INTEGER NOT NULL,
  seq        INTEGER NOT NULL,
  PRIMARY KEY (account_id, id, field)
) WITHOUT ROWID;

CREATE INDEX field_seq ON field (account_id, seq);
