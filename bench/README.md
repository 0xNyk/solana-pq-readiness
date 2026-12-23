# Validator benchmark

This times two jobs that larger post-quantum transactions make heavier for a Solana validator: checking signatures and cutting a block into shreds. Signature checks are compared by scheme. Shredding depends on block size, not on the scheme inside, so it is timed by size. The benchmark builds and calls Agave's own code at one pinned commit.

The commit comes from [an open pull request](https://github.com/anza-xyz/agave-block-production/pull/131) that adds Transaction V2 and ML-DSA-44. It isn't a released validator, and its speed can change before release.

## Run it

You need Git, rustup, Python 3.11 or newer, a C compiler, Clang with libclang, CMake, Perl and about 5 GB of free disk space. On Ubuntu:

```sh
sudo apt-get install build-essential clang libclang-dev cmake perl pkg-config protobuf-compiler
python3 bench/run.py my-machine
```

On a Mac with Homebrew's LLVM, put `LIBCLANG_PATH=/opt/homebrew/opt/llvm/lib DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/opt/llvm/lib` before the command.

The script measures three times and saves `bench/results/my-machine.json`. Before each run it waits for other programs to use 10% of the machine or less, and stops if they don't. It can't see programs that start during a run. `--allow-busy` measures anyway and saves `"idle": false`. Don't cite those results, or results with `"virtual_machine": true`, as validator speed.

## What each part measures

**`check`** is one signature check on one thread, in nanoseconds. All schemes sign the same transfer messages with 1,024 different keys. The `includes` field matters when you compare rows:

- Agave's ML-DSA-44 check also hashes the public key and derives the sender's address from it. The "address check only" row shows that part alone.
- Rows with `"in_agave": false` are other libraries, included for comparison. They skip the address check.
- `Falcon-512` is the original Falcon scheme. `FN-DSA-512 (draft)` follows the unfinished FIPS 206 draft, which hashes the message differently. Agave has neither.

**`verify`** sends whole signed transactions through `ed25519_verify_serial`, the function that Agave's signature stage calls for every scheme. As in Agave, each worker thread takes the next batch from one channel, and a batch holds one transaction, which is how Agave's QUIC server delivers them. We fill the channel first, so no thread waits for the network. Agave's own channel type may cost slightly more or less than ours. The figure includes parsing. It leaves out receiving packets, removing duplicates, dropping low-priority packets and passing results to the next stage. Agave uses half of the logical cores for this job by default.

ML-DSA-44 is timed on five paths:

- `Agave` is Agave's own function.
- `our copy, same library` repeats that function's steps in this benchmark. It should match `Agave`, which shows that the copy is fair.
- `our copy, aws-lc-rs`, `our copy, solana-ml-dsa` and `our copy, libcrux-ml-dsa` change only the library that checks the signature. The parser, address check and signed bytes stay the same.

`solana-ml-dsa` is Anza's own library at commit `f2f4532` of [anza-xyz/cryptography pull request 248](https://github.com/anza-xyz/cryptography/pull/248), whose README says it is not audited. `libcrux-ml-dsa` is the library that [blueshift-gg/solana-sdk pull request 3](https://github.com/blueshift-gg/solana-sdk/pull/3) proposes for Agave's signature crate. Neither pull request was merged on December 23, 2026.

Before timing, the benchmark checks that all five accept and reject the same transactions: valid ones, damaged ones and shortened ones. `transactions_compared` counts them. This doesn't prove that the libraries agree on every possible signature, which a validator would need.

**`shred`** cuts 1, 5 and 10 MiB of random data into data and coding shreds on one thread, as Agave's broadcast stage does. It includes the Merkle trees and the leader's Ed25519 signatures. It leaves out serializing the entries, writing to disk and sending. The data goes in as batches of two full sets of 32 shreds. That size is our choice, since real batches vary. A last batch that is only partly full is padded to a whole set. A leader does this work bit by bit during its slot, so read the time as total work, not as one long pause.

## Two more parts

`--part cost` times what one transaction costs on one thread when it is valid, when it is wrong in different ways, and when it has two signers. Each row stops where that library notices the problem. The `keys` rows time the signature check alone, without the address check, with the public key decoded every time or kept. The libraries keep different things: `ml-dsa` and `solana-ml-dsa` store the expanded matrix, while `aws-lc-rs` rebuilds it for every signature. `libcrux-ml-dsa` has no key to keep.

`--part agreement --seconds 600 --seed 1` searches for a signature that the four ML-DSA-44 libraries judge differently. That matters because validators must all accept the same signatures. A damaged signature nearly always fails the final hash comparison, which hides every other rule. So most cases use a special public key for which anyone can compute a matching hash. The other rules then decide. A fifth, separate implementation of them says what the answer must be. In the result, `built` lists how many cases of each kind ran and how many all four libraries accepted. The "breaks only" rows count signatures that a library would wrongly accept if it skipped that one rule. Google's published Wycheproof cases run first.

Finding no disagreement is evidence, not proof. The search doesn't cover crafted public keys with other values, arithmetic faults that need rare numbers, public keys of the wrong length, or the code that these libraries use on other kinds of CPU.

## The edited build

The `epyc-9354*` files come from the committed code on a rented AMD EPYC 9354 with 32 cores. The three `avx2-keccak*` files come from the same machine and the same code with two changes, so they carry `"edited": true`:

- `keccak` was updated from 0.2.2 to 0.2.4 with `cargo update -p keccak@0.2.2 --precise 0.2.4`, which also updated `cpufeatures` to 0.3.2. Agave's own ML-DSA-44 check uses this hash library, and version 0.2.4 can use AVX2 and AVX-512 for it.
- The AVX-512 code in `solana-ml-dsa` and its helper `solana-keccak` was switched off, so Anza's library used AVX2 as it would on servers without AVX-512. It stayed on in RustCrypto's `keccak` 0.2.4, so the Agave row in these files is an AVX-512 result. We did not measure it with AVX2 only.

The two changes don't affect each other, because Agave's own check doesn't use Anza's library. To repeat them on Linux, check out [anza-xyz/cryptography](https://github.com/anza-xyz/cryptography) at `f2f45329af5e38f6c5846760500f658e87207681` in `/path/to/cryptography`, then run this in a spare copy of this repository:

```sh
(cd /path/to/cryptography && sed -i -E 's/^cpufeatures::new!\((has_avx512|avx512f|avx512vl), .*\);/mod \1 { pub fn get() -> bool { false } }/' \
  lattice-based-sigs/solana-ml-dsa/src/x86/mod.rs hash-functions/solana-keccak/src/x86.rs)
cd bench
cat >> Cargo.toml <<'EOF'

[patch."https://github.com/anza-xyz/cryptography"]
solana-ml-dsa = { path = "/path/to/cryptography/lattice-based-sigs/solana-ml-dsa" }
solana-keccak = { path = "/path/to/cryptography/hash-functions/solana-keccak" }
EOF
cargo update -p keccak@0.2.2 --precise 0.2.4
python3 run.py avx2-keccak
```

`epyc-9354-native.json` is the committed code with `--target-cpu native`. `epyc-9354-repeat.json` repeats `epyc-9354.json` to show how much the results vary.

## Reading a result

`benchmark` names the version of this code. `--target-cpu native` compiles the Rust code for the machine's own CPU instead of the older level that Agave uses.

`median` is the middle of the three run medians, all listed in `run_medians`. `p10` and `p90` show the spread within a run. The file also records the CPU, compiler, build flags and how busy the machine was before each run.

The build uses Agave's flags, its memory allocator and its default release profile. Agave's `release-with-lto` profile optimizes further and may be faster.
