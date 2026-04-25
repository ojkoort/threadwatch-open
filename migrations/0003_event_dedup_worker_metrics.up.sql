CREATE TABLE IF NOT EXISTS processed_slack_events (
  event_id TEXT PRIMARY KEY,
  team_id TEXT,
  event_type TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processed_slack_events_received_at
  ON processed_slack_events(received_at);

CREATE TABLE IF NOT EXISTS worker_metrics (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_started_at TIMESTAMPTZ,
  last_completed_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_error TEXT,
  cycles_total INTEGER NOT NULL DEFAULT 0,
  cycles_failed INTEGER NOT NULL DEFAULT 0,
  nudges_sent INTEGER NOT NULL DEFAULT 0,
  escalations_sent INTEGER NOT NULL DEFAULT 0,
  deliveries_sent INTEGER NOT NULL DEFAULT 0,
  deliveries_failed INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO worker_metrics (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;
