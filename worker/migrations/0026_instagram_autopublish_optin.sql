-- Account-level opt-in and media/processing metadata for safe Instagram auto-publishing.
ALTER TABLE instagram_integrations
ADD COLUMN auto_publish_enabled INTEGER NOT NULL DEFAULT 0 CHECK (auto_publish_enabled IN (0, 1));

ALTER TABLE publication_queue ADD COLUMN video_url TEXT;
ALTER TABLE publication_queue ADD COLUMN instagram_container_id TEXT;
ALTER TABLE publication_queue ADD COLUMN publish_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE publication_queue ADD COLUMN next_attempt_at TEXT;
ALTER TABLE publication_queue ADD COLUMN processing_lock_until TEXT;

CREATE INDEX IF NOT EXISTS idx_publication_queue_due_instagram
ON publication_queue(channel, status, scheduled_at, next_attempt_at);
