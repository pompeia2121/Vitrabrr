ALTER TABLE jobs ADD COLUMN geo TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN country TEXT NOT NULL DEFAULT 'BR';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN state TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE leads ADD COLUMN region TEXT NOT NULL DEFAULT '';
