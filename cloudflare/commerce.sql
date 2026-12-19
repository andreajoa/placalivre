CREATE TABLE IF NOT EXISTS pl_grants (
 id TEXT PRIMARY KEY, customer TEXT NOT NULL, product TEXT NOT NULL, units INTEGER NOT NULL CHECK(units>0),
 amount INTEGER NOT NULL, expires INTEGER, subscription TEXT, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS pl_active ON pl_grants(customer,product,expires);
CREATE TABLE IF NOT EXISTS pl_usage (
 id TEXT PRIMARY KEY, grant_id TEXT NOT NULL REFERENCES pl_grants(id), created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS pl_consumed ON pl_usage(grant_id);
CREATE TABLE IF NOT EXISTS pl_tokens (customer TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS pl_sales (product TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0);
