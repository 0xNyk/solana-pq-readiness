import Std

-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

namespace SolPQ

/-- The token stream used by the Constellation matcher. Comments, string literals,
    quoted RPC method names, and Rust test blocks are removed by the caller. -/
def tokenChars (c : Char) : Bool := c.isAlphanum || c = '_'

/-- Linear, tail-recursive tokenization. Member access uses `.` as a separator
    so `rpc.getSignatureStatuses` and `result.unitsConsumed` are both found. -/
def tokenizeAux : List Char → List Char → List String → List String
  | [], current, out =>
    let out := if current.isEmpty then out else String.ofList current.reverse :: out
    out.reverse
  | c :: rest, current, out =>
    if tokenChars c then
      tokenizeAux rest (c :: current) out
    else
      let out := if current.isEmpty then out else String.ofList current.reverse :: out
      if !c.isWhitespace then
        tokenizeAux rest [] (c.toString :: out)
      else
        tokenizeAux rest [] out

def tokenize (code : String) : List String := tokenizeAux code.toList [] []

def member (names : List String) (token : String) : Bool := names.contains token

def nextIsCall : List String → Bool
  | "(" :: _ => true
  | _ => false

def argument (fields : List String) : List String → String
  | "(" :: "{" :: field :: ":" :: value :: next :: _ =>
    if fields.contains field && (next == "," || next == "}") then value else ""
  | "(" :: value :: next :: _ =>
    if next == "," || next == ")" then value else ""
  | _ => ""

def zeroArgument (tail : List String) : Bool :=
  ["0", "0n", "0u32", "0u64"].contains (argument ["units", "microLamports"] tail)

def placeholderArgument (tail : List String) : Bool :=
  zeroArgument tail || ["1", "1n", "1u32"].contains (argument ["units"] tail)

def enabledRetry : List String → Bool
  | "Some" :: "(" :: x :: _ | x :: _ =>
    !["0", "0n", "None", "undefined", "null", "number"].contains x
  | [] => false

def nonzeroRetryAux : Nat → List String → Bool
  | _, [] => false
  | depth, ")" :: xs => if depth == 1 then false else nonzeroRetryAux (depth - 1) xs
  | depth, "(" :: xs => nonzeroRetryAux (depth + 1) xs
  | _, "maxRetries" :: ":" :: xs | _, "max_retries" :: ":" :: xs => enabledRetry xs
  | depth, _ :: xs => nonzeroRetryAux depth xs

/-- A bare method declaration has the same initial tokens as a call. Once its
    parentheses close, TypeScript follows with `:` or `{`; executable calls do
    not. -/
def declarationTail : Nat → List String → Bool
  | _, [] => false
  | depth, "(" :: xs => declarationTail (depth + 1) xs
  | depth, ")" :: "{" :: _ => depth = 1
  | depth, ")" :: ":" :: _ => depth = 1
  | depth, ")" :: xs => if depth = 1 then false else declarationTail (depth - 1) xs
  | depth, _ :: xs => declarationTail depth xs

def declarationCall (tail : List String) : Bool := declarationTail 0 tail

inductive Signal where
  | price | limit | estimate | adjusted_limit | expiry | retry | send
  | fanout | proposers | bundle | confirm
  deriving DecidableEq, Repr

namespace Signal

def text : Signal → String
  | .price => "price"
  | .limit => "limit"
  | .estimate => "estimate"
  | .adjusted_limit => "adjusted_limit"
  | .expiry => "expiry"
  | .retry => "retry"
  | .send => "send"
  | .fanout => "fanout"
  | .proposers => "proposers"
  | .bundle => "bundle"
  | .confirm => "confirm"

instance : Ord Signal where
  compare a b := compare a.text b.text
end Signal

abbrev Scope := List Signal
abbrev Scopes := List Scope

