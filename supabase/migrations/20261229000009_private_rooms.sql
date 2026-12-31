-- Access through the authenticated game API only. State contains unrevealed answers.
create table private_rooms (
    code text primary key,
    expires_at timestamptz not null default (now() + interval '2 hours'),
    state jsonb not null
);
alter table private_rooms enable row level security;
create index private_rooms_expiry on private_rooms(expires_at);
update game_modes set available=true where slug in ('adda','muqabla','campus');
