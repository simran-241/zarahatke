-- People -------------------------------------------------------------------
create table colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  city text,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,              -- auth.users.id when signed in through Supabase
  email text,
  is_guest boolean not null default true,
  display_name text not null check (char_length(display_name) between 2 and 20),
  avatar text not null default 'tv',
  college_id uuid references colleges(id) on delete set null,
  preferences jsonb not null default '{}'::jsonb,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table auth_sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on auth_sessions (user_id);

-- Question bank -------------------------------------------------------------
create table categories (
  slug text primary key,
  name text not null,
  name_hi text,
  sort int not null default 0
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique,        -- `id` in the question bank files
  category_slug text not null references categories(slug),
  prompt_hinglish text not null,
  prompt_en text not null,
  prompt_hi text not null,
  hint text not null,
  validation_rule text not null,           -- what the AI validator checks an answer against
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  round_types text[] not null default '{}',
  picture jsonb,                           -- brief and alt text of the illustration
  sources text[] not null default '{}',
  as_of date,
  allow_ai boolean not null default true,  -- false when the accepted list is complete
  status text not null default 'active' check (status in ('draft', 'active', 'retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on questions (status, category_slug);

create table answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  canonical text not null,
  display_hi text,
  normalized text not null,
  seed_weight numeric not null default 0   -- editorial estimate, never real statistics
    check (seed_weight between 0 and 1),
  fun_fact text,
  source_url text,
  source text not null default 'curated' check (source in ('curated', 'ai', 'review')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (question_id, normalized)
);

create table answer_aliases (
  id bigint generated always as identity primary key,
  question_id uuid not null references questions(id) on delete cascade,
  answer_id uuid not null references answers(id) on delete cascade,
  alias text not null,
  normalized text not null,
  source text not null default 'curated' check (source in ('curated', 'ai', 'review')),
  unique (question_id, normalized)
);
create index on answer_aliases (answer_id);

-- Answers known to be wrong, so they skip the AI and the review queue.
create table rejected_answers (
  question_id uuid not null references questions(id) on delete cascade,
  normalized text not null,
  reason text,
  source text not null default 'curated' check (source in ('curated', 'ai', 'review')),
  primary key (question_id, normalized)
);

-- One vote per player and question, whatever the number of plays. A null answer means the player
-- answered but nothing valid matched; it still counts in the denominator of every share.
create table answer_votes (
  question_id uuid not null references questions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  answer_id uuid references answers(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (question_id, user_id)
);

create view answer_frequencies with (security_invoker = true) as
  select question_id, answer_id, count(*)::int as real_count
  from answer_votes group by question_id, answer_id;

-- Scoring -------------------------------------------------------------------
create table scoring_configs (
  id int generated always as identity primary key,
  name text not null,
  config jsonb not null,
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_active_scoring_config on scoring_configs (active) where active;

create table scoring_snapshots (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  config_id int not null references scoring_configs(id),
  basis text not null check (basis in ('seeded', 'blended', 'real')),
  real_players int not null,
  created_at timestamptz not null default now()
);
create index on scoring_snapshots (question_id, created_at desc);

create table scoring_snapshot_entries (
  snapshot_id uuid not null references scoring_snapshots(id) on delete cascade,
  answer_id uuid not null references answers(id) on delete cascade,
  share numeric not null check (share between 0 and 1),
  tier text not null
    check (tier in ('aam', 'khaas', 'hatke', 'zabardast', 'anmol', 'lakhon')),
  points int not null,
  provisional boolean not null default false,
  primary key (snapshot_id, answer_id)
);

create table reward_ranks (
  position int primary key,
  slug text not null unique,
  name text not null,
  min_score int not null unique
);

-- Modes, challenges and play ------------------------------------------------
create table game_modes (
  slug text primary key,
  name text not null,
  available boolean not null default false,
  sort int not null default 0,
  config jsonb not null default '{}'::jsonb
);

create table lifelines (
  slug text primary key,
  name text not null,
  tagline text not null,
  description text not null,
  sort int not null default 0,
  config jsonb not null default '{}'::jsonb,
  active boolean not null default true
);

create table daily_challenges (
  id uuid primary key default gen_random_uuid(),
  number int not null unique,
  play_date date not null unique,
  title text,
  created_at timestamptz not null default now()
);

create table daily_challenge_questions (
  challenge_id uuid not null references daily_challenges(id) on delete cascade,
  role text not null default 'main' check (role in ('main', 'swap')),
  position int not null,
  question_id uuid not null references questions(id),
  snapshot_id uuid not null references scoring_snapshots(id),
  round_type text not null default 'classic' check (round_type in
    ('classic', 'janta-ka-jawab', 'eklauta', 'jaldi-bol', 'picture-pandit', 'antakshari',
     'bachpan-ki-yaadein', 'maha-muqabla')),
  primary key (challenge_id, role, position),
  unique (challenge_id, question_id)
);

create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{4,8}$'),
  host_user_id uuid not null references users(id),
  mode_slug text not null references game_modes(slug),
  status text not null default 'lobby'
    check (status in ('lobby', 'playing', 'finished', 'closed')),
  phase text not null default 'waiting'
    check (phase in ('waiting', 'question', 'reveal', 'ladder', 'results')),
  phase_ends_at timestamptz,
  current_position int not null default 0,
  max_players int not null default 8 check (max_players between 2 and 100),
  settings jsonb not null default '{}'::jsonb,
  version bigint not null default 0,       -- grows on every state change, for reconnection
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table room_players (
  room_id uuid not null references rooms(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  score int not null default 0,
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);

create table room_questions (
  room_id uuid not null references rooms(id) on delete cascade,
  position int not null,
  question_id uuid not null references questions(id),
  snapshot_id uuid references scoring_snapshots(id),
  round_type text not null default 'classic',
  starts_at timestamptz,
  deadline_at timestamptz,
  primary key (room_id, position)
);

create table game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  mode_slug text not null references game_modes(slug),
  challenge_id uuid references daily_challenges(id),
  room_id uuid references rooms(id) on delete set null,
  status text not null default 'active'
    check (status in ('active', 'completed', 'left', 'expired')),
  total_questions int not null default 10,
  score int not null default 0,
  banked_score int not null default 0,
  answer_ms bigint not null default 0,     -- tie breaker
  share_code text not null unique,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  expires_at timestamptz not null
);
create unique index one_daily_attempt on game_sessions (user_id, challenge_id)
  where challenge_id is not null;
create index on game_sessions (user_id, started_at desc);
create index on game_sessions (challenge_id, status, score desc, answer_ms);

create table session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references game_sessions(id) on delete cascade,
  position int not null,
  attempt int not null default 1,           -- 2 after Palat Do
  question_id uuid not null references questions(id),
  snapshot_id uuid not null references scoring_snapshots(id),
  round_type text not null default 'classic',
  state text not null default 'live' check (state in ('live', 'answered', 'timeout', 'swapped')),
  starts_at timestamptz not null,
  deadline_at timestamptz not null,
  call_ends_at timestamptz,
  doubled boolean not null default false,
  unique (session_id, position, attempt)
);
create unique index one_live_question on session_questions (session_id) where state = 'live';

create table submissions (
  id uuid primary key default gen_random_uuid(),
  session_question_id uuid not null unique references session_questions(id) on delete cascade,
  session_id uuid not null references game_sessions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  question_id uuid not null references questions(id),
  position int not null,
  raw_text text not null,
  normalized text not null,
  answer_id uuid references answers(id) on delete set null,
  verdict text not null check (verdict in ('valid', 'invalid', 'pending', 'timeout')),
  matched_by text,
  confidence numeric,
  tier text,
  share numeric,
  base_points int not null default 0,
  multiplier int not null default 1,
  points int not null default 0,
  provisional boolean not null default false,
  answer_ms int not null default 0,
  created_at timestamptz not null default now()
);
create index on submissions (user_id, created_at desc);
create index on submissions (question_id, normalized) where verdict = 'pending';
create index on submissions (session_id, position);

create table session_lifelines (
  session_id uuid not null references game_sessions(id) on delete cascade,
  lifeline_slug text not null references lifelines(slug),
  used_at timestamptz,
  position int,
  payload jsonb,
  primary key (session_id, lifeline_slug)
);

-- Dost Ko Pucho: a public link to one live question.
create table friend_calls (
  token text primary key,
  session_question_id uuid not null unique references session_questions(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table friend_suggestions (
  id bigint generated always as identity primary key,
  token text not null references friend_calls(token) on delete cascade,
  friend_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index on friend_suggestions (token);

-- Review queue ----------------------------------------------------------------
create table answer_reviews (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  normalized text not null,
  sample_text text not null,
  times_seen int not null default 1,
  ai_verdict text check (ai_verdict in ('valid', 'invalid', 'unsure')),
  ai_confidence numeric,
  ai_reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  answer_id uuid references answers(id) on delete set null,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (question_id, normalized)
);
create index on answer_reviews (status, times_seen desc);

-- Progress --------------------------------------------------------------------
create table streaks (
  user_id uuid primary key references users(id) on delete cascade,
  current int not null default 0,
  longest int not null default 0,
  last_play_date date
);

create table achievements (
  slug text primary key,
  name text not null,
  description text not null,
  icon text not null,
  sort int not null default 0
);

create table user_achievements (
  user_id uuid not null references users(id) on delete cascade,
  achievement_slug text not null references achievements(slug) on delete cascade,
  session_id uuid references game_sessions(id) on delete set null,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_slug)
);

-- board: daily | weekly | alltime | room | college. period: date, ISO week, 'all' or an id.
create table leaderboard_entries (
  board text not null,
  period text not null,
  user_id uuid not null references users(id) on delete cascade,
  score int not null default 0,
  answer_ms bigint not null default 0,
  games int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (board, period, user_id)
);
create index on leaderboard_entries (board, period, score desc, answer_ms, updated_at);

create unlogged table rate_limits (
  bucket text not null,
  window_start bigint not null,
  hits int not null default 1,
  primary key (bucket, window_start)
);

create table audit_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);
