CREATE TABLE IF NOT EXISTS pl_deliveries (
 id TEXT PRIMARY KEY, customer TEXT NOT NULL, plate TEXT NOT NULL, tier TEXT NOT NULL,
 created INTEGER NOT NULL, due INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'novo',
 lease TEXT, until_ms INTEGER NOT NULL DEFAULT 0, search_id INTEGER, basic TEXT,
 basic_cost INTEGER, provider_cost INTEGER, report TEXT, notice INTEGER NOT NULL DEFAULT 0,
 emailed INTEGER NOT NULL DEFAULT 0, receipt TEXT, issue TEXT
);
CREATE INDEX IF NOT EXISTS pl_delivery_due ON pl_deliveries(due,until_ms);
CREATE INDEX IF NOT EXISTS pl_delivery_user ON pl_deliveries(customer,created);
CREATE UNIQUE INDEX IF NOT EXISTS pl_delivery_active ON pl_deliveries(customer,plate,tier) WHERE report IS NULL;
CREATE TABLE IF NOT EXISTS pl_tickets (
 id TEXT PRIMARY KEY, customer TEXT NOT NULL, tier TEXT NOT NULL, used TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS pl_ticket_owner ON pl_tickets(customer,tier,used);
CREATE TABLE IF NOT EXISTS pl_delivery_sales (
 id TEXT PRIMARY KEY, product TEXT NOT NULL, received INTEGER NOT NULL,
 fee INTEGER, commission INTEGER NOT NULL, created INTEGER NOT NULL
);
