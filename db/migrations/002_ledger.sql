CREATE TABLE ledger_accounts (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code      TEXT    NOT NULL UNIQUE,  -- e.g. 'receivable:<account_id>', 'merchant_payable:BRL'
  type      TEXT    NOT NULL CHECK (type IN ('asset', 'liability', 'revenue', 'expense')),
  currency  CHAR(3) NOT NULL
);

CREATE TABLE journal_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  description     TEXT        NOT NULL,
  reference_type  TEXT,
  reference_id    UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE postings (
  id                 BIGSERIAL PRIMARY KEY,
  journal_entry_id   UUID        NOT NULL REFERENCES journal_entries(id),
  ledger_account_id  UUID        NOT NULL REFERENCES ledger_accounts(id),
  amount             BIGINT      NOT NULL CHECK (amount <> 0),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX postings_ledger_account_idx ON postings (ledger_account_id);
CREATE INDEX postings_journal_entry_idx ON postings (journal_entry_id);

CREATE FUNCTION assert_journal_entry_balanced() RETURNS trigger AS $$
DECLARE
  total BIGINT;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO total
  FROM postings
  WHERE journal_entry_id = NEW.journal_entry_id;

  IF total <> 0 THEN
    RAISE EXCEPTION 'journal entry % is unbalanced (sum = %)', NEW.journal_entry_id, total;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER postings_must_balance
  AFTER INSERT ON postings
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION assert_journal_entry_balanced();

CREATE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'the ledger is append-only (% on % is not allowed)', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER postings_append_only
  BEFORE UPDATE OR DELETE ON postings
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

CREATE TRIGGER journal_entries_append_only
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

