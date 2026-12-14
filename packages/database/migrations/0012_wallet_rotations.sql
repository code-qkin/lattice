CREATE TABLE IF NOT EXISTS wallet_rotation_snapshots (
  as_of timestamptz PRIMARY KEY,
  result jsonb NOT NULL,
  persisted_at timestamptz NOT NULL DEFAULT now()
);
