import Lean.Data.Json
import Dependencies
import Scopes
import PQ

-- A misspelled name must be an error, not a new variable.
set_option autoImplicit false

namespace Source

def skipDir (part : String) : Bool :=
  part.startsWith "." || [
    "node_modules", "dist", "build", "target", "out", "coverage", "vendor",
    "third_party", "contrib", "fixtures", "__fixtures__", "__stories__", "mocks",
    "__mocks__", "__tests__", "test", "tests", "e2e", "examples", "example", "docs",
    "doc", "bench", "benchmarks", "benches", "fuzz", "scripts", "website", "site",
    "target_test", "migrations", "idl", "fakes",
    "commontest", "jvmtest", "jstest", "nativetest", "androidtest"].contains part.toLower

def includeFile (name : String) (bytes : Nat) (con : Bool) : Bool :=
  let n := name.toLower
  bytes ≤ 512000 && !n.startsWith "test_" &&
    !["tests.rs", "test.rs", "mod_test.rs", "test.cs", "tests.cs", "test.java", "tests.java", "test.kt", "tests.kt"].contains n &&
    [".ts", ".tsx", ".js", ".mjs", ".cjs", ".rs", ".go", ".c", ".h", ".cs", ".java", ".kt"].any
      (fun ext => n.endsWith ext && n != ext) &&
    ![".test.", ".spec.", ".stories.", "-test.", "jest", ".d.ts", ".min.",
      ".config.", "mock", "fixture", "_test.rs", "_tests.rs", "_test.go", ".pb.go",
      "_test.cs", "_tests.cs", "_test.java", "_tests.java", "_test.kt", "_tests.kt"].any (n.contains ·) &&
    !["Test.cs", "Tests.cs", "Test.java", "Tests.java", "Test.kt", "Tests.kt"].any (name.endsWith ·) &&
    !(con && [".generated.ts", "_test.c", "_test.h"].any (name.endsWith ·))

theorem file_size_bound (n : String) (size : Nat) (con : Bool)
    (h : includeFile n size con = true) : size ≤ 512000 := by
  by_cases tooLarge : size ≤ 512000
  · exact tooLarge
  simp [includeFile, tooLarge] at h

theorem ignore_hidden (s : String) (h : s.startsWith "." = true) :
    skipDir s = true := by simp [skipDir, h]

-- file_size_bound is not vacuous: the scanner reads a file at the size limit. Lean's kernel
-- can't unfold `toLower`, so these run the compiled function instead of proving it.
example (read : includeFile "client.ts" 512000 false = true) : 512000 ≤ 512000 :=
  file_size_bound _ _ _ read
#guard includeFile "client.ts" 512000 false
#guard !includeFile "client.ts" 512001 false
#guard !includeFile "client.test.ts" 400 false && !includeFile "client.spec.ts" 400 false
example : skipDir ".git" = true := ignore_hidden ".git" (by simp)
#guard skipDir "vendor" && skipDir "node_modules" && !skipDir "src"
#guard includeFile "lib.rs" 400 false && includeFile "main.c" 400 false
#guard includeFile "client.go" 400 false && !includeFile "client_test.go" 400 false && !includeFile "geyser.pb.go" 400 false
#guard !includeFile "test_client.ts" 400 false
#guard includeFile "api.generated.ts" 400 false && !includeFile "api.generated.ts" 400 true
#guard includeFile "Transaction.cs" 400 false && !includeFile "TransactionTest.cs" 400 false && !includeFile "TransactionTests.cs" 400 false && !includeFile "test.cs" 400 false && !includeFile "tx_test.cs" 400 false
#guard includeFile "TxBuilderImpl.java" 400 false && includeFile "Latest.java" 400 false && !includeFile "PublicKeyTest.java" 400 false && !includeFile "SignerTests.java" 400 false
#guard includeFile "Message.kt" 400 false && !includeFile "MessageTests.kt" 400 false && !includeFile "MainActivityTest.kt" 400 false && !includeFile "tx_test.kt" 400 false
#guard skipDir "commonTest" && skipDir "jvmTest" && skipDir "androidTest"

-- Match the supported lexical subset. An unmatched apostrophe (e.g. a
-- Rust lifetime) must not consume the remainder of the source.
def quotedEnd (src : ByteArray) (start : Nat) (q : UInt8) : Option Nat := Id.run do
  let mut escaped := false
  for i in [start + 1:src.size] do
    let c := src[i]!
    if c == 10 && (escaped || q != 96) then return none
    if escaped then escaped := false
    else if c == 92 then escaped := true
    else if c == q then return some (i + 1)
  return none

def commentEnd (src : ByteArray) (start : Nat) (block : Bool) : Nat := Id.run do
  for i in [start + 2:src.size] do
    if block then
      if src[i]! == 42 && i + 1 < src.size && src[i+1]! == 47 then return i + 2
    else if src[i]! == 10 then return i
  return src.size

private def isHex (b : UInt8) : Bool :=
  (48 ≤ b && b ≤ 57) || (65 ≤ b && b ≤ 70) || (97 ≤ b && b ≤ 102)