def priceNames : List String := [
  "setComputeUnitPrice", "setPriorityFeeLamports", "setTransactionMessageComputeUnitPrice",
  "setTransactionMessagePriorityFeeLamports", "set_compute_unit_price",
  "getSetComputeUnitPriceInstruction"
]
def limitNames : List String := [
  "setComputeUnitLimit", "setTransactionMessageComputeUnitLimit",
  "set_compute_unit_limit", "getSetComputeUnitLimitInstruction",
  "simulate_and_update_compute_unit_limit"
]
def estimateNames : List String := [
  "estimateComputeUnits", "estimateComputeUnit", "estimateComputeBudgetLimit", "estimate_compute_units",
  "estimateComputeUnitLimit", "estimateComputeUnitLimitFactory",
  "getComputeUnitEstimate", "getComputeUnitEstimateForTransactionMessageFactory",
  "simulate_and_update_compute_unit_limit"
]
def expiryNames : List String := [
  "lastValidBlockHeight", "last_valid_block_height", "isBlockhashValid",
  "is_blockhash_valid", "assertTransactionWithinBlockheightLimit",
  "waitForBlockHeightExceedence"
]
def sendNames : List String := [
  "sendTransaction", "sendAndConfirmTransaction", "sendRawTransaction",
  "sendAndConfirmRawTransaction", "sendAndConfirmEncodedTransaction", "sendAndConfirmVersionedTransaction", "send_and_confirm_transaction_with_config", "sendEncodedTransaction", "sendVersionedTransaction", "send_transaction",
  "send_and_confirm_transaction", "send_transaction_with_config",
  "send_and_confirm_transactions_in_parallel",
  "send_and_confirm_transaction_with_spinner", "send_and_confirm_transaction_with_spinner_and_commitment",
  "send_and_confirm_transaction_with_spinner_and_config",
  "signAndSendTransaction", "signAndSendTransactions"
]
def retryNames : List String := ["resendTransaction", "retrySendTransaction", "resend_transactions", "retry_transactions"]
def fanoutNames : List String := ["unique_leader_tpu_sockets", "leader_send_fanout", "send_to_leaders", "sendTransactionToLeaders", "get_leader_sockets"]
def proposerNames : List String := ["sendTransactionToProposers", "sendRawTransactionToProposers", "send_transaction_to_proposers", "broadcastToProposers", "broadcast_to_proposers"]
def bundleNames : List String := ["getBundleStatuses", "getInflightBundleStatuses", "subscribeBundleResults", "onBundleResult", "simulateBundle", "get_bundle_statuses", "simulate_bundle"]
def confirmNames : List String := ["getSignatureStatuses", "confirmTransaction", "get_signature_statuses", "confirm_transaction"]

def insertSignal (scope : Scope) (signal : Signal) : Scope :=
  if scope.contains signal then scope else scope ++ [signal]

def replaceHead (scopes : Scopes) (signal : Signal) : Scopes :=
  match scopes with
  | [] => [[signal]]
  | scope :: rest => insertSignal scope signal :: rest

def current (scopes : Scopes) : Scope := scopes.headD []

def signalOrder : List Signal := [
  .adjusted_limit, .bundle, .confirm, .estimate, .expiry, .fanout, .limit,
  .price, .proposers, .retry, .send
]

def renderScope (scope : Scope) : List String :=
  (signalOrder.filter (fun signal => scope.contains signal)).map Signal.text

/-- `x.unitsConsumed = 1` stores a value. `==` and `=>` still read it. -/
def assigned : List String → Bool
  | "=" :: next :: _ => next != "=" && next != ">"
  | _ => false

def callSignal (rust : Bool) (previous name : String) (tail : List String) : List Signal :=
  if name == "unitsConsumed" || name == "units_consumed" then
    if previous == "." && !assigned tail then [.estimate] else []
  else if name == "lastValidBlockHeight" || name == "last_valid_block_height" then
    if previous == "." || [",", "}"].contains (tail.headD "") then [.expiry] else []
  else if !nextIsCall tail || ["function", "static", "fn"].contains previous then []
  else if !rust && previous != "." && declarationCall tail then []
  else
  if member priceNames name then
    if zeroArgument tail then [] else [.price]
  else if member limitNames name then
    if placeholderArgument tail then [] else if name = "simulate_and_update_compute_unit_limit" then [.limit, .estimate, .adjusted_limit] else [.limit]
  else if (member estimateNames name) then [.estimate]
  else if member expiryNames name then [.expiry]
  else if member retryNames name then [.retry]
  else if member fanoutNames name then [.fanout]
  else if member proposerNames name then [.proposers]
  else if member bundleNames name then [.bundle]
  else if member sendNames name then
    if nonzeroRetryAux 0 tail then [.send, .retry] else [.send]
  else if member confirmNames name then [.confirm]
  else []

/-- Pure independent extraction of the source signals used by the Constellation
    rubric. The `rust` argument is retained for the stable public interface.
    Rust test blocks are removed before invoking this function. -/
def extractScopes (code : String) (rust : Bool) : List (List String) :=
  let rec go : List String → String → Scopes → Scopes → Scopes
    | [], _, stack, closed => stack.reverse ++ closed
    | "{" :: xs, _previous, stack, closed => go xs "{" ([] :: stack) closed
    | "}" :: xs, _previous, [], closed => go xs "}" [[]] closed
    | "}" :: xs, _previous, [root], closed => go xs "}" [root] closed
    | "}" :: xs, _previous, scope :: parent :: stack, closed =>
      go xs "}" (parent :: stack) (scope :: closed)
    | token :: xs, previous, scopes, closed =>
      let found := callSignal rust previous token xs
      let existing := current scopes
      -- Python only credits confirmation once a bundle signal has appeared in
      -- this same lexical scope. Preserve that order-sensitive guard.
      let found := if found.contains .confirm && !existing.contains .bundle then found.erase .confirm else found
      let found := if found.contains .limit && existing.contains .estimate then found ++ [.adjusted_limit] else found
      let scopes := found.foldl replaceHead scopes
      go xs token scopes closed
  (go (tokenize code) "" [[]] []).map renderScope |>.filter (fun scope => !scope.isEmpty)

end SolPQ
