import Lean.Data.Json

-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

namespace SolanaPQ

private def hasPqName (name : String) : Bool :=
  let lower := name.toLower
  lower.contains "mldsa" || lower.contains "ml-dsa" || lower.contains "fips204"

private def startsV1 (version : String) : Bool :=
  version.startsWith "1."

private structure Semver where
  major : Nat
  minor : Option Nat
  patch : Option Nat
  hasPre : Bool

private abbrev VerTuple := Nat × Nat × Nat × Nat
private abbrev Bound := VerTuple × Bool

private def verLt (a b : VerTuple) : Bool :=
  if a.1 != b.1 then a.1 < b.1
  else if a.2.1 != b.2.1 then a.2.1 < b.2.1
  else if a.2.2.1 != b.2.2.1 then a.2.2.1 < b.2.2.1
  else a.2.2.2 < b.2.2.2

private def trimChars (cs : List Char) : List Char :=
  (cs.dropWhile Char.isWhitespace).reverse.dropWhile Char.isWhitespace |>.reverse

private def parseAsciiNat (s : String) : Option Nat :=
  let cs := s.toList
  if cs.isEmpty || cs.length > 18 || !cs.all (fun c => '0' ≤ c && c ≤ '9') then none
  else cs.foldl (fun acc c => some (acc.getD 0 * 10 + (c.toNat - '0'.toNat))) (some 0)

private def isWildcard (s : String) : Bool :=
  s == "x" || s == "X" || s == "*"

private def parseSemver (token : String) : Option Semver := do
  let cs := match token.toList with
    | 'v' :: rest | 'V' :: rest => rest
    | other => other
  let noBuild := (String.ofList cs).splitOn "+" |>.headD ""
  let preParts := noBuild.splitOn "-"
  let hasPre := preParts.length > 1
  let core := preParts.headD ""
  let parts := core.splitOn "."
  if parts.isEmpty || parts.length > 3 || parts.any String.isEmpty then none
  let major ← parseAsciiNat (parts[0]!)
  let minor ←
    if h : 1 < parts.length then
      let s := parts[1]
      if isWildcard s then pure none else (parseAsciiNat s).map some
    else pure none
  let patch ←
    if h : 2 < parts.length then
      let s := parts[2]
      if isWildcard s then pure none
      else
        let p ← parseAsciiNat s
        pure (if minor.isNone then none else some p)
    else pure none
  pure { major, minor, patch, hasPre }

private def splitWords (cs : List Char) : List String :=
  let rec go (rest cur : List Char) (acc : List String) : List String :=
    match rest with
    | [] =>
      let acc := if cur.isEmpty then acc else String.ofList cur.reverse :: acc
      acc.reverse
    | c :: xs =>
      if c.isWhitespace then
        let acc := if cur.isEmpty then acc else String.ofList cur.reverse :: acc
        go xs [] acc
      else go xs (c :: cur) acc
  go cs [] []

private def isOpChar (c : Char) : Bool :=
  c == '<' || c == '>' || c == '=' || c == '^' || c == '~'

private def stripAliasPrefix (cs : List Char) : List Char :=
  let s := String.ofList cs
  if s.startsWith "npm:" then
    let rec lastAt (idx : Nat) (found : Option Nat) : List Char → Option Nat
      | [] => found
      | c :: xs => lastAt (idx + 1) (if c == '@' then some idx else found) xs
    match lastAt 0 none cs with
    | some pos => if pos > 4 then trimChars (cs.drop (pos + 1)) else cs
    | none => cs
  else if s.startsWith "workspace:" then
    trimChars (cs.drop 10)
  else cs

private def scanComparators (cs : List Char) : Option (List (String × String)) := Id.run do
  let arr := cs.toArray
  let mut i := 0
  let mut out : Array (String × String) := #[]
  while i < arr.size do
    while i < arr.size && (arr[i]!.isWhitespace || arr[i]! == ',') do
      i := i + 1
    if i >= arr.size then break
    let mut op := ""
    if i + 1 < arr.size && (arr[i]! == '<' || arr[i]! == '>') && arr[i + 1]! == '=' then
      op := String.ofList [arr[i]!, '=']
      i := i + 2
    else if isOpChar arr[i]! then
      op := arr[i]!.toString
      i := i + 1
    while i < arr.size && arr[i]!.isWhitespace do
      i := i + 1
    let start := i
    while i < arr.size && !arr[i]!.isWhitespace && arr[i]! != ',' && !isOpChar arr[i]! do
      i := i + 1
    if i == start then return none
    out := out.push (op, String.ofList (arr.extract start i).toList)
  if out.isEmpty then none else some out.toList

