insert into categories (slug, name, name_hi, sort) values
  ('bollywood', 'Bollywood', 'बॉलीवुड', 1),
  ('cricket', 'Cricket', 'क्रिकेट', 2),
  ('indian-food', 'Indian Food', 'भारतीय खाना', 3),
  ('geography', 'Geography', 'भूगोल', 4),
  ('mythology', 'Mythology', 'पौराणिक कथाएँ', 5),
  ('history', 'History', 'इतिहास', 6),
  ('indian-music', 'Indian Music', 'भारतीय संगीत', 7),
  ('childhood-cartoons', 'Childhood Cartoons', 'बचपन के कार्टून', 8),
  ('school-memories', 'School Memories', 'स्कूल की यादें', 9),
  ('desi-memes', 'Desi Memes', 'देसी मीम्स', 10),
  ('general-knowledge', 'General Knowledge', 'सामान्य ज्ञान', 11);

insert into reward_ranks (position, slug, name, min_score) values
  (1, 'naya-khiladi', 'Naya Khiladi', 0),
  (2, 'khiladi', 'Khiladi', 500),
  (3, 'tez-dimaag', 'Tez Dimaag', 1250),
  (4, 'hatke-champion', 'Hatke Champion', 2250),
  (5, 'maha-khiladi', 'Maha Khiladi', 3500),
  (6, 'dimaag-ka-baadshah', 'Dimaag Ka Baadshah', 5000),
  (7, 'hatke-maharaja', 'Hatke Maharaja', 7500);

insert into scoring_configs (name, active, config) values ('launch', true, '{
  "prior_strength": 60,
  "min_sample": 30,
  "real_sample": 600,
  "unseen_share": 0.02,
  "provisional_cap": "hatke",
  "tiers": [
    {"tier": "aam",       "min_share": 0.12,  "points": 100},
    {"tier": "khaas",     "min_share": 0.06,  "points": 250},
    {"tier": "hatke",     "min_share": 0.03,  "points": 500},
    {"tier": "zabardast", "min_share": 0.01,  "points": 750},
    {"tier": "anmol",     "min_share": 0.003, "points": 1000},
    {"tier": "lakhon",    "min_share": 0,     "points": 2000}
  ]
}');

insert into game_modes (slug, name, available, sort, config) values
  ('daily', 'Aaj Ka Hatke', true, 1,
    '{"questions": 10, "seconds": 30, "checkpoints": [3, 7], "drop_on": "leave", "lifelines": 3}'),
  ('gameshow', 'Kaun Hai Hatke', false, 2,
    '{"questions": 10, "seconds": 30, "checkpoints": [3, 7], "drop_on": "miss", "lifelines": 3}'),
  ('adda', 'Yaaron Ka Adda', false, 3, '{"questions": 10, "seconds": 30}'),
  ('muqabla', 'Maha Muqabla', false, 4, '{"questions": 10, "seconds": 20}'),
  ('campus', 'Campus Clash', false, 5, '{"questions": 10, "seconds": 30}'),
  ('practice', 'Timepass Unlimited', false, 6, '{"seconds": 30}');

insert into lifelines (slug, name, tagline, description, sort, config) values
  ('janta', 'Janta Janardhan', 'Bheed kya bolegi?',
    'See the most popular answers, so you can avoid them.', 1, '{"answers": 4}'),
  ('dost', 'Dost Ko Pucho', 'Ek call, ek dost',
    'Your clock stops for up to 45 seconds while a friend replies to your link.', 2, '{"seconds": 45}'),
  ('ishara', 'Thoda Ishara', 'Bas thoda sa',
    'Get a hint towards a less obvious answer.', 3, '{}'),
  ('palat', 'Palat Do', 'Yeh wala nahi!',
    'Swap this question for a new one with a fresh clock.', 4, '{}'),
  ('ruko', 'Ruko Zara', 'Sabar karo',
    'Add 15 seconds to the clock.', 5, '{"seconds": 15}'),
  ('double', 'Double Dhamaka', 'Risk hai toh ishq hai',
    'Double points on this question if your answer is Hatke or rarer.', 6,
    '{"min_tier": "hatke", "multiplier": 2}');

insert into achievements (slug, name, description, icon, sort) values
  ('pehla-show', 'Pehla Din, Pehla Show', 'Finish your first daily challenge.', 'ticket', 1),
  ('sahi-jawab', 'Dus Mein Dus', 'Give 10 valid answers in one challenge.', 'check', 2),
  ('zara-hatke', 'Zara Hatke', 'Give your first Hatke answer or better.', 'rickshaw', 3),
  ('anmol-ratan', 'Anmol Ratan', 'Give an Anmol answer.', 'gem', 4),
  ('lakhon-mein-ek', 'Lakhon Mein Ek', 'Give an answer rarer than almost everyone.', 'crown', 5),
  ('aam-aadmi', 'Aam Aadmi', 'Give 5 Aam answers in one challenge.', 'mango', 6),
  ('hattrick', 'Hatke Hat-trick', 'Give 3 Hatke or rarer answers in a row.', 'bolt', 7),
  ('double-dhamaka', 'Double Dhamaka', 'Double a rare answer with the lifeline.', 'cracker', 8),
  ('bina-sahara', 'Bina Sahare', 'Finish a challenge without using a lifeline.', 'shield', 9),
  ('teen-din', 'Teen Din Ka Dost', 'Keep a 3-day streak.', 'diya', 10),
  ('hafta', 'Hafta Vasooli', 'Keep a 7-day streak.', 'calendar', 11),
  ('maharaja', 'Hatke Maharaja', 'Reach the top of the reward ladder.', 'throne', 12);
