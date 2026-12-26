-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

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

def sourcePoints (sourceOnly : Bool) (source : Nat) : Nat :=
  if sourceOnly then source else source / 2

def sourceOnlyScore (hasBreakageFail : Bool) (source : Nat) : Nat :=
  if hasBreakageFail then min 60 source else source

def hasBreakageFail (a b c : Signal) : Bool :=
  a == .absent || b == .absent || c == .absent

def runtimePoints (sourceOnly : Bool) (status : RuntimeStatus) : Nat :=
  if !sourceOnly && status == .passed then 20 else 0

def kib12Passed (tested passed : Nat) (capped : Bool) : Bool :=
  !capped && tested > 0 && passed == tested

def kib12Points (sourceOnly : Bool) (status : RuntimeStatus) (kib12 : Bool) : Nat :=
  if !sourceOnly && status == .passed && kib12 then 10 else 0

inductive PqVectorResult where
  | positivePassed | negativeRejected | failed
  deriving DecidableEq

def matchesPqEvidence (results : List PqVectorResult) (tested passed : Nat) : Bool :=
  results.length == tested &&
  results.count .positivePassed + results.count .negativeRejected == passed &&
  (tested == 0 ||
    (tested >= 4 && results.count .positivePassed > 0 && results.count .negativeRejected > 0))

def pqRuntimePassed (tested passed : Nat) : Bool :=
  tested > 0 && passed == tested

theorem pq_credit_requires_full_suite (results : List PqVectorResult)
    (tested passed : Nat)
    (valid : matchesPqEvidence results tested passed = true)
    (pass : pqRuntimePassed tested passed = true) :
    4 ≤ results.length ∧
    results.count .positivePassed + results.count .negativeRejected = results.length ∧
    results.count .positivePassed > 0 ∧
    results.count .negativeRejected > 0 ∧
    results.count .failed = 0 := by
  have hsum : ∀ rs : List PqVectorResult,
      rs.count .positivePassed + rs.count .negativeRejected +
      rs.count .failed = rs.length := by
    intro rs
    induction rs with
    | nil => simp
    | cons x xs ih => cases x <;> simp <;> omega
  have hlen := hsum results
  simp only [matchesPqEvidence, pqRuntimePassed, Bool.and_eq_true, Bool.or_eq_true,
    beq_iff_eq, decide_eq_true_eq] at valid pass
  rcases valid with ⟨⟨h1, h2⟩, h3 | ⟨⟨h4, h5⟩, h6⟩⟩
  · omega
  · exact ⟨by omega, by omega, by omega, by omega, by omega⟩

def pqRuntimePoints (sourceOnly : Bool) (status : RuntimeStatus) (pqRuntime : Bool) : Nat :=
  if !sourceOnly && status == .passed && pqRuntime then 20 else 0

-- A project can depend on a library that reads no V2 transaction.
def libraryUnread (fixtures passed : Nat) : Bool := fixtures ≥ 4 && passed == 0

def publishedScore (status : RuntimeStatus)
    (library kib12 pqRuntime sourceOnly breakageFail : Bool) (source : Nat) : Nat :=
  if sourceOnly then sourceOnlyScore breakageFail source
  else if status == .failed || library then min 30 (sourcePoints false source)
  else sourcePoints false source + runtimePoints false status +
    kib12Points false status kib12 + pqRuntimePoints false status pqRuntime

theorem failed_read_ceiling (library kib12 pqRuntime breakageFail : Bool) (source : Nat) :
    publishedScore .failed library kib12 pqRuntime false breakageFail source ≤ 30 := by
  simp [publishedScore] <;> omega

theorem unread_library_ceiling (status : RuntimeStatus) (kib12 pqRuntime breakageFail : Bool) (source : Nat) :
    publishedScore status true kib12 pqRuntime false breakageFail source ≤ 30 := by
  simp [publishedScore] <;> omega

theorem without_runtime_pass (status : RuntimeStatus) (library kib12 pqRuntime breakageFail : Bool) (source : Nat)
    (bound : source ≤ 100) (h : status ≠ .passed) :
    publishedScore status library kib12 pqRuntime false breakageFail source ≤ 50 := by
  cases status <;> cases library <;> cases kib12 <;> cases pqRuntime <;>
    simp [publishedScore, runtimePoints, kib12Points, pqRuntimePoints, sourcePoints] at * <;> omega

