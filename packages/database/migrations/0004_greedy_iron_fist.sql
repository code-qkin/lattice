CREATE TABLE "trend_signal_snapshots" (
	"as_of" timestamp with time zone PRIMARY KEY NOT NULL,
	"schema_version" integer NOT NULL,
	"result" jsonb NOT NULL,
	"persisted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "trend_signal_snapshots_persisted_idx" ON "trend_signal_snapshots" USING btree ("persisted_at");