CREATE TABLE "managed_wallets" (
	"wallet_id" text PRIMARY KEY NOT NULL,
	"chain" text NOT NULL,
	"public_address" text NOT NULL,
	"label" text NOT NULL,
	"max_spend_per_trade" text NOT NULL,
	"secret_ref" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