theorem without_kib12 (status : RuntimeStatus) (library kib12 pqRuntime breakageFail : Bool) (source : Nat)
    (bound : source ≤ 100) (h : kib12 = false) :
    publishedScore status library kib12 pqRuntime false breakageFail source ≤ 90 := by
  subst h
  cases status <;> cases library <;> cases pqRuntime <;>
    simp [publishedScore, runtimePoints, kib12Points, pqRuntimePoints, sourcePoints] <;> omega

theorem without_pq_runtime (status : RuntimeStatus) (library kib12 pqRuntime breakageFail : Bool) (source : Nat)
    (bound : source ≤ 100) (h : pqRuntime = false) :
    publishedScore status library kib12 pqRuntime false breakageFail source ≤ 80 := by
  subst h
  cases status <;> cases library <;> cases kib12 <;>
    simp [publishedScore, runtimePoints, kib12Points, pqRuntimePoints, sourcePoints] <;> omega

theorem perfect_requires_quantum_ready (status : RuntimeStatus) (library kib12 pqRuntime breakageFail : Bool) (source : Nat)
    (bound : source ≤ 100) :
    publishedScore status library kib12 pqRuntime false breakageFail source = 100 ↔
      status = .passed ∧ library = false ∧ kib12 = true ∧ pqRuntime = true ∧ source = 100 := by
  cases status <;> cases library <;> cases kib12 <;> cases pqRuntime <;>
    simp [publishedScore, runtimePoints, kib12Points, pqRuntimePoints, sourcePoints] <;> omega

theorem source_only_breakage_fail_ceiling (status : RuntimeStatus) (library kib12 pqRuntime : Bool) (source : Nat) :
    publishedScore status library kib12 pqRuntime true true source ≤ 60 := by
  simp [publishedScore, sourceOnlyScore] <;> omega

theorem source_only_perfect_requires_all_checks (status : RuntimeStatus) (library kib12 pqRuntime breakageFail : Bool) (source : Nat)
    (bound : source ≤ 100) :
    publishedScore status library kib12 pqRuntime true breakageFail source = 100 ↔
      breakageFail = false ∧ source = 100 := by
  cases breakageFail <;> simp [publishedScore, sourceOnlyScore] <;> omega

inductive Grade where
  | broad | moderate | limited | minimal | unobserved | source
  deriving DecidableEq

def maxScore (_noReader : Bool) : Nat := 100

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
  newerCap : Bool
  pqSource : Bool
  pqDependency : Bool
  legacyCrypto : Bool
  fixedSignature : Bool
  abstractSigner : Bool
  header : Bool
  directBudget : Nat
  optionalBudget : Nat
  modernSdk : Bool
  sdkImported : Bool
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
  else if f.v1Only || f.partialSelector || f.newerCap then partialMatch else full

theorem unresolved_cap_no_full_credit (f : PQFacts) (h : f.hardCap = true) :
    wireRule f ≠ full := by
  simp [wireRule, h]
  split <;> decide

def signatureRule (f : PQFacts) : Signal :=
  if f.pqSource || f.pqDependency then
    if f.fixedSignature then partialMatch else full
  else if !f.legacyCrypto then partialMatch
  else if f.fixedSignature then absent
  else if f.validator || f.abstractSigner then partialMatch
  else absent

theorem full_crypto_requires_pq_without_fixed_sig (f : PQFacts)
    (h : signatureRule f = full) :
    (f.pqSource = true ∨ f.pqDependency = true) ∧ f.fixedSignature = false := by
  unfold signatureRule at h
  cases hp : f.pqSource <;>
    cases hd : f.pqDependency <;>
    cases hf : f.fixedSignature <;>
    cases hl : f.legacyCrypto <;>
    cases hv : f.validator <;>
    cases ha : f.abstractSigner <;>
    simp_all

def budgetRule (f : PQFacts) : Signal :=
  if f.header || f.directBudget == 0 then full
  else if f.validator || (f.directBudget == f.optionalBudget && f.directBudget <= 2)
    then partialMatch else absent

def sdkRule (f : PQFacts) : Signal :=
  if f.legacyCall then
    if !(f.modernSdk && f.sdkImported) && (f.legacySdk || f.jsManifest) then absent else partialMatch
  else if (f.modernSdk && f.sdkImported) || f.pqDependency || f.pqSource || (!f.jsManifest && !f.legacySdk) then full else partialMatch

def pqRules (f : PQFacts) : List Signal :=
  [ownerRule f, wireRule f, signatureRule f, budgetRule f, sdkRule f]

theorem rejection_overrides_safe (f : PQFacts) (h : f.reject = true) :
    ownerRule f = absent := by simp [ownerRule, h]

