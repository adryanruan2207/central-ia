CREATE TABLE IF NOT EXISTS market_regions (
  country_code TEXT NOT NULL,
  country_name TEXT NOT NULL,
  locale TEXT NOT NULL,
  language_code TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  timezone TEXT NOT NULL,
  research_enabled INTEGER NOT NULL DEFAULT 1 CHECK (research_enabled IN (0, 1)),
  publishing_enabled INTEGER NOT NULL DEFAULT 0 CHECK (publishing_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (country_code, locale)
);

CREATE INDEX IF NOT EXISTS idx_market_regions_enabled
  ON market_regions(research_enabled, publishing_enabled, country_code);

INSERT OR IGNORE INTO market_regions
  (country_code, country_name, locale, language_code, currency_code, timezone, research_enabled, publishing_enabled, created_at, updated_at)
VALUES
  ('BR', 'Brasil', 'pt_BR', 'pt', 'BRL', 'America/Sao_Paulo', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('US', 'Estados Unidos', 'en_US', 'en', 'USD', 'America/New_York', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('GB', 'Reino Unido', 'en_GB', 'en', 'GBP', 'Europe/London', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('CA', 'Canadá', 'en_CA', 'en', 'CAD', 'America/Toronto', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('AU', 'Austrália', 'en_AU', 'en', 'AUD', 'Australia/Sydney', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('MX', 'México', 'es_MX', 'es', 'MXN', 'America/Mexico_City', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ES', 'Espanha', 'es_ES', 'es', 'EUR', 'Europe/Madrid', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('DE', 'Alemanha', 'de_DE', 'de', 'EUR', 'Europe/Berlin', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('FR', 'França', 'fr_FR', 'fr', 'EUR', 'Europe/Paris', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('IT', 'Itália', 'it_IT', 'it', 'EUR', 'Europe/Rome', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('NL', 'Países Baixos', 'nl_NL', 'nl', 'EUR', 'Europe/Amsterdam', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
