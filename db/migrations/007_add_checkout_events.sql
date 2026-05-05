CREATE TABLE IF NOT EXISTS checkout_events (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  session_id TEXT NOT NULL,
  idempotency_key TEXT,
  order_id TEXT,
  payload_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_checkout_events_event_name_created_at
  ON checkout_events(event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checkout_events_session_id
  ON checkout_events(session_id);
