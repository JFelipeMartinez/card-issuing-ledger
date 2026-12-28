CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE accounts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holder_name   TEXT        NOT NULL,
  currency      CHAR(3)     NOT NULL,
  credit_limit  BIGINT      NOT NULL CHECK (credit_limit >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cards (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  UUID        NOT NULL REFERENCES accounts(id),
  token       TEXT        NOT NULL UNIQUE,   -- never store the real PAN
  last4       CHAR(4)     NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX cards_account_id_idx ON cards (account_id);
