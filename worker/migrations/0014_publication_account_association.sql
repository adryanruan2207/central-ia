-- Approved additive migration: link publication queue entries to registered commerce profiles.
ALTER TABLE publication_queue
ADD COLUMN commerce_account_id TEXT REFERENCES commerce_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_publication_queue_commerce_account
ON publication_queue(commerce_account_id);
