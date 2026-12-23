-- Both dashboards use five equally weighted checks.
inductive Signal where
  | full | partialMatch | absent

def points : Signal → Nat
  | .full => 20
  | .partialMatch => 10
  | .absent => 0

def total (a b c d e : Signal) : Nat :=
  points a + points b + points c + points d + points e

theorem points_bound (s : Signal) : points s ≤ 20 := by
  cases s <;> decide

theorem score_bound (a b c d e : Signal) : total a b c d e ≤ 100 := by
  have := points_bound a
  have := points_bound b
  have := points_bound c
  have := points_bound d
  have := points_bound e
  unfold total
  omega

inductive Grade where
  | broad | moderate | limited | minimal | unobserved
  deriving DecidableEq

def grade (constellation : Bool) (n : Nat) : Grade :=
  if n ≥ 80 then .broad
  else if n ≥ 50 then .moderate
  else if constellation then (if n = 0 then .unobserved else .limited)
  else if n ≥ 25 then .limited else .minimal
