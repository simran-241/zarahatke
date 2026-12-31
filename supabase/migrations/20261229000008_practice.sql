create table practice_drills (
  user_id uuid primary key references users(id) on delete cascade,
  state jsonb not null
);
alter table practice_drills enable row level security;
update game_modes set available = true where slug = 'practice';
