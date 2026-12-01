CREATE TABLE IF NOT EXISTS instagram_oauth_states (
  state_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_instagram_oauth_states_expiry
  ON instagram_oauth_states(expires_at);

CREATE TABLE IF NOT EXISTS instagram_integrations (
  platform TEXT PRIMARY KEY CHECK (platform = 'instagram'),
  instagram_user_id TEXT NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  encrypted_access_token TEXT NOT NULL,
  scopes_json TEXT NOT NULL DEFAULT '[]',
  token_expires_at TEXT NOT NULL,
  connected_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
