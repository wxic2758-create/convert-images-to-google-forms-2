CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  closed_at TEXT
);
CREATE INDEX contact_created ON shipsite_contact_messages(created_at);
CREATE INDEX contact_closed ON shipsite_contact_messages(closed_at);

CREATE TABLE contact_salts (day INTEGER PRIMARY KEY, salt TEXT NOT NULL);
CREATE TABLE contact_submissions (id TEXT PRIMARY KEY, bucket TEXT NOT NULL, submitted INTEGER NOT NULL);
CREATE INDEX submissions_bucket_time ON contact_submissions(bucket, submitted);
CREATE INDEX submissions_expiry ON contact_submissions(submitted);
