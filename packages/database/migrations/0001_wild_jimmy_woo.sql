CREATE TABLE "evm_pools" (
	"chain_id" varchar(80) NOT NULL,
	"pool_address" varchar(42) NOT NULL,
	"schema_version" integer NOT NULL,
	"protocol_family" varchar(40) NOT NULL,
	"factory_address" varchar(42) NOT NULL,
	"token0" varchar(42) NOT NULL,
	"token1" varchar(42) NOT NULL,
	"fee_tier" integer NOT NULL,
	"tick_spacing" integer NOT NULL,
	"created_event_id" varchar(240) NOT NULL,
	"created_block_number" varchar(100) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evm_pools_chain_id_pool_address_pk" PRIMARY KEY("chain_id","pool_address"),
	CONSTRAINT "evm_pools_created_event_id_unique" UNIQUE("created_event_id")
);
--> statement-breakpoint
CREATE INDEX "evm_pools_tokens_idx" ON "evm_pools" USING btree ("chain_id","token0","token1");