private def branchComparators (branch : String) : Option (List (String × String)) :=
  let cs := stripAliasPrefix (trimChars branch.toList)
  if cs.isEmpty then none
  else
    match splitWords cs with
    | [left, "-", right] => some [(">=", left), ("<=", right)]
    | _ => scanComparators cs

private def comparatorBounds (op : String) (v : Semver) : Option Bound × Option Bound :=
  let m0 := v.minor.getD 0
  let p0 := v.patch.getD 0
  let rel := if v.hasPre then 0 else 1
  if op == "" || op == "=" then
    match v.minor, v.patch with
    | none, _ => (some ((v.major, 0, 0, 1), true), some ((v.major + 1, 0, 0, 0), false))
    | some m, none => (some ((v.major, m, 0, 1), true), some ((v.major, m + 1, 0, 0), false))
    | some m, some p =>
      let t := (v.major, m, p, rel)
      (some (t, true), some (t, true))
  else if op == ">=" then
    (some ((v.major, m0, p0, rel), true), none)
  else if op == ">" then
    match v.minor, v.patch with
    | none, _ => (some ((v.major + 1, 0, 0, 1), true), none)
    | some m, none => (some ((v.major, m + 1, 0, 1), true), none)
    | some m, some p => (some ((v.major, m, p, rel), false), none)
  else if op == "<" then
    match v.minor, v.patch with
    | some m, some p => (none, some ((v.major, m, p, rel), false))
    | _, _ => (none, some ((v.major, m0, p0, 0), false))
  else if op == "<=" then
    match v.minor, v.patch with
    | none, _ => (none, some ((v.major + 1, 0, 0, 0), false))
    | some m, none => (none, some ((v.major, m + 1, 0, 0), false))
    | some m, some p => (none, some ((v.major, m, p, rel), true))
  else if op == "^" then
    let low := some ((v.major, m0, p0, rel), true)
    let high :=
      if v.major > 0 then some ((v.major + 1, 0, 0, 0), false)
      else match v.minor, v.patch with
      | some m, _ =>
        if m > 0 then some ((0, m + 1, 0, 0), false)
        else match v.patch with
        | some p => some ((0, 0, p + 1, 0), false)
        | none => some ((0, 1, 0, 0), false)
      | none, _ => some ((1, 0, 0, 0), false)
    (low, high)
  else
    -- "~"
    let low := some ((v.major, m0, p0, rel), true)
    let high := match v.minor with
      | none => some ((v.major + 1, 0, 0, 0), false)
      | some m => some ((v.major, m + 1, 0, 0), false)
    (low, high)

private def maxLow (a b : Option Bound) : Option Bound :=
  match a, b with
  | none, x | x, none => x
  | some (va, ia), some (vb, ib) =>
    if verLt vb va then some (va, ia)
    else if verLt va vb then some (vb, ib)
    else some (va, ia && ib)

private def minHigh (a b : Option Bound) : Option Bound :=
  match a, b with
  | none, x | x, none => x
  | some (va, ia), some (vb, ib) =>
    if verLt va vb then some (va, ia)
    else if verLt vb va then some (vb, ib)
    else some (va, ia && ib)

private def boundsNonEmpty (low high : Option Bound) : Bool :=
  match low, high with
  | some (vl, il), some (vh, ih) =>
    verLt vl vh || (vl == vh && il && ih)
  | _, _ => true

private def branchAllowsWeb3 (branch : String) (targetMajor : Nat) : Bool :=
  match branchComparators branch with
  | none => false
  | some comps =>
    match comps.mapM (fun (op, raw) => (parseSemver raw).map (fun v => (op, v))) with
    | none => false
    | some parsed =>
      let bounds := parsed.map (fun (op, v) => comparatorBounds op v)
      let explicitlyV2 := (parsed.zip bounds).any (fun ((_, v), (cLo, _)) =>
        v.major ≥ 2 || match cLo with | some (t, _) => t.1 ≥ 2 | none => false)
      if targetMajor ≥ 2 && !explicitlyV2 then false
      else
        let hasTargetPre := parsed.any (fun (op, v) => v.major == targetMajor && v.hasPre && op != "<")
        let initLow : Option Bound := some ((targetMajor, 0, 0, if hasTargetPre then 0 else 1), true)
        let initHigh : Option Bound := if targetMajor ≥ 2 then none else some ((2, 0, 0, 0), false)
        let (low, high) := bounds.foldl (fun (lo, hi) (cLo, cHi) =>
          (maxLow lo cLo, minHigh hi cHi)
        ) (initLow, initHigh)
        boundsNonEmpty low high

