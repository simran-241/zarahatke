-- Earned points are never lost, in any mode: not on a miss, on leaving, or at the daily cut-off.
-- Checkpoints only mark a milestone, so there is no separate banked score.
update game_modes set config = config - 'drop_on' - 'miss_ends_run';
alter table game_sessions drop column banked_score;

update lifelines set description =
  'Double points if your answer is Hatke or rarer. Other right answers score as usual. Used up either way.'
where slug = 'double';
