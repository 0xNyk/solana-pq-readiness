import Scopes

-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

namespace PQ

def signerName (s : String) : Bool :=
  ["TransactionSigner", "KeypairSigner", "MessageSigner", "WalletAdapter", "Signer"].contains s

def pqName (s : String) : Bool :=
  ["ml_dsa", "mldsa", "ML_DSA", "MLDSA", "MlDsa", "fips204", "post_quantum",
   "PostQuantum", "pq_tx"].contains s ||
  (s.contains "44" || s.contains "65" || s.contains "87") &&
    ["ml_dsa", "mldsa", "ML_DSA", "MLDSA", "MlDsa", "mlDsa"].any (fun stem =>
      ["44", "65", "87"].any (fun size =>
        s.contains (stem ++ size) || s.contains (stem ++ "_" ++ size)))

def budgetCall : List String → Bool
  | "ComputeBudgetProgram" :: "." :: method :: "(" :: rest =>
    method == "setComputeUnitPrice" || method == "setComputeUnitLimit" || budgetCall rest
  | "ComputeBudgetInstruction" :: ":" :: ":" :: method :: "(" :: rest =>
    method == "set_compute_unit_price" || method == "set_compute_unit_limit" || budgetCall rest
  | "getSetComputeUnitPriceInstruction" :: "(" :: _
  | "getSetComputeUnitLimitInstruction" :: "(" :: _ => true
  | _ :: xs => budgetCall xs
  | [] => false

def optionalContext : List String → Bool
  | "if" :: "(" :: _ | "Some" :: "(" :: _ => true
  | _ :: xs => optionalContext xs
  | [] => false

-- The scanner counts matching lines, capped at five per repository.
def extract (code : String) : Bool × Bool × Nat × Nat := Id.run do
  let mut signer := false
  let mut pq := false
  let mut direct := 0
  let mut optional := 0
  let lines := (code.splitOn "\n").toArray
  for i in [:lines.size] do
    let line := lines[i]!
    if !signer && (line.contains "Signer" || line.contains "WalletAdapter") then
      signer := (SolPQ.tokenize line).any signerName
    if !pq && ["dsa", "Dsa", "DSA", "fips204", "post_quantum", "PostQuantum", "pq_tx"].any (line.contains ·) then
      pq := (SolPQ.tokenize line).any pqName
    if line.contains "Compute" && budgetCall (SolPQ.tokenize line) then
      direct := min 5 (direct + 1)
      let context := String.intercalate " " (lines.extract (i-3) (i+2)).toList
      if context.contains "priorityFee" || context.contains "computeUnitPrice" ||
         context.contains "microLamports" || optionalContext (SolPQ.tokenize context) then
        optional := min 5 (optional + 1)
  return (signer, pq, direct, optional)

example : budgetCall ["ComputeBudgetProgram", ".", "setComputeUnitLimit", "("] = true := by decide
example : budgetCall ["other", ".", "setComputeUnitLimit", "("] = false := by decide

end PQ
