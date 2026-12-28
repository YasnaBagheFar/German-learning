// Plain PostgreSQL. It runs on every start and only creates what is missing.
// Every learner table has a key that starts with learner_id, so one learner's
// rows can never collide with another learner's rows.
export const SCHEMA = `
create table if not exists learners (
  id uuid primary key,
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists card_marks (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  known boolean not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists grammar_reads (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  is_read boolean not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists exercise_results (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  correct boolean not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists mock_attempts (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  value jsonb not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists custom_cards (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  value jsonb not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists custom_notes (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  value jsonb not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

create table if not exists prefs (
  learner_id uuid not null references learners(id) on delete cascade,
  id text not null,
  value text not null,
  updated_at bigint not null,
  primary key (learner_id, id)
);

-- Only the hash of a sign-in link is stored.
create table if not exists login_tokens (
  token_hash text primary key,
  email text not null,
  expires_at bigint not null
);

-- Counters with hashed keys. Old rows are deleted.
create table if not exists rate_limits (
  key text not null,
  window_start bigint not null,
  hits integer not null,
  primary key (key, window_start)
);

-- Holds the generated signing secret when SESSION_SECRET is not set.
create table if not exists app_config (
  key text primary key,
  value text not null
);
`
