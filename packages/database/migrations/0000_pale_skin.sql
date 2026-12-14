CREATE TABLE "normalized_events" (
	"event_id" varchar(240) PRIMARY KEY NOT NULL,
	"chain_id" varchar(80) NOT NULL,
	"ecosystem" varchar(16) NOT NULL,
	"event_type" varchar(64) NOT NULL,
	"source" varchar(120) NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"chain_timestamp" timestamp with time zone,
	"block_number_or_slot" varchar(100),
	"tx_hash_or_signature" text,
	"event_index" integer,
	"provider_latency_ms" integer,
	"payload" jsonb NOT NULL,
	"version" integer NOT NULL,
	"persisted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "normalized_events_chain_received_idx" ON "normalized_events" USING btree ("chain_id","received_at");--> statement-breakpoint
CREATE INDEX "normalized_events_type_received_idx" ON "normalized_events" USING btree ("event_type","received_at");