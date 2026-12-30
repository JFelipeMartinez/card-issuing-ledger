CREATE TABLE authorizations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id          UUID        NOT NULL REFERENCES cards(id),
  account_id       UUID        NOT NULL REFERENCES accounts(id),
  merchant_name    TEXT        NOT NULL,
  amount           BIGINT      NOT NULL CHECK (amount > 0),
  captured_amount  BIGINT      NOT NULL DEFAULT 0 CHECK (captured_amount >= 0),
  refunded_amount  BIGINT      NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  status           TEXT        NOT NULL CHECK (status IN ('approved', 'declined', 'captured', 'voided')),
  decline_reason   TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (captured_amount <= amount),
  CHECK (refunded_amount <= captured_amount)
);

CREATE INDEX authorizations_open_holds_idx ON authorizations (account_id) WHERE status = 'approved';
