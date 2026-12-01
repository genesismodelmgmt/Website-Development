-- Genesis Model Management - client portal schema
--
-- Written in portable SQL so it can be lifted to Postgres/Supabase later.
-- Money is stored in integer pence to avoid float rounding on fees and invoices.
-- Timestamps are ISO-8601 strings in UTC.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Customers (the agency's client companies)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS clients (
  id                    TEXT PRIMARY KEY,
  company_name          TEXT NOT NULL,
  client_type           TEXT NOT NULL DEFAULT 'brand',    -- brand | agency | casting | publication | other
  status                TEXT NOT NULL DEFAULT 'prospect', -- active | dormant | prospect | archived
  primary_contact_name  TEXT,
  primary_contact_email TEXT,
  phone                 TEXT,
  billing_address       TEXT,
  email_domain          TEXT,                             -- e.g. northbankstudios.com (drives domain matching)
  account_manager       TEXT,
  notes                 TEXT,
  created_at            TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clients_domain ON clients (email_domain);
CREATE INDEX IF NOT EXISTS idx_clients_primary_email ON clients (primary_contact_email);

-- Every email address the agency has ever dealt with for a client. This is the
-- table that makes "sign in as an existing customer" work: a returning booker
-- is recognised by an address we already hold, even if they are not the primary
-- contact and even if they have since changed roles.
CREATE TABLE IF NOT EXISTS client_contacts (
  id          TEXT PRIMARY KEY,
  client_id   TEXT NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  full_name   TEXT,
  email       TEXT NOT NULL,                    -- always stored lower-cased
  role        TEXT,
  is_primary  INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_client_contacts_email ON client_contacts (email);
CREATE INDEX IF NOT EXISTS idx_client_contacts_client ON client_contacts (client_id);

-- ---------------------------------------------------------------------------
-- Portal accounts
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id                TEXT PRIMARY KEY,
  email             TEXT NOT NULL UNIQUE,             -- always stored lower-cased
  full_name         TEXT NOT NULL,
  password_hash     TEXT,
  client_id         TEXT REFERENCES clients (id) ON DELETE SET NULL,
  -- linked         : the account may read this client's history
  -- pending_review : matched on a weaker signal, waiting for agency approval
  -- unlinked       : brand new customer, no history to show yet
  link_status       TEXT NOT NULL DEFAULT 'unlinked',
  role              TEXT NOT NULL DEFAULT 'client',   -- client | agency_admin
  email_verified_at TEXT,
  created_at        TEXT NOT NULL,
  last_login_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_client ON users (client_id);

-- Short-lived codes emailed to prove ownership of an address. We never reveal
-- whether an address is known to the agency until the matching code comes back,
-- so the portal cannot be used to enumerate the client list.
CREATE TABLE IF NOT EXISTS verification_codes (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  purpose     TEXT NOT NULL,                    -- register | reset
  attempts    INTEGER NOT NULL DEFAULT 0,
  expires_at  TEXT NOT NULL,
  consumed_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_verification_email ON verification_codes (email, purpose);

-- A claim on an existing client record that needs a human at the agency to
-- approve it (raised when the match was by company domain rather than by an
-- address we already hold).
CREATE TABLE IF NOT EXISTS link_requests (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  client_id     TEXT NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  match_reason  TEXT NOT NULL,
  confidence    TEXT NOT NULL,                  -- exact | domain | manual
  status        TEXT NOT NULL DEFAULT 'pending',-- pending | approved | rejected
  requested_at  TEXT NOT NULL,
  decided_at    TEXT,
  decided_by    TEXT,
  decision_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_link_requests_status ON link_requests (status);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS bookings (
  id               TEXT PRIMARY KEY,
  client_id        TEXT NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  reference        TEXT NOT NULL UNIQUE,        -- GEN-2025-014
  title            TEXT NOT NULL,
  job_type         TEXT NOT NULL,               -- campaign | editorial | ecommerce | show | fitting | casting
  status           TEXT NOT NULL,               -- enquiry | option | confirmed | completed | cancelled
  start_date       TEXT,
  end_date         TEXT,
  location         TEXT,
  usage_terms      TEXT,
  fee_pence        INTEGER NOT NULL DEFAULT 0,  -- model fee, before agency commission
  agency_fee_pence INTEGER NOT NULL DEFAULT 0,
  currency         TEXT NOT NULL DEFAULT 'GBP',
  booker           TEXT,                        -- who at Genesis ran the job
  brief            TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT
);

CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings (client_id, start_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (client_id, status);

CREATE TABLE IF NOT EXISTS booking_models (
  id             TEXT PRIMARY KEY,
  booking_id     TEXT NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  model_name     TEXT NOT NULL,
  board          TEXT,                          -- women | men | new-faces
  role           TEXT,
  day_rate_pence INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'confirmed' -- optioned | confirmed | released
);

CREATE INDEX IF NOT EXISTS idx_booking_models_booking ON booking_models (booking_id);

-- ---------------------------------------------------------------------------
-- Communications
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS communications (
  id                TEXT PRIMARY KEY,
  client_id         TEXT NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  booking_id        TEXT REFERENCES bookings (id) ON DELETE SET NULL,
  channel           TEXT NOT NULL,              -- email | call | meeting | whatsapp | portal | note
  direction         TEXT NOT NULL,              -- inbound | outbound
  subject           TEXT,
  body              TEXT NOT NULL,
  from_name         TEXT,
  from_email        TEXT,
  to_email          TEXT,
  thread_key        TEXT,                       -- groups a back-and-forth into one conversation
  -- Internal notes stay internal: anything with visible_to_client = 0 is never
  -- returned by a portal query.
  visible_to_client INTEGER NOT NULL DEFAULT 1,
  occurred_at       TEXT NOT NULL,
  created_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comms_client ON communications (client_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_comms_booking ON communications (booking_id);
CREATE INDEX IF NOT EXISTS idx_comms_thread ON communications (thread_key);

-- ---------------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS invoices (
  id          TEXT PRIMARY KEY,
  client_id   TEXT NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  booking_id  TEXT REFERENCES bookings (id) ON DELETE SET NULL,
  number      TEXT NOT NULL UNIQUE,
  status      TEXT NOT NULL,                    -- draft | sent | paid | overdue | void
  issued_on   TEXT,
  due_on      TEXT,
  paid_on     TEXT,
  net_pence   INTEGER NOT NULL DEFAULT 0,
  vat_pence   INTEGER NOT NULL DEFAULT 0,
  total_pence INTEGER NOT NULL DEFAULT 0,
  currency    TEXT NOT NULL DEFAULT 'GBP',
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices (client_id, status);

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_log (
  id            TEXT PRIMARY KEY,
  actor_user_id TEXT,
  actor_email   TEXT,
  action        TEXT NOT NULL,
  subject_type  TEXT,
  subject_id    TEXT,
  detail        TEXT,
  ip            TEXT,
  created_at    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at);

-- ===========================================================================
-- Model app
--
-- A model signs in to the same accounts table with role = 'model'. Everything
-- below is resolved from the session's user id, exactly as the client portal
-- resolves its client id, so one model can never address another's records.
-- ===========================================================================

CREATE TABLE IF NOT EXISTS models (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL,
  board         TEXT,                           -- women | men | new-faces
  agent_name    TEXT NOT NULL,                  -- the booker who looks after this model
  agent_email   TEXT NOT NULL,
  -- The payment provider's id for this model (a Stripe connected account in
  -- live mode). Earnings, payouts and the card all hang off it.
  provider_account_ref TEXT,
  created_at    TEXT NOT NULL
);

-- A model's own view of a job. Fees are the model's side of the booking:
-- gross, the agency commission, and the net that is paid out.
CREATE TABLE IF NOT EXISTS model_jobs (
  id                    TEXT PRIMARY KEY,
  model_id              TEXT NOT NULL REFERENCES models (id) ON DELETE CASCADE,
  reference             TEXT NOT NULL,
  client_name           TEXT NOT NULL,
  title                 TEXT NOT NULL,
  job_type              TEXT NOT NULL,          -- campaign | editorial | ecommerce | show | fitting | casting
  status                TEXT NOT NULL,          -- option | confirmed | completed | cancelled
  start_date            TEXT NOT NULL,
  end_date              TEXT,
  call_time             TEXT,
  location              TEXT,
  gross_fee_pence       INTEGER NOT NULL DEFAULT 0,
  commission_bps        INTEGER NOT NULL DEFAULT 2000,   -- 2000 = 20%
  net_fee_pence         INTEGER NOT NULL DEFAULT 0,
  notes                 TEXT,
  completed_at          TEXT,                   -- when the agency signed the job off
  created_at            TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_model_jobs_model ON model_jobs (model_id, start_date);

-- The money ledger. Balances are never stored, only summed from here, so a
-- figure on screen can always be traced back to the entries that make it.
--
--   account  earnings : money from jobs, withdrawable to the bank
--            card     : the Genesis card balance
--   status   clearing : credited but not yet withdrawable (job credits wait
--                       out the clearing window, withdrawals wait on the provider)
--            settled  : counts towards the available balance
--            failed   : ignored
CREATE TABLE IF NOT EXISTS wallet_entries (
  id              TEXT PRIMARY KEY,
  model_id        TEXT NOT NULL REFERENCES models (id) ON DELETE CASCADE,
  account         TEXT NOT NULL,                -- earnings | card
  kind            TEXT NOT NULL,                -- job_credit | withdrawal | card_opening | card_topup | card_spend
  amount_pence    INTEGER NOT NULL,             -- signed: credits positive, debits negative
  status          TEXT NOT NULL,                -- clearing | settled | failed
  description     TEXT NOT NULL,
  related_id      TEXT,                         -- job, withdrawal or card id
  available_at    TEXT,                         -- when a clearing credit becomes withdrawable
  provider_ref    TEXT,
  -- Makes every automatic posting (job credit, weekly top-up) safe to retry:
  -- a second attempt hits the unique index instead of paying twice.
  idempotency_key TEXT UNIQUE,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wallet_model ON wallet_entries (model_id, account, created_at);

-- Only the last four digits are kept. The full details live with the payment
-- provider, which hands back a reference to pay out against.
CREATE TABLE IF NOT EXISTS payout_accounts (
  id              TEXT PRIMARY KEY,
  model_id        TEXT NOT NULL REFERENCES models (id) ON DELETE CASCADE,
  account_holder  TEXT NOT NULL,
  sort_code_last2 TEXT NOT NULL,
  account_last4   TEXT NOT NULL,
  bank_name       TEXT,
  provider_ref    TEXT NOT NULL,
  is_default      INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payout_accounts_model ON payout_accounts (model_id);

CREATE TABLE IF NOT EXISTS withdrawals (
  id                TEXT PRIMARY KEY,
  model_id          TEXT NOT NULL REFERENCES models (id) ON DELETE CASCADE,
  payout_account_id TEXT NOT NULL REFERENCES payout_accounts (id),
  amount_pence      INTEGER NOT NULL,
  status            TEXT NOT NULL,              -- processing | paid | failed
  provider          TEXT NOT NULL,
  provider_ref      TEXT,
  failure_reason    TEXT,
  requested_at      TEXT NOT NULL,
  paid_at           TEXT
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_model ON withdrawals (model_id, requested_at);

-- The Genesis card. Opens with a fixed balance and tops up every seven days
-- from issue; the top-ups themselves are ledger entries, not a stored figure.
CREATE TABLE IF NOT EXISTS model_cards (
  id                     TEXT PRIMARY KEY,
  model_id               TEXT NOT NULL UNIQUE REFERENCES models (id) ON DELETE CASCADE,
  provider_card_ref      TEXT NOT NULL,
  last4                  TEXT NOT NULL,
  exp_month              INTEGER NOT NULL,
  exp_year               INTEGER NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'active',  -- active | frozen
  opening_balance_pence  INTEGER NOT NULL,
  weekly_topup_pence     INTEGER NOT NULL,
  issued_at              TEXT NOT NULL,
  apple_wallet_added_at  TEXT
);

CREATE TABLE IF NOT EXISTS model_documents (
  id             TEXT PRIMARY KEY,
  model_id       TEXT NOT NULL REFERENCES models (id) ON DELETE CASCADE,
  category       TEXT NOT NULL,                 -- identity | right_to_work | tax | contract | invoice | polaroids | other
  title          TEXT NOT NULL,
  original_name  TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  size_bytes     INTEGER NOT NULL,
  sha256         TEXT NOT NULL,
  storage_key    TEXT NOT NULL,                 -- path under the upload directory, never shown to the browser
  message        TEXT,                          -- the model's note to their agent
  status         TEXT NOT NULL DEFAULT 'received',  -- received | reviewed | needs_attention
  agent_note     TEXT,
  uploaded_at    TEXT NOT NULL,
  reviewed_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_model_documents_model ON model_documents (model_id, uploaded_at);
