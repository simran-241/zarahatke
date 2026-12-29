-- Playtest defaults of 29 Dec 2026. All of this is configuration; the code reads it on each use.
update scoring_configs set active = false where active;
insert into scoring_configs (name, active, config) values ('playtest-1', true, '{
  "prior_strength": 60,
  "min_sample": 30,
  "real_sample": 600,
  "unseen_share": 0.02,
  "provisional_cap": "hatke",
  "tiers": [
    {"tier": "aam",       "min_share": 0.25, "points": 100},
    {"tier": "khaas",     "min_share": 0.15, "points": 250},
    {"tier": "hatke",     "min_share": 0.07, "points": 500},
    {"tier": "zabardast", "min_share": 0.03, "points": 750},
    {"tier": "anmol",     "min_share": 0.01, "points": 1000},
    {"tier": "lakhon",    "min_share": 0,    "points": 2000}
  ]
}');

-- Kaun Hai Hatke: a miss ends the run and the score falls to the last checkpoint.
update game_modes set config = config || '{"miss_ends_run": true}' where slug = 'gameshow';
