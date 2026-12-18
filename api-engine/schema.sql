-- PlacaLivre Own Cloud Vehicle & Open Data API Engine (Cloudflare D1 / SQLite)
-- Zero-cost permanent plate vault, real Brazilian auction index, cumulative KM timeline,
-- open gov/FIPE/CNPJ/CEP cache, and B2B API Gateway with prepaid wallet metering.

CREATE TABLE IF NOT EXISTS vehicles_cache (
  plate TEXT PRIMARY KEY,
  plate_mercosul TEXT NOT NULL,
  plate_legacy TEXT,
  brand TEXT,
  model TEXT,
  version TEXT,
  year_fab INTEGER,
  year_model INTEGER,
  color TEXT,
  fuel TEXT,
  uf TEXT,
  city TEXT,
  chassi TEXT,
  motor TEXT,
  renavam TEXT,
  fipe_code TEXT,
  fipe_price_brl REAL,
  basic_json TEXT,
  medium_json TEXT,
  short_json TEXT,
  basic_provider TEXT,
  medium_provider TEXT,
  short_provider TEXT,
  auction_confirmed INTEGER NOT NULL DEFAULT 0,
  claim_confirmed INTEGER NOT NULL DEFAULT 0,
  last_basic_at TEXT,
  last_medium_at TEXT,
  last_short_at TEXT,
  hit_count INTEGER NOT NULL DEFAULT 1,
  saved_brl_total REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vehicles_mercosul ON vehicles_cache(plate_mercosul);
CREATE INDEX IF NOT EXISTS idx_vehicles_chassi ON vehicles_cache(chassi);
CREATE INDEX IF NOT EXISTS idx_vehicles_brand_model ON vehicles_cache(brand, model, year_model);

CREATE TABLE IF NOT EXISTS auction_lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  vehicle_category TEXT NOT NULL DEFAULT 'CARRO_MOTO',
  plate TEXT,
  plate_final TEXT,
  chassi TEXT,
  brand TEXT,
  model TEXT,
  short_desc TEXT NOT NULL,
  year_fab INTEGER,
  year_model INTEGER,
  uf TEXT,
  color TEXT,
  fipe_code TEXT,
  km INTEGER,
  price_brl REAL,
  seller TEXT,
  monta_type TEXT,
  sinistro_flag INTEGER NOT NULL DEFAULT 0,
  auction_date TEXT,
  lot_url TEXT,
  photo_url TEXT,
  photos_count INTEGER NOT NULL DEFAULT 0,
  raw_excerpt TEXT,
  indexed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_auction_plate ON auction_lots(plate);
CREATE INDEX IF NOT EXISTS idx_auction_chassi ON auction_lots(chassi);
CREATE INDEX IF NOT EXISTS idx_auction_match ON auction_lots(brand, year_model, plate_final, uf);
CREATE INDEX IF NOT EXISTS idx_auction_fipe ON auction_lots(fipe_code);
CREATE INDEX IF NOT EXISTS idx_auction_date ON auction_lots(auction_date DESC);

CREATE TABLE IF NOT EXISTS km_timeline (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plate TEXT NOT NULL,
  km INTEGER NOT NULL,
  price_brl REAL,
  source TEXT NOT NULL,
  note TEXT,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(plate, km, source)
);

CREATE INDEX IF NOT EXISTS idx_km_plate ON km_timeline(plate, recorded_at DESC);

CREATE TABLE IF NOT EXISTS open_data_cache (
  cache_key TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  source TEXT NOT NULL,
  expires_at TEXT,
  hit_count INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_open_data_cat ON open_data_cache(category);

CREATE TABLE IF NOT EXISTS sync_state (
  job_key TEXT PRIMARY KEY,
  last_page INTEGER NOT NULL DEFAULT 0,
  total_ingested INTEGER NOT NULL DEFAULT 0,
  last_status TEXT,
  last_message TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- B2B API Gateway (APIBrasil-style prepaid wallet + API keys)
CREATE TABLE IF NOT EXISTS api_clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  document TEXT,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'CLIENT', -- INTERNAL (cost 0) | CLIENT (prepaid B2B)
  balance_cents INTEGER NOT NULL DEFAULT 0,
  total_spent_cents INTEGER NOT NULL DEFAULT 0,
  total_requests INTEGER NOT NULL DEFAULT 0,
  rate_limit_rpm INTEGER NOT NULL DEFAULT 60,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS api_usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  query_key TEXT,
  status_code INTEGER NOT NULL,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  cache_hit INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_usage_client ON api_usage_logs(client_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  kind TEXT NOT NULL, -- CREDIT_PIX | DEBIT_CALL | BONUS
  amount_cents INTEGER NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