-- Match a Rust character literal (`'x'`, `'\n'`, `'\''`, `'\x7f'`, `'\u{...}'`)
-- so lifetimes like `'a` and labels like `'outer:` never open a string.
def rustCharEnd (src : ByteArray) (start : Nat) : Option Nat := Id.run do
  let i := start + 1
  if i >= src.size then return none
  let b := src[i]!
  if b == 92 then
    let j := start + 2
    if j >= src.size then return none
    let e := src[j]!
    if e == 110 || e == 114 || e == 116 || e == 92 || e == 48 || e == 39 || e == 34 then
      if j + 1 < src.size && src[j + 1]! == 39 then return some (j + 2)
      return none
    if e == 120 then
      if j + 3 < src.size && isHex src[j + 1]! && isHex src[j + 2]! && src[j + 3]! == 39 then
        return some (j + 4)
      return none
    if e == 117 && j + 1 < src.size && src[j + 1]! == 123 then
      let mut k := j + 2
      while k < src.size && (isHex src[k]! || src[k]! == 95) do
        k := k + 1
      if k > j + 2 && k + 1 < src.size && src[k]! == 125 && src[k + 1]! == 39 then
        return some (k + 2)
    return none
  let next :=
    if b < 128 then
      if b == 39 || b == 10 || b == 13 || b == 9 then src.size else i + 1
    else if b < 224 then i + 2
    else if b < 240 then i + 3
    else i + 4
  if next < src.size && src[next]! == 39 then return some (next + 1)
  return none

def mask (src : ByteArray) (rust : Bool := false) : ByteArray := Id.run do
  let mut out := ByteArray.emptyWithCapacity src.size
  let mut stop := 0
  for i in [:src.size] do
    let c := src[i]!
    if i < stop then
      if c == 10 then out := out.push c
      continue
    if c == 47 && i + 1 < src.size && (src[i+1]! == 47 || src[i+1]! == 42) then
      stop := commentEnd src i (src[i+1]! == 42)
    else if c == 39 && rust then
      stop := (rustCharEnd src i).getD i
    else if c == 34 || c == 39 || c == 96 then
      stop := (quotedEnd src i c).getD i
    out := out.push (if stop > i then 32 else c)
  return out

private def extraDir (s : String) : Bool :=
  ["gen", "generated", "bindings", "snapshots", "spec", "specs"].contains s.toLower

-- Folders at these exact paths answer RPC requests or define response types.
private def serverDir (path : String) : Bool :=
  ["banks-server", "rpc/src", "src/discof/rpc", "crates/core/src/rpc", "crates/rpc-common",
   "crates/rpc-responses-common"].contains path

#guard extraDir "generated" && !extraDir "src"
#guard serverDir "rpc/src" && !serverDir "client/src"
#guard String.fromUTF8! (mask "a // b\n\"c\" d /* e */ f".toUTF8) == "a  \n  d   f"
#guard String.fromUTF8! (mask "fn verify<'a>(sig: &[u8; 64], msg: &'a [u8])".toUTF8 true) == "fn verify<'a>(sig: &[u8; 64], msg: &'a [u8])"
#guard String.fromUTF8! (mask "let c = 'x'; let q = '\\''; let u = '\\u{41}'; 'outer: loop {}".toUTF8 true) == "let c =  ; let q =  ; let u =  ; 'outer: loop {}"

-- Read the tree independently. No upstream code is ever compiled or imported.
partial def visit (root : System.FilePath) (rel : String) (con : Bool) : IO Unit := do
  let out ← IO.getStdout
  for e in ← (root / rel).readDir do
    let n := e.fileName
    let path := if rel.isEmpty then n else rel ++ "/" ++ n
    let info ← e.path.symlinkMetadata
    match info.type with
    | .dir =>
      unless skipDir n || (con && (extraDir n || serverDir path)) do visit root path con
    | .file =>
      if !con && (n == "Cargo.toml" || n == "package.json") then
        let text ← IO.FS.readFile e.path
        match SolanaPQ.dependencyFlags n text with
        | .error msg => throw (IO.userError s!"{path}: {msg}")
        | .ok flags => out.putStrLn (Lean.toJson (path, flags)).compress
      else if includeFile n info.byteSize.toNat con then
        let raw ← IO.FS.readBinFile e.path
        let some text := String.fromUTF8? raw | throw (IO.userError s!"Invalid UTF-8: {path}")
        let clean := mask ((text.replace "\r\n" "\n").replace "\r" "\n").toUTF8 (n.toLower.endsWith ".rs")
        out.putStrLn (Lean.toJson (path, clean.size)).compress
        out.write clean
    | _ => pure ()

end Source

def main (args : List String) : IO Unit := do
  match args with
  | [mode, root] =>
    Source.visit root "" (mode == "constellation")
  | [mode] =>
    let input ← IO.getStdin
    repeat
      let line ← input.getLine
      if line.isEmpty then break
      let .ok json := Lean.Json.parse line | throw (IO.userError "Invalid request")
      let .ok (rust, text) := Lean.fromJson? (α := Bool × String) json
        | throw (IO.userError "Invalid source")
      if mode == "scopes" then IO.println (Lean.toJson (SolPQ.extractScopes text rust)).compress
      else if mode == "pq" then IO.println (Lean.toJson (PQ.extract text)).compress
      else throw (IO.userError "Unknown extraction mode")
  | _ => throw (IO.userError "Expected index and checkout or scopes")