theorem legacy_calls_prevent_full (f : PQFacts) (h : f.legacyCall = true) :
    sdkRule f ≠ full := by
  simp only [sdkRule, h, ite_true]
  split <;> decide

theorem pure_non_js_passes_sdk (f : PQFacts)
    (hcall : f.legacyCall = false) (hjs : f.jsManifest = false) (hleg : f.legacySdk = false) :
    sdkRule f = full := by
  simp [sdkRule, hcall, hjs, hleg]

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

-- Each theorem applied to concrete values. `by decide` proves every condition, so no theorem can
-- hold only because its conditions are impossible. The named rows are from December 25, 2026.
-- tests/test_lean_proofs.py requires an example for every theorem.

-- solana-foundation/explorer: three checks passed and two were partial, four of four V2 tests, 12 KiB passed, no PQ runtime yet.
example : total .full .full .partialMatch .full .partialMatch = 80 ∧
    runtimeStatus 4 4 0 = .passed ∧ kib12Passed 3 3 false = true ∧
    publishedScore .passed false true false false false 80 = 70 := by decide
-- apfitzge/agave: four checks passed and one was partial, four of four V2 tests, capped at 8 KiB.
example : total .full .partialMatch .full .full .full = 90 ∧
    runtimeStatus 4 4 0 = .passed ∧ kib12Passed 3 3 true = false ∧
    publishedScore .passed false false false false false 90 = 65 := by decide
example : points .full = 20 ∧ points .full ≤ 20 := ⟨by decide, points_bound .full⟩
example : total .full .full .full .full .partialMatch ≤ 100 := score_bound ..
example : 4 ≤ (List.replicate 4 FixtureResult.exact).length ∧
    (List.replicate 4 FixtureResult.exact).count .exact =
      (List.replicate 4 FixtureResult.exact).length ∧ 0 = 0 :=
  credit_requires_full_suite (List.replicate 4 .exact) 4 4 0 (by decide) (by decide)

-- anza-xyz/agave: a source score of 80 (40 source points), but it read none of the four transactions.
example : publishedScore .failed false false false false false 80 = 30 ∧
    publishedScore .failed false false false false false 80 ≤ 30 :=
  ⟨by decide, failed_read_ceiling false false false false 80⟩
-- LiteSVM/litesvm: source score 90 (45 source points), but its library read none of the four.
example : publishedScore .untested true false false false false 90 = 30 ∧
    publishedScore .untested true false false false false 90 ≤ 30 :=
  ⟨by decide, unread_library_ceiling .untested false false false 90⟩
example : publishedScore .untested false true true false false 100 = 50 ∧
    publishedScore .untested false true true false false 100 ≤ 50 :=
  ⟨by decide, without_runtime_pass .untested false true true false 100 (by decide) (by decide)⟩
example : publishedScore .passed false false true false false 100 = 90 ∧
    publishedScore .passed false false true false false 100 ≤ 90 :=
  ⟨by decide, without_kib12 .passed false false true false 100 (by decide) rfl⟩
example : publishedScore .passed false true false false false 100 = 80 ∧
    publishedScore .passed false true false false false 100 ≤ 80 :=
  ⟨by decide, without_pq_runtime .passed false true false false 100 (by decide) rfl⟩
example : publishedScore .passed false true true false false 100 = 100 :=
  (perfect_requires_quantum_ready .passed false true true false 100 (by decide)).mpr (by decide)

-- Track 2 (source-only programs, IDLs & frameworks):
-- solana-program/ed25519: 80 raw source points, but crypto_assumptions FAIL caps score at 60.
example : publishedScore .untested false false false true true 80 = 60 ∧
    publishedScore .untested false false false true true 80 ≤ 60 :=
  ⟨by decide, source_only_breakage_fail_ceiling .untested false false false 80⟩
-- solana-program/pq-key-registry & blueshift-gg/solana-falcon512: 5/5 PASS -> 100/100 PQ-native source.
example : publishedScore .untested false false false true false 100 = 100 :=
  (source_only_perfect_requires_all_checks .untested false false false false 100 (by decide)).mpr (by decide)
-- Source-only helper checks: full source points, zero runtime/kib12/pqRuntime points, breakage checks.
example : sourcePoints true 90 = 90 ∧ sourcePoints false 90 = 45 ∧
    runtimePoints true .passed = 0 ∧ kib12Points true .passed true = 0 ∧
    pqRuntimePoints true .passed true = 0 ∧
    hasBreakageFail .absent .full .full = true ∧
    hasBreakageFail .full .absent .full = true ∧
    hasBreakageFail .full .full .absent = true ∧
    hasBreakageFail .partialMatch .partialMatch .partialMatch = false := by decide

