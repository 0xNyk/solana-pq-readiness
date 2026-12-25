import Lean.Data.Json

-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

namespace SolanaPQ

private def hasPqName (name : String) : Bool :=
  let lower := name.toLower
  lower.contains "mldsa" || lower.contains "ml-dsa" || lower.contains "fips204"

private def startsV1 (version : String) : Bool :=
  version.startsWith "1."

private def hasMajor (digits : List Char) (version : String) : Bool :=
  let chars := version.toList
  let rec go : List Char → Bool
    | [] => false
    | first :: second :: third :: rest =>
      -- The 2 in `1.2.0` is no major version.
      let insideVersion := first.isDigit || first == '.'
      let modern := digits.contains second
      if !insideVersion && modern && third == '.' then true
      else go (second :: third :: rest)
    | _ => false
  go (' ' :: chars)

private def dependencyFlagsFromEntries
    (entries : List (String × Lean.Json)) : Bool × Bool × Bool :=
  entries.foldl (fun (legacy, modern, pq) (name, value) =>
    let version := match value with | .str text => text | _ => ""
    let web := name == "@solana/web3.js"
    let newer := web && (hasMajor ['2','3','4'] version || version.contains "experimental")
    let legacy := legacy || (web && !newer &&
      (hasMajor ['1'] version || version == "*" || version == "latest"))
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
