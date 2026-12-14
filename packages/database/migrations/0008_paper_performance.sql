CREATE TABLE "paper_performance_snapshots" (
	"as_of" timestamp with time zone PRIMARY KEY NOT NULL,
	"result" jsonb NOT NULL,
	"persisted_at" timestamp with time zone DEFAULT now() NOT NULL
);