-- The conditions are needed. Without them these conclusions are false.
example : runtimeStatus 1 1 0 = .passed ∧ matchesEvidence [.exact] 1 1 0 = false := by decide
example : publishedScore .untested false false false false false 200 = 100 := by decide
example : publishedScore .passed false true false false false 80 > 50 := by decide
example : kib12Passed 0 0 false = false ∧ kib12Passed 3 2 false = false ∧
    kib12Passed 3 3 true = false ∧ kib12Passed 3 3 false = true := by decide
example : pqRuntimePassed 0 0 = false ∧ pqRuntimePassed 2 1 = false ∧
    pqRuntimePassed 2 2 = true := by decide
example : 4 ≤ (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).length ∧
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).count .positivePassed +
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).count .negativeRejected =
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).length ∧
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).count .positivePassed > 0 ∧
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).count .negativeRejected > 0 ∧
    (List.replicate 3 PqVectorResult.positivePassed ++
      List.replicate 3 PqVectorResult.negativeRejected).count .failed = 0 :=
  pq_credit_requires_full_suite
    (List.replicate 3 .positivePassed ++ List.replicate 3 .negativeRejected) 6 6 (by decide) (by decide)
example : pqRuntimePassed 2 2 = true ∧
    matchesPqEvidence [.positivePassed, .negativeRejected] 2 2 = false := by decide
example : matchesPqEvidence [] 0 0 = true ∧
    matchesPqEvidence (List.replicate 3 .positivePassed ++ List.replicate 3 .negativeRejected) 6 6 = true ∧
    matchesPqEvidence [.positivePassed, .positivePassed, .negativeRejected, .failed] 4 3 = true ∧
    matchesPqEvidence [.positivePassed, .positivePassed, .negativeRejected, .failed] 4 4 = false ∧
    matchesPqEvidence (List.replicate 4 .positivePassed) 4 4 = false ∧
    matchesPqEvidence (List.replicate 4 .negativeRejected) 4 4 = false ∧
    matchesPqEvidence (List.replicate 2 .positivePassed ++ List.replicate 2 .negativeRejected) 5 4 = false := by
  decide

-- A repository in which the matcher found nothing, changed one input at a time below.
def nothingFound : PQFacts :=
  { validator := false, reject := false, unsafeAta := false, safeAta := false,
    sizeSupport := false, hardCap := false, v1Only := false, partialSelector := false,
    newerCap := false,
    pqSource := false, pqDependency := false, legacyCrypto := false, fixedSignature := false,
    abstractSigner := false, header := false, directBudget := 0, optionalBudget := 0,
    modernSdk := false, sdkImported := false, legacyCall := false, legacySdk := false, jsManifest := false }

example : ownerRule { nothingFound with reject := true, safeAta := true } = absent :=
  rejection_overrides_safe _ (by decide)
example : ownerRule nothingFound = full ∧
    ownerRule { nothingFound with unsafeAta := true, safeAta := true } = partialMatch ∧
    ownerRule { nothingFound with unsafeAta := true } = absent ∧
    ownerRule { nothingFound with unsafeAta := true, validator := true } = absent := by decide
example : wireRule { nothingFound with hardCap := true, sizeSupport := true } ≠ full :=
  unresolved_cap_no_full_credit _ (by decide)
example : wireRule nothingFound = full ∧ wireRule { nothingFound with hardCap := true } = absent ∧
    wireRule { nothingFound with hardCap := true, sizeSupport := true } = partialMatch ∧
    wireRule { nothingFound with v1Only := true } = partialMatch ∧
    wireRule { nothingFound with partialSelector := true } = partialMatch ∧
    wireRule { nothingFound with newerCap := true } = partialMatch ∧
    wireRule { nothingFound with newerCap := true, hardCap := true } = absent := by decide
example : (({ nothingFound with pqSource := true }).pqSource = true ∨
      ({ nothingFound with pqSource := true }).pqDependency = true) ∧
      ({ nothingFound with pqSource := true }).fixedSignature = false :=
  full_crypto_requires_pq_without_fixed_sig { nothingFound with pqSource := true } (by decide)
example : signatureRule nothingFound = partialMatch ∧
    signatureRule { nothingFound with legacyCrypto := true } = absent ∧
    signatureRule { nothingFound with legacyCrypto := true, abstractSigner := true } = partialMatch ∧
    signatureRule { nothingFound with
      legacyCrypto := true, abstractSigner := true, fixedSignature := true } = absent ∧
    signatureRule { nothingFound with legacyCrypto := true, validator := true } = partialMatch ∧
    signatureRule { nothingFound with legacyCrypto := true, pqSource := true } = full ∧
    signatureRule { nothingFound with legacyCrypto := true, pqDependency := true } = full ∧
    signatureRule { nothingFound with pqSource := true, fixedSignature := true } = partialMatch ∧
    signatureRule { nothingFound with pqDependency := true, fixedSignature := true } = partialMatch := by
  decide
