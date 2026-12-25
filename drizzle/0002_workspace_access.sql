CREATE TABLE workspace_access (id INTEGER PRIMARY KEY CHECK(id=1), owner_id TEXT NOT NULL UNIQUE, email TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE workspace_sessions (token_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX workspace_sessions_expiry ON workspace_sessions(expires);
--> statement-breakpoint
CREATE TABLE workspace_attempts (owner_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0);
