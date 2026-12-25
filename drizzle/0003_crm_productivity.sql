ALTER TABLE leads ADD COLUMN followup_at TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN next_action TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN contact_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN do_not_contact INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN deleted_at TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE jobs ADD COLUMN api_calls INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE jobs ADD COLUMN call_limit INTEGER NOT NULL DEFAULT 100;
--> statement-breakpoint
CREATE TABLE operation_locks (name TEXT PRIMARY KEY, token TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE api_usage (day TEXT NOT NULL, kind TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,kind));
--> statement-breakpoint
CREATE TABLE saved_searches (id TEXT PRIMARY KEY, name TEXT NOT NULL, config TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX leads_live_created ON leads(deleted_at,created,id);
--> statement-breakpoint
CREATE INDEX activities_lead_created ON activities(lead_id,created,id);
--> statement-breakpoint
CREATE INDEX leads_followup ON leads(deleted_at,followup_at);
