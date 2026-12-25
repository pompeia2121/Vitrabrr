CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE leads (id TEXT PRIMARY KEY, category TEXT NOT NULL, city TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'Novo', notes TEXT NOT NULL DEFAULT '', contacts TEXT NOT NULL DEFAULT '{}', created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE jobs (id TEXT PRIMARY KEY, query TEXT NOT NULL, city TEXT NOT NULL, neighborhood TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL, enrich INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL, cursor INTEGER NOT NULL DEFAULT 0, page INTEGER NOT NULL DEFAULT 0, token TEXT NOT NULL DEFAULT '', count INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '', created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE job_leads (job_id TEXT NOT NULL, lead_id TEXT NOT NULL, PRIMARY KEY(job_id,lead_id));
--> statement-breakpoint
CREATE TABLE templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, body TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE activities (id TEXT PRIMARY KEY, lead_id TEXT, action TEXT NOT NULL, created TEXT NOT NULL);
