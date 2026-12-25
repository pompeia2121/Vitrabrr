ALTER TABLE leads ADD COLUMN provider TEXT NOT NULL DEFAULT 'google';
ALTER TABLE leads ADD COLUMN provider_data TEXT NOT NULL DEFAULT '{}';
ALTER TABLE jobs ADD COLUMN provider TEXT NOT NULL DEFAULT 'google';
CREATE TABLE geoapify_usage(id TEXT PRIMARY KEY,created INTEGER NOT NULL,credits INTEGER NOT NULL DEFAULT 1);
CREATE INDEX geoapify_usage_created ON geoapify_usage(created);
