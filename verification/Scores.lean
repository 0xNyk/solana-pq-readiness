-- Both dashboards use five equally weighted checks.
inductive Signal where
  | full | partialMatch | absent
  deriving DecidableEq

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

inductive RuntimeStatus where
  | untested | failed | incomplete | passed
  deriving DecidableEq

def runtimeStatus (fixtures passed unreadable : Nat) : RuntimeStatus :=
  if fixtures == 0 then .untested
  else if passed == fixtures then .passed
  else if unreadable == fixtures then .failed
  else .incomplete

inductive FixtureResult where
  | exact | unreadable | partialRead
  deriving DecidableEq

def matchesEvidence (results : List FixtureResult) (fixtures passed unreadable : Nat) : Bool :=
  results.length == fixtures &&
  results.count .exact == passed &&
  results.count .unreadable == unreadable &&
  (fixtures == 0 || fixtures >= 4) &&
  passed + unreadable <= fixtures

theorem credit_requires_full_suite (results : List FixtureResult)
    (fixtures passed unreadable : Nat)
    (valid : matchesEvidence results fixtures passed unreadable = true)
    (pass : runtimeStatus fixtures passed unreadable = .passed) :
    4 ≤ results.length ∧ results.count .exact = results.length ∧ unreadable = 0 := by
  simp [matchesEvidence] at valid
  unfold runtimeStatus at pass
  split at pass
  · contradiction
  · split at pass
    · simp_all <;> omega
    · split at pass <;> contradiction

def sourcePoints (source : Nat) := source * 7 / 10

def runtimePoints (status : RuntimeStatus) : Nat :=
  if status == .passed then 30 else 0

-- A project can depend on a library that reads no V2 transaction.
def libraryUnread (fixtures passed : Nat) : Bool := fixtures ≥ 4 && passed == 0

def publishedScore (status : RuntimeStatus) (library : Bool) (source : Nat) : Nat :=
  if status == .failed || library then min 40 (sourcePoints source)
  else sourcePoints source + runtimePoints status

theorem failed_read_ceiling (library : Bool) (source : Nat) :
    publishedScore .failed library source ≤ 40 := by
  simp [publishedScore] <;> omega

theorem unread_library_ceiling (status : RuntimeStatus) (source : Nat) :
    publishedScore status true source ≤ 40 := by
  simp [publishedScore] <;> omega

theorem without_runtime_pass (status : RuntimeStatus) (library : Bool) (source : Nat)
    (bound : source ≤ 100) (h : status ≠ .passed) : publishedScore status library source ≤ 70 := by
  cases status <;> cases library <;> simp [publishedScore, runtimePoints, sourcePoints] at * <;> omega

theorem perfect_requires_both (status : RuntimeStatus) (library : Bool) (source : Nat)
    (bound : source ≤ 100) :
    publishedScore status library source = 100 ↔
      status = .passed ∧ library = false ∧ source = 100 := by
  cases status <;> cases library <;> simp [publishedScore, runtimePoints, sourcePoints] <;> omega

inductive Grade where
  | broad | moderate | limited | minimal | unobserved | source
  deriving DecidableEq

def maxScore (noReader : Bool) : Nat := if noReader then 70 else 100

def grade (constellation noReader : Bool) (n : Nat) : Grade :=
  if noReader then .source
  else if n ≥ 80 then .broad
  else if n ≥ 50 then .moderate
  else if constellation then (if n = 0 then .unobserved else .limited)
  else if n ≥ 25 then .limited else .minimal

-- Inputs come from the source matcher, before scoring and evidence truncation.
structure PQFacts where
  validator : Bool
  reject : Bool
  unsafeAta : Bool
  safeAta : Bool
  sizeSupport : Bool
  hardCap : Bool
  v1Only : Bool
  partialSelector : Bool
  pqSource : Bool
  pqDependency : Bool
  legacyCrypto : Bool
  fixedSignature : Bool
  abstractSigner : Bool
  header : Bool
  directBudget : Nat
  optionalBudget : Nat
  modernSdk : Bool
  legacyCall : Bool
  legacySdk : Bool
  jsManifest : Bool

open Signal

def ownerRule (f : PQFacts) : Signal :=
  if f.reject then absent
  else if !f.unsafeAta then full
  else if f.safeAta then partialMatch else absent

def wireRule (f : PQFacts) : Signal :=
  if f.hardCap then (if f.sizeSupport then partialMatch else absent)
  else if f.v1Only || f.partialSelector then partialMatch else full

theorem unresolved_cap_no_full_credit (f : PQFacts) (h : f.hardCap = true) :
    wireRule f ≠ full := by
  simp [wireRule, h]
  split <;> decide

def signatureRule (f : PQFacts) : Signal :=
  if f.pqSource || f.pqDependency || !f.legacyCrypto then full
  else if f.fixedSignature then absent
  else if f.validator || f.abstractSigner then partialMatch else absent

def budgetRule (f : PQFacts) : Signal :=
  if f.header || f.directBudget == 0 then full
  else if f.validator || (f.directBudget == f.optionalBudget && f.directBudget <= 2)
    then partialMatch else absent

def sdkRule (f : PQFacts) : Signal :=
  if f.legacyCall then
    if !f.modernSdk && (f.legacySdk || f.jsManifest) then absent else partialMatch
  else if f.modernSdk || f.pqDependency || f.pqSource then full else partialMatch

def pqRules (f : PQFacts) : List Signal :=
  [ownerRule f, wireRule f, signatureRule f, budgetRule f, sdkRule f]

theorem rejection_overrides_safe (f : PQFacts) (h : f.reject = true) :
    ownerRule f = absent := by simp [ownerRule, h]

theorem legacy_calls_prevent_full (f : PQFacts) (h : f.legacyCall = true) :
    sdkRule f ≠ full := by
  simp only [sdkRule, h, ite_true]
  split <;> decide

inductive Hit where
  | price | limit | estimate | adjusted_limit | expiry | retry | send
  | fanout | proposers | bundle | confirm
  deriving DecidableEq

abbrev Scope := List Hit

-- A pair must occur in a single scope. Only then take the best result.
def best (scopes : List Scope) (strong weak : Scope → Bool) : Signal :=
  if scopes.any strong then full else if scopes.any weak then partialMatch else absent

def retrying (s : Scope) : Bool := s.contains .retry && s.contains .send

def constellationRules (ss : List Scope) : List Signal :=
  [best ss (fun s => s.contains .price && s.contains .limit)
           (fun s => s.contains .price || s.contains .limit),
   best ss (fun s => s.contains .estimate && s.contains .adjusted_limit)
           (fun s => s.contains .estimate),
   best ss (fun s => s.contains .expiry && retrying s)
           (fun s => s.contains .expiry || retrying s),
   best ss (fun s => s.contains .proposers) (fun s => s.contains .fanout),
   best ss (fun s => s.contains .bundle && s.contains .confirm)
           (fun s => s.contains .bundle)]

theorem full_requires_one_scope (ss : List Scope) (strong weak : Scope → Bool)
    (h : best ss strong weak = full) : ∃ s ∈ ss, strong s = true := by
  unfold best at h
  split at h
  · exact List.any_eq_true.mp (by assumption)
  · split at h <;> contradiction
