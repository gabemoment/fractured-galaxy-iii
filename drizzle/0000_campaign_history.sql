CREATE TABLE campaign_events (campaign_id TEXT NOT NULL, seq INTEGER NOT NULL, round INTEGER NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL, snapshot TEXT NOT NULL, recorded_at TEXT NOT NULL, PRIMARY KEY (campaign_id, seq));
--> statement-breakpoint
CREATE TABLE campaigns (id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, round INTEGER NOT NULL, status TEXT NOT NULL, latest_seq INTEGER NOT NULL, state TEXT NOT NULL);
