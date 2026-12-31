-- Solo runs never participate in daily challenges, votes, streaks or rankings.
create table gameshow_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  started_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  score integer not null default 0 check (score >= 0),
  state jsonb not null
);
alter table gameshow_runs enable row level security;
create unique index gameshow_active on gameshow_runs(user_id) where finished_at is null;
create index gameshow_history on gameshow_runs(user_id, started_at desc);
update game_modes set available = true where slug = 'gameshow';