private def web3AllowsV2 (version : String) : Bool :=
  version.contains "experimental" ||
    (version.splitOn "||").any (fun b => branchAllowsWeb3 b 2)

private def web3AllowsV1 (version : String) : Bool :=
  version == "*" || version == "latest" ||
    (version.splitOn "||").any (fun b => branchAllowsWeb3 b 1)

#guard !web3AllowsV2 ">=1.90.0 <2.0.0" && web3AllowsV1 ">=1.90.0 <2.0.0"
#guard !web3AllowsV2 ">= 1.90.0 < 2.0.0" && web3AllowsV1 ">= 1.90.0 < 2.0.0"
#guard !web3AllowsV2 "1.90.0 - 1.98.0" && web3AllowsV1 "1.90.0 - 1.98.0"
#guard !web3AllowsV2 "<2.0.0" && web3AllowsV1 "<2.0.0"
#guard !web3AllowsV2 ">=1.78.0" && web3AllowsV1 ">=1.78.0"
#guard web3AllowsV2 ">=1.90.0 <=2.0.0" && web3AllowsV2 ">=1.90.0 <2.1.0"
#guard web3AllowsV2 "1.90.0 - 2.0.0" && web3AllowsV2 "1.x || 2.x"
#guard web3AllowsV2 ">=1.90.0 <2.0.0 || >=2.0.0 <3.0.0" && web3AllowsV2 "^3.2.1"
#guard web3AllowsV2 ">=2.0.0-alpha.1 <2.0.0" && !web3AllowsV2 ">=1.90.0 <2.0.0-0"
#guard web3AllowsV2 ">1" && web3AllowsV2 ">1.x" && !web3AllowsV2 ">1.99.0" && web3AllowsV1 ">1.99.0"
#guard !web3AllowsV2 "2.x.garbage" && !web3AllowsV1 "2.x.garbage"
#guard !web3AllowsV2 "1234567890123456789.0.0" && !web3AllowsV1 "1234567890123456789.0.0"

private def dependencyFlagsFromEntries
    (entries : List (String × Lean.Json)) : Bool × Bool × Bool :=
  entries.foldl (fun (legacy, modern, pq) (name, value) =>
    let version := match value with | .str text => text | _ => ""
    let web := name == "@solana/web3.js"
    let newer := web && web3AllowsV2 version
    let legacy := legacy || (web && !newer && web3AllowsV1 version)
    let modern := modern || name == "@solana/kit" || newer
    (legacy, modern, pq || hasPqName name)
  ) (false, false, false)

private def packageFlags (raw : String) : Except String (Bool × Bool × Bool) := do
  let value ← Lean.Json.parse raw
  let object ← value.getObj?
  let ownName := match object.get? "name" with
    | some (.str value) => value
    | _ => ""
  let ownVersion := match object.get? "version" with
    | some (.str value) => value
    | _ => ""
  let base := (
    ownName == "@solana/web3.js" && startsV1 ownVersion,
    ownName == "@solana/kit",
    false
  )
  let sections := ["dependencies", "peerDependencies", "devDependencies"]
  pure <| sections.foldl (fun flags dependencySection =>
    match object.get? dependencySection with
    | some (.obj dependencies) =>
      let (legacy, modern, pq) := dependencyFlagsFromEntries dependencies.toList
      (flags.1 || legacy, flags.2.1 || modern, flags.2.2 || pq)
    | _ => flags
  ) base

private def cargoFlags (raw : String) : Bool × Bool × Bool :=
  -- The Python scanner intentionally treats Cargo.toml as text: a dependency
  -- name may occur in a workspace dependency table, an inline table, or a
  -- target-specific section. Retain the same conservative scope here.
  let code := String.intercalate "\n" ((raw.splitOn "\n").map fun line =>
    ((line.splitOn "#").headD "").toLower)
  (false, false, hasPqName code || code.contains "ml_dsa" ||
    code.contains "pqcrypto" || code.contains "pq-tx" || code.contains "pq_tx" || code.contains "pqtx")

/-- Independently derive the three manifest flags used by `audit.py`.

Malformed JSON is an error. This deliberately differs from the old scanner's
silent exception path, which could accidentally turn a malformed dependency
manifest into a clean result. Cargo TOML is scanned as text because the source
scanner accepts dependency declarations in every Cargo table. -/
def dependencyFlags (name raw : String) : Except String (Bool × Bool × Bool) :=
  if name == "package.json" then packageFlags raw
  else if name == "Cargo.toml" then pure (cargoFlags raw)
  else throw s!"unsupported manifest: {name}"

end SolanaPQ
