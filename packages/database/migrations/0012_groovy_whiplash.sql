CREATE TABLE IF NOT EXISTS "wallet_rotation_snapshots" (
  "as_of" timestamptz PRIMARY KEY NOT NULL,
  "result" jsonb NOT NULL,
  "persisted_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "research_snapshots" (
  "as_of" timestamptz PRIMARY KEY NOT NULL,
  "result" jsonb NOT NULL,
  "persisted_at" timestamptz DEFAULT now() NOT NULL
);
