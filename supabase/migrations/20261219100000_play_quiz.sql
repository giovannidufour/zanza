-- 0055 play quiz (Gio, 2026-12-19, decision 0241): admin → Play gets the Quiz. Two more kinds of row in play_answers
-- (0054), still working notes that change nothing in the shop:
-- · game 'quiz':     subject = the release id, answer = {"a": {<question id>: <answer id>}, "styles": ["Roots"],
--                    "suggested": ["Roots"], "agreed": true, "adds": ["Digi"]}: what Gio heard, the style he kept,
--                    what the rules suggested
-- · game 'quiz_def': one row, subject 'cascade', answer = the cascade Gio edits in Play → Edit the quiz
--                    (questions, answers, conditions, rules; packages/taxonomy/quiz.js)
alter table public.play_answers drop constraint play_answers_game_check;
alter table public.play_answers add constraint play_answers_game_check
  check (game in ('shelf', 'decade', 'picks', 'pairs', 'quiz', 'quiz_def'));
