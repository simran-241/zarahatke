-- A percentile among a handful of players says nothing, so tickets wait for a real field.
update game_modes set config = config || '{"percentile_min_players": 30}' where slug = 'daily';
