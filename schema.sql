-- Rockets questionnaire submissions
-- Single table — one row per questionnaire fill-in
-- All form fields stored as a JSON blob in `data`,
-- with a couple of key fields extracted for list view

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT DEFAULT (datetime('now')),
  filled_by TEXT,
  email TEXT,
  phone TEXT,
  ip TEXT,
  user_agent TEXT,
  data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions(created_at DESC);
