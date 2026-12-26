-- Isolated first-party measurement only. Never join this table on payer identity.
CREATE TABLE IF NOT EXISTS pricing_intents(
  token_hash TEXT PRIMARY KEY NOT NULL,
  plan TEXT NOT NULL,
  source TEXT, campaign TEXT, creative TEXT,
  issued INTEGER NOT NULL, expires INTEGER NOT NULL, arrived INTEGER
);
CREATE INDEX IF NOT EXISTS pricing_intents_expiry ON pricing_intents(expires);