example : budgetRule nothingFound = full ∧
    budgetRule { nothingFound with directBudget := 2, optionalBudget := 2 } = partialMatch ∧
    budgetRule { nothingFound with directBudget := 3, optionalBudget := 3 } = absent ∧
    budgetRule { nothingFound with directBudget := 2, optionalBudget := 1 } = absent ∧
    budgetRule { nothingFound with directBudget := 3, validator := true } = partialMatch ∧
    budgetRule { nothingFound with directBudget := 3, header := true } = full := by decide
example : sdkRule { nothingFound with legacyCall := true, modernSdk := true, sdkImported := true } ≠ full :=
  legacy_calls_prevent_full _ (by decide)
example : sdkRule nothingFound = full :=
  pure_non_js_passes_sdk nothingFound rfl rfl rfl
example : sdkRule { nothingFound with modernSdk := true, sdkImported := true, jsManifest := true } = full ∧
    sdkRule { nothingFound with modernSdk := true, jsManifest := true } = partialMatch ∧
    sdkRule { nothingFound with sdkImported := true, jsManifest := true } = partialMatch ∧
    sdkRule { nothingFound with jsManifest := true } = partialMatch ∧
    sdkRule { nothingFound with legacySdk := true } = partialMatch ∧
    sdkRule { nothingFound with
      legacyCall := true, legacySdk := true, modernSdk := true, sdkImported := true } = partialMatch ∧
    sdkRule { nothingFound with legacyCall := true, legacySdk := true, modernSdk := true } = absent ∧
    sdkRule nothingFound = full ∧
    sdkRule { nothingFound with pqSource := true, jsManifest := true } = full ∧
    sdkRule { nothingFound with pqDependency := true, jsManifest := true } = full ∧
    sdkRule { nothingFound with legacyCall := true } = partialMatch ∧
    sdkRule { nothingFound with legacyCall := true, jsManifest := true } = absent ∧
    sdkRule { nothingFound with legacyCall := true, legacySdk := true } = absent := by decide

-- A price and a limit in the same block get full credit. In two blocks they don't.
example : ∃ s ∈ [[Hit.price], [.price, .limit]], (s.contains .price && s.contains .limit) = true :=
  full_requires_one_scope _ _ (fun s => s.contains .price) (by decide)
example : constellationRules [[.price, .limit], [.estimate, .adjusted_limit],
      [.expiry, .retry, .send], [.proposers], [.bundle, .confirm]] =
    [full, full, full, full, full] := by decide
example : constellationRules [[.price], [.limit], [.estimate], [.expiry], [.retry, .send],
      [.fanout], [.bundle], [.confirm]] =
    [partialMatch, partialMatch, partialMatch, partialMatch, partialMatch] := by decide
example : constellationRules [[.retry], [.send], [.confirm], [.adjusted_limit]] =
    [absent, absent, absent, absent, absent] := by decide
example : constellationRules [[.retry, .send]] =
    [absent, absent, partialMatch, absent, absent] := by decide

-- The recorded counts have to match the recorded results.
example : matchesEvidence (List.replicate 4 .unreadable) 4 0 4 = true ∧
    matchesEvidence (List.replicate 4 .partialRead) 4 0 4 = false ∧
    matchesEvidence (List.replicate 4 .exact) 5 4 0 = false := by decide

-- Grades on both sides of each limit.
example : [80, 79, 50, 49, 25, 24].map (grade false false) =
    [.broad, .moderate, .moderate, .limited, .limited, .minimal] := by decide
example : [80, 79, 50, 49, 1, 0].map (grade true false) =
    [.broad, .moderate, .moderate, .limited, .limited, .unobserved] := by decide
example : grade false true 50 = .source ∧ maxScore true = 100 ∧ maxScore false = 100 := by decide
example : runtimeStatus 0 0 0 = .untested ∧ runtimeStatus 4 0 4 = .failed ∧
    runtimeStatus 4 1 3 = .incomplete ∧ runtimeStatus 4 0 0 = .incomplete := by decide
example : libraryUnread 4 0 = true ∧ libraryUnread 3 0 = false ∧ libraryUnread 4 1 = false := by
  decide
