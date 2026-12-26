# Readiness refresh, December 26, 2026

The site no longer shows the PQ pull request feed, so `#open-prs` links in these dated notes no longer resolve.

## SIMD-0723 Agave implementation and signer review notes on December 26

The protocol map now records [Agave pull request 17685](https://github.com/anza-xyz/agave/pull/17685) as the open SIMD-0723 implementation. Firedancer remains unmapped, and the feature gate stays unmapped. Scores are unchanged.

Review notes now cover two offline-signer repositories. Vector keeps each signature scheme in its own verifier program; its ML-DSA-44 verifier lives in [blueshift-gg/vector-mldsa44](https://github.com/blueshift-gg/vector-mldsa44) and is in audit, while the Vector 2.0 Readme says it is not deployed and no audit of it is complete. Programmatic Signer still has only an Ed25519 verifier in the scanned repository; an ML-DSA-44 verifier is proposed in [pull request 208](https://github.com/solana-program/programmatic-signer/pull/208), which is still open.

# Readiness refresh, December 25, 2026

The site no longer shows the PQ pull request feed, so `#open-prs` links in these dated notes no longer resolve.

## Strict 50/20/10/20 PQ scoring ("100 = fully quantum ready") on December 25

We tightened the post-quantum scoring rubric so that 100/100 means full quantum readiness rather than passing static heuristics plus an 8 KiB parser test. Every repository is now scored out of 100 (`max_score = 100`), including repositories with no transaction reader. Constellation scoring is unchanged.

- **Source checks (50 points max):** Raw checks remain 20/10/0 (0-100 subtotal), scaled by `source_score // 2` (10/5/0 per check). `crypto_assumptions` now awards full credit only when post-quantum signature support is present without hardcoded 64-byte signature sizes. Repositories with no classical Ed25519 coupling and no PQ support drop from PASS to PARTIAL (157 repositories), and repositories with PQ primitives plus hardcoded 64-byte sizes (`solana-foundation/explorer` and `solana-foundation/solana-keychain`) also move to PARTIAL. Only three repositories pass `crypto_assumptions` (`apfitzge/agave`, `solana-program/pq-key-registry` and `blueshift-gg/solana-falcon512`).
- **Runtime & quantum readiness (50 points max):** +20 for passing all valid 8 KiB Edgenet V2 fixtures (`runtime_points`), +10 for passing 12 KiB wire probes without an 8 KiB cap (`kib12_points`, requires V2 pass), and +20 for verified end-to-end post-quantum signing/verification runtime tests (`pq_runtime_points`, requires V2 pass; currently 0 across all 246 repositories).
- **Failed V2 / unread library ceiling:** Capped at 30 (down from 40).
- **No-reader repositories:** Scored out of 100 (50 source max), still graded `SOURCE` and left out of the average; "Source strong" requires at least 40 source points (80% of 50) and no failed check.

We re-scored all 246 published commits offline with no upstream code changes, verified by Lean:

- **Average score:** 38.3 → 28.3 / 100 across the 111 repositories with a reader or library test.
- **Grades:** BROAD 2 → 0, MODERATE 0 → 2, LIMITED 101 → 93, MINIMAL 8 → 16, SOURCE 135 → 135.
- **Key repositories:** [Solana Explorer](https://github.com/solana-foundation/explorer) 93 → 70 (40 source + 20 V2 + 10 12 KiB + 0 PQ runtime), [Agave Edgenet](https://github.com/apfitzge/agave) 93 → 65 (45 source + 20 V2 + 0 12 KiB cap + 0 PQ runtime), [PQ Key Registry](https://github.com/solana-program/pq-key-registry) and [Solana Falcon-512](https://github.com/blueshift-gg/solana-falcon512) 70/70 → 50/100 (`SOURCE`), [Solana Keychain](https://github.com/solana-foundation/solana-keychain) 70/70 → 45/100 (`SOURCE`), and failed-V2 / unread-library repositories (such as [Anza Kit](https://github.com/anza-xyz/kit), [Agave](https://github.com/anza-xyz/agave), [Kora](https://github.com/solana-foundation/kora) and [LiteSVM](https://github.com/LiteSVM/litesvm)) 40 → 30.

## Fee and SDK rules that missed code on December 25

We repeated the check of undeserved passes for the last two rules.

V2 transactions carry their priority fee and compute limit in the header. Older transactions use separate compute budget instructions. The scanner now also recognizes these instructions when they come from the Umi helpers or a Rust helper library, or when the code writes them by hand in one of two common ways. Code that only reads or decodes them still does not count.

The SDK check used to accept Solana Kit or web3.js v2 and later as soon as a package listed it as a dependency. Now a source file has to import it, or one of the packages that belong to it, too. Tests, examples and scripts do not count. A package that generates a Kit client with Codama still passes, because many projects do not commit generated code. The scanner also finds `findProgramAddressSync` calls when the code imports `PublicKey` under a longer name.

We rescanned the published commits, so upstream code changes play no part. We read the cited lines and searched each project for its Kit imports. Thirteen source scores fall, and eleven of them lower the overall score:

| Repository | Score before | Score now | What the code does |
| --- | --- | --- | --- |
| [Sanctum S](https://github.com/igneous-labs/S) | 63 | 49 | Its command line tool adds fee instructions through a helper library |
| [Metaplex Toolbox](https://github.com/metaplex-foundation/mpl-toolbox) | 63 | 49 | Provides the fee instruction helpers for Umi |
| [QuickNode SDK](https://github.com/quicknode/sdk) | 56 | 42 | Writes the fee instructions byte by byte for payments |
| [Metaplex CLI](https://github.com/metaplex-foundation/cli) | 49 | 35 | Adds fee instructions with those Umi helpers |
| [Ed25519 Pokos](https://github.com/solana-program/ed25519-pokos-program) | 49 | 35 | Sets the compute limit with a hand-written instruction |
| [Meteora DAMM v2](https://github.com/MeteoraAg/damm-v2) | 70 | 63 | Uses Kit only in tests |
| [Meteora DBC](https://github.com/MeteoraAg/dynamic-bonding-curve) | 70 | 63 | Uses Kit only in tests |
| [CubeSigner](https://github.com/cubist-labs/CubeSigner-TypeScript-SDK) | 70 | 63 | Uses Kit only in tests and examples |
| [marginfi v2](https://github.com/0dotxyz/marginfi-v2) | 56 | 49 | Uses Kit only in tests |
| [Manifest](https://github.com/Bonasa-Tech/manifest) | 63 | 56 | Uses Kit only in scripts, while its client calls web3.js v1 |
| [MetaDAO](https://github.com/metaDAOproject/programs) | 42 | 35 | Uses Kit only in tests, while its SDK calls web3.js v1 |

Two stay at 40, because the transaction code we tested for each cannot read V2. [Umi](https://github.com/metaplex-foundation/umi) still calls `findProgramAddressSync`. [Solflare’s SDK](https://github.com/solflare-wallet/solflare-sdk) lists Kit but only imports web3.js. The PQ average stays at 38.3.

## Signature and size rules that missed code on December 24

After checking the findings we looked at the passes. Some repositories passed a check only because the scanner did not know how their code writes the old rule. Signatures caused most of these. An Ed25519 signature is always 64 bytes, while an ML-DSA-44 signature takes 2,420. The scanner now also recognizes:

- Rust signatures stored as `[u8; 64]`, checks that a signature has 64 bytes, and Go constants such as `SolanaSignatureLen = 64`.
- Rust code that uses the Ed25519 program through `ed25519::PROGRAM_ID`.
- Size estimates that count 64 bytes for each signer.
- The 1,232-byte limit written as 1,644 base64 characters.

We rescanned the published commits, so upstream code changes play no part. We read the cited source lines for each lower result. Fourteen source scores fall, and six of them lower the overall score:

| Repository | Score before | Score now | What the code does |
| --- | --- | --- | --- |
| [Payment Channels](https://github.com/solana-foundation/payment-channels) | 70 | 63 | Checks vouchers with the Ed25519 program |
| [Bulk Client](https://github.com/Bulk-trade/bulk-client) | 63 | 49 | Stores signatures as 64 bytes |
| [Ed25519 program](https://github.com/solana-program/ed25519) | 63 | 49 | Verifies Ed25519 signatures, which is its purpose |
| [Circle Gateway](https://github.com/circlefin/solana-gateway-contracts) | 56 | 49 | Reads a 64-byte user signature |
| [Paladin](https://github.com/paladin-bladesmith/paladin-solana) | 40 | 35 | Limits RPC transactions to 1,644 base64 characters |
| [Pyth Crosschain](https://github.com/pyth-network/pyth-crosschain) | 28 | 14 | Counts 64 bytes for each signer |

The other eight stay at 40, because the transaction code we tested for each cannot read V2: [Wormhole](https://github.com/wormhole-foundation/wormhole), [Pay](https://github.com/solana-foundation/pay), [Gem Wallet](https://github.com/gemwalletcom/wallet), [Solana SDK](https://github.com/anza-xyz/solana-sdk), [Superbank](https://github.com/solana-rpc/superbank), [MagicBlock Validator](https://github.com/magicblock-labs/magicblock-validator), [GMX-Solana](https://github.com/gmsol-labs/gmx-solana) and [BitGoWASM](https://github.com/BitGo/BitGoWASM). The average stays at 38.3.

Ethereum-style signatures are also 64 bytes long. They do not count when the code around them names Ethereum or its curve and does not mention Ed25519. Neither do fields in generated decoders, which do not say which scheme they use. A validator needs 64-byte signatures for older transactions, so storing them or checking their length costs it only half the points. The scanner works from patterns and can still miss unusual code.

## Findings checked against their source on December 24

For each account, size and signature finding we read the first one or two source lines it cites. For fees and SDK calls we read the saved snippets. Five repositories had a finding that was wrong or badly explained. We corrected them and rescanned the published commits, so upstream code changes play no part. No overall score changes. Three source scores do, all in repositories capped at 40:

- [Gem Wallet](https://github.com/gemwalletcom/wallet) moves from 49 to 56 of 70. Its 1,232-byte limit applies only to legacy and v0 transactions. V1 has its own limit, which stops at 4,096 bytes, so the size check goes from fail to partial.
- [Ledger’s device SDK](https://github.com/LedgerHQ/device-sdk-ts) moves from 42 to 49 of 70 for the same reason.
- [Crossmint’s SDK](https://github.com/Crossmint/crossmint-sdk) moves from 70 to 56 of 70. Its ML-DSA code handles the keys of device signers. The scanner had counted it as support for post-quantum transaction signatures.

Two others keep their points and get better evidence. [Yellowstone Jet](https://github.com/rpcpool/yellowstone-jet) was said to have a 1,232-byte limit, but the constant is set to 4,096. In [marinade’s validator-bonds](https://github.com/marinade-finance/validator-bonds) the report cited `toBuffer('le')`, which belongs to a big number library. The scanner now skips `toBuffer` calls with a quoted argument and cites the web3.js calls in that repository instead.

## A formal 12 KiB proposal and the first Agave 5.0 beta on December 24

[SIMD-0791](https://github.com/solana-foundation/solana-improvement-documents/pull/791) proposes a limit of 12,288 bytes for V1 and V2 transactions, the size that our 12 KiB model already uses. An Anza engineer opened it on December 23. It is still open, so the site calls it a proposal. With one ML-DSA-44 signer it leaves 8,554 bytes for the message, compared with 4,458 at 8 KiB.

The Solana Foundation names Agave 5.0 as the release that will support V2. The first beta, [v5.0.0-beta.0](https://github.com/anza-xyz/agave/blob/v5.0.0-beta.0/runtime-transaction/src/transaction_limits.rs), does not support it yet. Its size check refuses every version above 1 and stops V1 at 4,096 bytes. We found no feature gate for SIMD-0742, SIMD-0759 or SIMD-0772 in its source. Edgenet runs a separate development build that does accept V2.

We read the feature accounts on mainnet, testnet, Devnet and Edgenet again. Nothing changed since December 23.

42 repositories have newer commits, and no source check changed. Three needed a new V2 test. All three read V1 and refuse V2, as before, so their scores stay the same:

- [solana-go](https://github.com/solana-foundation/solana-go) 2.4.0. We tested 1.27.0 before. Version 2 has its own module path, and both versions gave the same result in every test.
- [Gem Wallet](https://github.com/gemwalletcom/wallet) at `75c07372`. Its reader now also lists token approvals.
- [Keystone](https://github.com/KeystoneHQ/keystone3-firmware) at `fb78f3f6`. The changes cover staking and compute budget instructions.

## Limits of 4,096 bytes on December 24

Until now the size check only looked for the old 1,232-byte limit. V1 and V2 transactions share a newer maximum of 4,096 bytes. [SIMD-0742](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md) raises it to 8,192 and is active on Edgenet, where we test. Code that stops at 4,096 has to change before it can handle the largest transactions there. The scanner now gives such a limit half the points, 7 of 14.

It mainly looks for a named transaction size that is written out as 4,096 bytes, or as the 5,464 characters they take in base64. The code must also compare something with that name or pick it for a transaction version. The rule does not apply when the repository also has a size limit for V2 transactions, marked by its name, code that picks a size by transaction version, or a path such as `v2/limits.rs`. A limit of 8,192 bytes without such a mark covers only two kinds of 4,096-byte limits: those in the same file and those marked as V1. When both sizes appear under one name in different files, the scanner only counts uses in the file that sets 4,096, because an import could mean either.

Page sizes, buffers, upload chunks and message limits of key services do not count. A limit imported from the Solana SDK does not count either, because it rises when the SDK raises it. A bare 4,096 counts when code compares the size of a transaction with it. For a setting it reads a default written in one of the common forms, such as a fallback next to an environment variable. A value that is only set when the software runs is not in the source, so no scan of the source can see it. The scanner works from patterns and can still miss unusual code. If a flagged limit is correct, a person can clear it, as with the 1,232-byte limits.

We rescanned the published commits, so upstream code changes play no part. We read each new match. Nine checks go from pass to partial, and three scores fall by 7 points:

- [Vector](https://github.com/blueshift-gg/vector) moves from 70 to 63 of 70. Its TypeScript SDK builds V1 transactions and stops at 4,096 bytes.
- [bloXroute’s QUIC client](https://github.com/bloXroute-Labs/solana-trader-quic-client-rust) moves from 63 to 56 of 70. It refuses to send a transaction above 4,096 bytes.
- [BitGoJS](https://github.com/BitGo/BitGoJS) moves from 35 to 28. It checks the V1 transactions it reads and writes against 4,096 bytes.

[Surfpool](https://github.com/solana-foundation/surfpool), [Mithril](https://github.com/Overclock-Validator/mithril), [ConnectorKit](https://github.com/solana-foundation/connectorkit), [Cloudbreak](https://github.com/solana-rpc/cloudbreak), [GMX-Solana](https://github.com/gmsol-labs/gmx-solana) and [LazorKit](https://github.com/lazor-kit/lazorkit-protocol) keep their 40, because code that cannot read V2 stops there anyway. The PQ average moves from 38.4 to 38.3. Constellation does not change.

## The Constellation average counts code that sends transactions on December 24

The average used to include every repository, so on-chain programs and libraries that send nothing pulled it down as zeros. It now covers the 154 repositories where we found code that sends, prices or tracks transactions. In the other 92, our scan and review found no code that sends or prices them, apart from developer tools and demos. Those keep their zero and say “No sending code found”. The average moves from 11.5 to 18.6. Almost all of that comes from the new method, not from better code. The feed marks the 92 rows with `no_client`.

The scanner missed some senders, so we first searched the repositories without any signal again. It now knows the `send_and_confirm_transaction_with_spinner` calls in Rust and a wallet’s `signAndSendTransaction`. In 15 repositories we read the code and found sending or pricing that no pattern shows, for example through their own transport, an API or a wrapper. They count too. The tools we left out are a developer command in the Firedancer clients that sends test transactions and a demo script in Metaplex Core. The daily rescan now also saves a row when the scan starts or stops finding sending code, and reports when a file we read is gone. Three scores change: [wallet-standard](https://github.com/anza-xyz/wallet-standard), [Mobile Wallet Adapter](https://github.com/solana-mobile/mobile-wallet-adapter) and [Seeker Connect](https://github.com/solana-mobile/seeker-connect) move from 0 to 10, because they pass on a retry limit when they send.

## 126 more repositories on December 24

The index grows from 120 to 246 repositories. We searched the organizations already in the index, GitHub, the npm registry and the Solana protocols on DefiLlama. A repository qualifies when it meets all of these:

- It is the official source of a Solana program, SDK, wallet, bridge, data service or validator client.
- Its last commit is from June 2026 or later, and it is not archived.
- It has TypeScript, JavaScript, Rust, Go or C code that builds, signs, sends or reads transactions, or that runs on chain.

We left out templates, examples, trading bots, copies and interfaces with no transaction code. For repositories that cover many chains, the scan reads only the listed Solana folders. The commit behind each score is in the feed.

**Reading V2.** We searched the code of each new repository for raw transaction decoding and read the matches. In 78 of them the shipped code has none, so they are scored on source checks alone. Three of those keep scripts, outside the shipped code, that decode transactions. For 44 we tested the exact library version that the project locks or declares, not the project’s own code. We tested the parsers of Solana Go, Turnkey, Gem Wallet and micro-sol-signer directly. None of the libraries and parsers behind these 48 projects reads a V2 transaction, so their scores stop at 40.

[Mithril](https://github.com/Overclock-Validator/mithril), a validator client in Go, is now covered. Its packet check lets through legacy, v0 and v1 transactions only.

**Five scanner fixes.** Point checks in Go libraries for BLS12-381 and BN254 no longer count as address checks. A local token account helper that derives the address with `getProgramDerivedAddress` or `findProgramAddressSync` now counts as accepting any owner, also when it is imported as a `.js` file. A token account that belongs to a keypair passes, because a keypair is always on the curve. A curve check on a key that must sign no longer counts as a check on an account owner in three repositories where we read the code. In the Constellation index, storing a compute figure no longer counts as using one. None of these fixes changes a score published before today’s additions. We also read each 1,232-byte limit that the scanner flagged in ten new repositories and cleared the ones that apply only to older formats or to something other than a transaction.

The PQ average stays at 38.4, over the 111 repositories with something to test. The Constellation average falls from 15.8 to 11.5, because most of the new repositories are on-chain programs or tools that send no transactions. No earlier score changed.

## Go code and the Nozomi clients on December 24

The scanner now reads Go. It recognizes Go calls for compute budgets, sending, retries and Ed25519 signatures. It skips tests, `fakes` folders and generated `.pb.go` files. We rescanned the published commits, so upstream changes play no part in these results. Five indexed repositories contain Go files that count, and check results change in two of them:

- [Chainlink Solana](https://github.com/smartcontractkit/chainlink-solana) moves from 28 to 21 and from limited to minimal. Its transaction keys require 64-byte signatures. Its chain writer stops at 1,232 bytes, which is the right limit for the legacy and v0 transactions it builds. The writer has no path to a larger format, so the repository fails the size check like other builders in the index. Its fee check now passes, because its transaction manager sets limits in the V1 header.
- [Chainlink CCIP](https://github.com/smartcontractkit/chainlink-ccip) stays at 40. It exports Go helpers that add compute budget instructions, so that check now fails. In the code we read, only tests and a test adapter use them. In the Constellation index it moves from 0 to 10.

Two clients for [Nozomi](https://temporal.xyz/services/nozomi), Temporal’s service for landing transactions, enter the index with 49 of 70 points each. Neither decodes transactions, so there is no V2 test to run.

- [temporalxyz/nozomi-sdk](https://github.com/temporalxyz/nozomi-sdk) at `5fcb664e`. The TypeScript batch call refuses transactions above 1,232 bytes. Its single send adds no limit of its own. The Go client allows 4,096 bytes, which fits V1 but not V2.
- [temporalxyz/nozomi-quic-client](https://github.com/temporalxyz/nozomi-quic-client) at `a3a8c37e`. Its batch call refuses transactions above 1,232 bytes, while [Nozomi’s documentation](https://use.temporal.xyz/nozomi/batch-send.md) allows 4,096 for V1.

The scanner still does not flag a limit of 4,096 bytes on its own. The index now covers 120 repositories. The average is 38.4 over the repositories with something to test, and 15.8 for Constellation.

## Clearer grades and colors on December 24

No score changed. The site used to show every project scored on source checks alone in the same grey, from 21/70 to 70/70. They now show as “Source strong” with at least 56 points, which is 80% of their maximum, and no failed check. The others show as “Source partial”. The feed keeps the grade `SOURCE`. Both grades are blue. In the PQ index, a green grade means that the code passed our V2 test.

Minimal is now red. Grey only marks missing data. The old orange and red were too close to tell apart, so gold, orange and red have new values. The readiness map groups its strips by color.

On phones, the repository list opens with 20 rows and a button for the rest. Wide tables keep the first column in view while you scroll sideways.

## Solana Keychain, Preconfs Client, and Programmatic Signer v3 on December 24

[solana-foundation/solana-keychain](https://github.com/solana-foundation/solana-keychain) enters the index at `554715b9`. It is a multi-backend signing library with opt-in experimental ML-DSA, Falcon-512, Vector and SPL Programmatic Signer backends. Source checks score 100 (70/70). There is no transaction reader to test, so the published score is 70 with grade SOURCE. The 1,232-byte check in its programmatic module applies only to legacy and v0, which is correct for those formats.

[rpcpool/preconfs-client](https://github.com/rpcpool/preconfs-client) enters at `f5d65664` (`client-v0.5.0`), Triton's Preconfs gRPC Rust client with Harmonic and BAM feeds including the second Frankfurt Harmonic region `fra2`. Source checks score 90 (63 points). Its shipped `parse::parse` path decodes wire bytes with `solana-transaction` 4.3.0 via wincode and reads none of the four V2 fixtures, so the score is 40 with grade LIMITED. Constellation finds no matching client signals (0).

[solana-program/programmatic-signer](https://github.com/solana-program/programmatic-signer) moves from `09b85cfb` to `be4bc842` (clients-js and CLI v3.0.0). Source checks stay at 100 (70 points). It still decodes only its own v1 payloads, and `solana-transaction` 5.1.0 reads none of the four V2 fixtures, so the score stays at 40. The only on-chain verifier in the repository remains Ed25519. The program is on Devnet at `PgSigCFDRvhwqYKf7zxFeyKX3uk3u3Q8wPifH3HqQFJ`.

The index now covers 118 repositories. The average stays at 38.5 over the repositories with something to test. Constellation covers the same 118 and averages 15.9.

## ML-DSA that does not sign transactions on December 24

Two repositories added ML-DSA code that has nothing to do with transactions. The Solana SDK now has the instructions that register a validator’s post-quantum vote key, from [SIMD-0772](https://github.com/solana-foundation/solana-improvement-documents/pull/772). [Turnkey’s SDK](https://github.com/tkhq/sdk) can sign requests to its own API with ML-DSA-44. The scanner would have counted both as support for post-quantum transactions.

It now ignores the vote key names in every repository. It also skips the Solana SDK’s vote crate, including copies of it, and the Turnkey files that we read and found to sign API requests. Neither score changes.

Surfpool 1.12.0 reads none of the four V2 transactions, like 1.11.0. It accepts transactions up to version 1. Its compute budget check now passes, because the new code reads the V1 transaction config. The score stays at 40. Solana Explorer’s newer commit still reads all four and still handles 12,288 bytes.

The newest experimental web3.js sets V2 limits with methods such as `setComputeUnitLimit`. The legacy compute budget program shares some of those names, so the scanner counts them only on another object in a file that uses `TransactionV2`.

It also finds legacy compute budget calls that are renamed or wrapped onto a new line.

The tracked pull requests are refreshed too. SIMD-0772 merged on December 23.

## Constellation covers all 116 repositories on December 23

The Constellation index left out 39 repositories, although 21 of them show signals it looks for. It now scores the same 116 as the post-quantum index. Paladin and Rakurai enter at 70, the highest scores.

The scanner also counted code that only answers RPC requests or defines their response types. That is server code, not a client, so those folders are now skipped. Firedancer drops from 10 to 0 and Surfpool from 30 to 20. The other 75 earlier scores stay the same. The average moves from 15.8 to 16.1, and 64 repositories show at least one signal.

We found no released Solana SDK with a call that sends to several proposers. Until one exists, 10 is the most any project earns for routing.

## Harmonic retested and a wider release watch on December 23

Harmonic Firedancer 26.11.5 reads none of the four V2 transactions, like 26.11.4. The parser source is the same in both releases. The score stays at 40.

The daily rescan missed that release because it only watched npm and two Rust crates. It now also watches the Git tags of Firedancer, FireBAM, Harmonic, Solders, Kora and Surfpool. It also reports when a project upgrades the library behind its V2 answer.

The mainnet data download on the ecosystem page works again. The Jito receipt now names the two commits it compares. A local check no longer stops at an odd file name that the scanner would not read.

## A path to the top score on December 23

Every repository report now lists the steps left to its highest score and the points each one adds. V2 comes first, because a project that reads no V2 transaction cannot score above 40. Where we have no code of the project’s own to test, the report says so and gives the reason. The steps can be copied for a coding agent. The [developer guide](https://solpq.xyz/developers/#raise-your-score) explains the order, and a new issue form asks for a retest.

The daily rescan now lets a held row move once a new review, library test or V2 test covers the newer commit. No score changed.

## Two scoring changes on December 23

A project that depends on a library which reads no V2 transaction now scores at most 40, the same limit as a project whose own reader fails. Before, it could show 70 points next to three “No” answers.

A repository with no transaction reader has nothing to test, so it could never earn the last 30 points. These 54 repositories are now scored out of 70, labeled “Source checks only” and left out of the average. The feed adds `max_score` and the grade `SOURCE`. The average now covers the other 62 repositories and moves from 49.3 to 38.5. Most of that drop comes from the new method, and no project’s code got worse.

## No more unknown answers on December 23

Sixteen repositories still answered “Unknown” in the V2 columns, and six more were untested behind a “Possible blocker”. We tested what each one relies on.

- [Shipstern](https://github.com/solana-rpc/shipstern) and Solayer’s command line tool decode raw transactions in their own code, and neither reads any of the four V2 transactions. Our earlier note said that Shipstern had no decoder of its own. That was wrong: its published `shipstern-preconf-source` crate has one. Its score drops from 63 to 40, the limit for a decoder that reads no V2 transaction. Solayer stays at 35.
- Nineteen projects rely on a library for their transactions. We ran the library version each one uses on the same transactions: `@solana/kit`, `@solana/transactions`, `@solana/web3.js`, `solana-transaction` or `solana-go`. All of them read the legacy control and none reads V2, so these projects now answer “No”. The feed reports this as `library_test`.
- LaserStream’s SDK passes on transactions that the server decoded, so it has nothing to test.

Switchboard’s repository no longer opens, so its web3.js version comes from what its npm package installs today.

Both passing projects now have an answer at 12 KiB. Solana Explorer’s reader handled three signed transactions of exactly 12,288 bytes. The Edgenet validator refuses V2 above 8,192 bytes, so it answers “No”. For the seven repositories that still show a “Possible blocker”, we read the code and now say what it does.

Two display bugs are fixed. Rows marked “No transaction reader” did not open because of a change we made earlier the same day. The Ratum panel said “Live” even when Ratum had not updated its data for days. It now shows the date of the last update.

## BitGo 8.23.1 retested on December 23

`@bitgo/sdk-coin-sol` 8.23.1 reads none of the four V2 transactions, like 8.22.1. It still reads the legacy control and still refuses the v0 one, and the decoder source is the same in both releases. BitGo’s main branch has since edited the file with the reader. We read that edit: it changes how a transaction is explained, not how it is decoded, so the row now follows the newer commit. The score stays at 35.

## Three plain answers and a daily rescan on December 23

Every repository now answers three questions: does it work with post-quantum V2 transactions, up to 8 KiB, and up to 12 KiB? Only a passed test earns a yes. A “Possible blocker” comes from the source scan and still needs a person to read the code. The answers and their reasons are in `support` in the public feed. They do not change any score.

A workflow now rescans the index every day and opens a pull request when a result changes. Its first run covered 11 repositories with new commits and changed no score. BitGo released 8.23.1 and edited the reader we tested in 8.22.1, so it needs a new V2 test. The workflow keeps that list in [data/followups.json](data/followups.json).

## Kit’s new size check on December 23

Eleven repositories had new commits after our scan, so we ran the scanner on them again. Ten kept their source score. Kit would have dropped from 70 to 60 source points, because it now picks its size limit with a `switch` statement that the scanner did not recognize. The scanner now reads that form and Kit keeps its points. The published rows still show the earlier commits.

## 96 mainnet programs checked for sBPF v3 on December 23

[mainnet.py](mainnet.py) now covers 96 programs, up from 33. It adds the validator built-ins, programs that ran often in our seven-day block sample and could be named, and programs that scanned repositories declare in their source. Names come from the program’s own security notice, its on-chain interface or that source.

The script also reads the deployed bytecode. Since December 10, 2026 at 21:33 UTC (slot 479,952,000), mainnet refuses deploys and upgrades built for sBPF v0, v1 or v2. Core program upgrades that validators vote in are exempt. Of 88 deployed programs, 26 run v3, 53 must be rebuilt before their next upgrade and 9 cannot be upgraded. None of the listed programs with older bytecode was deployed after that slot, which agrees with the rule. Eleven of the v3 programs were deployed before it.

We found system calls or verifier addresses for classical cryptography in 22 programs and the address of the instructions sysvar in 28. Programs get no V2 score, because validators decode transactions for them. These records do not change any repository score.

Each untested repository in the index now shows a short reason in its row.

## Ten more V2 tests and a reason for every untested project on December 23

We tested ten projects that decode transactions received from a server, a wallet or a caller. A local stand-in supplied the saved transactions, and none were broadcast. None of the ten read V2.

| Project | Code tested | Score |
| --- | --- | --- |
| ShredStream proxy | `bincode` decode of block entries | 63 → 40 |
| Marinade SDK | `getRefNativeStakeSOLTx` | 56 → 40 |
| Solana Pay | `fetchTransaction` | 49 → 40 |
| Carbon | `wincode` decode in its Jetstreamer data source | 49 → 40 |
| BitGo, Helium, Chainlink, Hyperlane, Velocity, marginfi | See `compat/projects.json` | Unchanged, already below 40 |

Solflare moves from 40 to 70. Its earlier test returned V2 bytes from a wallet that had been asked to sign another transaction, which no real wallet does. Solflare keeps its source points and is now untested.

Of 116 repositories, 41 have a V2 result. The index average moved from 49.6 to 49.3. No source result or scanned commit changed.

Velocity is tested through `@drift-labs/sdk` 2.156.0, because the scanned 2.163.0-beta.1 is not on npm. Both decode with `VersionedTransaction.deserialize`. ShredStream, Chainlink and Carbon are tested with the library version they lock and the same decode call, without the service around it. The marginfi result covers its web app’s bundle endpoint.

This replaces the earlier rule that left such projects out. Solana Pay now counts because its decoder reads the controls. It then stops at signature verification, because this release imports the public key as non-extractable and Kit refuses such keys.

We leave out functions that would never receive V2. That covers helpers for one version, private methods, requests that cap the transaction version, and wallet SDKs that only decode their caller’s own signed transaction.

In 53 other repositories we found no shipped code that decodes a raw transaction. Tests and example files do not count. Most are on-chain programs, their clients or tools that only build transactions. [compat/no-reader.json](compat/no-reader.json) lists them. The remaining 22 are untested, and [compat/untested.json](compat/untested.json) gives the reason for each. Both files name the commit we read, and a claim lapses when we scan a newer one. A search can miss code, so please report a mistake.

## V2 tests for 18 more projects on December 23

We tested 18 more projects through the function each one uses to decode raw transaction bytes. They are eight Agave-based validators, x402, Streamflow, Trezor, Helius SDK, Kora, Surfpool, Yellowstone Jet, OKX, Keystone and Solana Explorer. All 18 read the legacy and v0 controls. Of 116 repositories, 32 now have a V2 result.

Two read all four V2 transactions. Solana Explorer has its own V2 decoder, and the bytes matched when we joined its parts again. `apfitzge/agave` is the Edgenet reference branch, which patches its parser to read V2. Both rose from 63 to 93.

The other 16 read none of them. Fourteen lost points to the 40-point cap that already applied to other failed parsers. Keystone and OKX already scored below 40. Paladin, Streamflow and OKX could not read V1 either. The index average moved from 50.3 to 49.6. No source result or scanned commit changed.

Surfpool refused all four on size, because it applies the 1,232-byte limit to any version it does not know. Its decoder never saw them.

BitGo and Anchor stay unscored because their readers accept a single format or fail the v0 control. Turnkey, Reown, Mobile Wallet Adapter and Raydium decode what a signer returns. Solana Pay, Helium, marginfi’s web apps, Marinade, Mango, Solayer CLI, LazorKit, Carbon, the Metaplex indexer and Jito’s ShredStream proxy also decode transactions, but only inside a server, a network request, a command-line tool or a wallet session. We found no function to call directly with raw bytes. They keep their source score without a cap, so they can rank above a tested project that fails. The list may be incomplete.

[compat/projects.json](compat/projects.json) records the function, the build and the pinned source or lock entry behind each result. A refresh stops when a scanned commit carries a different reader.

## Transaction inspector and migration time on December 23

The [transaction inspector](https://solpq.xyz/transactions/#inspector) sizes any mainnet signature or pasted transaction as V2 under Ed25519, FN-DSA-512 and ML-DSA-44. Its TypeScript rebuild matched the Python replay on all 7,998 non-vote transactions in 16 recent blocks.

The program table now separates transactions that a 12 KiB limit rescues from those still too large, links to real examples and has a row for transactions that list a Jito tip account. We measured the same 240 blocks again to add that row. The saved figures for the other groups did not change.

[Migration time](https://solpq.xyz/research/#migration-time) divides wallet counts by the block limits in Agave 4.5.1, which are 50,000,000 CU and 5,242,880 B of entries per 200 ms slot. That release halved the entry limit, so the Jito bundle counts, which assume 10 MiB, would halve under it.

The homepage now has an [AGENTS.md block](https://solpq.xyz/#add-to-your-repo) that maintainers can paste into their own repository, and the developer page has a GitHub Action. Both pin the scanner to the same commit. When the scanner or the repository list changes, merge that first. Then point `lib/agents.ts` and `public/solpq.yml` at the merged commit in a second pull request.

A review corrected the two Harmonic rows. They had scanned stale default branches and now follow v4.5-harmonic and v26.11-harmonic, which validators run. Neither score changed. The review also corrected the description of the Rotor figure, the Plonky3 figure and the Yellowstone Jet size note.

## Validator and benchmark coverage on December 23

The index grew from 101 to 116 repositories. The new entries are the Harmonic, FireBAM, Rakurai and Paladin validators, the Agave fork inside Frankendancer, Agave SDK, Anza SVM, Yellowstone Jet, Jito’s ShredStream proxy and Geyser plugin, and four on-chain programs or their clients. The other rows keep their commits and scores. The average rose from 49.9 to 50.3 because of the additions.

We compared the index with the 17 entries in the [client ID registry](https://github.com/solana-foundation/solana-validator-client-ids). At slot 484,870,108, clients whose source we scan reported 99.3% of active mainnet stake. Harmonic’s two clients held 30.3% and were missing before. Sig is written in Zig and Mithril in Go, which the scanner cannot read. We found no public source for Raiku. Solana Labs is archived.

Three more parsers failed all four valid V2 fixtures and passed the legacy and v0 controls. They are Harmonic Firedancer 26.11.4, FireBAM 26.12.1 and agave-transaction-view 10.1.0. Of 116 repositories, 14 have comparable runtime results.

We left out `anza-xyz/agave-runtime`, a staging fork that would count Agave twice, and projects without a commit in the past year such as Lite RPC, the Jito Rust and TypeScript RPC clients and the PostgreSQL Geyser plugin. Paladin is the exception because it has a client ID.

[data/benchmarks.json](data/benchmarks.json) now lists seven benchmarks. Their 30 figures match the raw results at pinned commits. The Jito signature times cover a whole 5-transaction bundle, which the page did not say before.

## Expanded runtime coverage on December 23

Jito TS 4.2.1 and the Wallet Standard bridge 1.1.7 each reproduced the legacy and v0 controls and failed to read all four V2 transactions. Both scores fell from 49 to 40. The average is 49.9. Of 101 repositories, 11 have comparable runtime results and 90 do not. That second group includes Solana Pay 1.2.0, whose legacy and v0 controls failed during signature verification.

At 04:26 UTC the [upstream inventory](scripts/upstream.py) covered 100 public repositories. It checked 22,210 branch names, 3,844 open PRs and 4,352 open issues. The topic filter returned 16 branches, 24 PRs and 16 issues. These are leads for review. Switchboard’s archived entry had no live inventory. Surfpool and BitGo had newer branch tips than the source snapshot. No source commit changed in this runtime refresh.

## Runtime evidence on December 23

The PQ index now reserves 30 points for passing the full V2 fixture set. The 13 entries that previously scored 100 on source alone now score 70. Of 101 repositories, 92 lack a comparable parser test and nine failed all four valid V2 fixtures. None qualifies for Broad readiness. The average changed from 70.4 to 50.3 under the [new rubric](README.md#how-readiness-is-scored). The source commits and five underlying checks stayed the same.

## Release tests on December 23

Nine parsers could not read any of the four valid V2 fixtures in any tested non-experimental build. Applying the [release cap](README.md) to the same source snapshots moved the PQ average from 74.0 to 70.4. Solflare SDK scored 100 on source, web3.js scored 80 and Kit scored 70. All three now score 40 overall. The [full table](AUDIT_SUMMARY.md) lists the versions and subtotals.

The old domain now redirects to [solpq.xyz](https://solpq.xyz/) with HTTP 308.

## Source checks on December 23

At the same revisions as the previous scan, Lean and Python compared 41,335 source files in 100 PQ repositories and 34,342 in 76 Constellation repositories. The two sets overlap. PQ also covered 2,304 manifests. Switchboard still returned 404 and retains its two archived results.

Pyth Crosschain rose from 30 to 40. Its flagged Ed25519 import was in a Rust test module. The PQ average rose from 73.9 to 74.0.

Constellation now counts the estimation step when a call both estimates and sets the compute limit. Agave, Agave Block Production and apfitzge/agave rose from 40 to 50. Jito Solana rose from 50 to 60. The average rose from 15.3 to 15.8.

[Reproduce a source check](README.md#reproduce-a-source-check) from the commit on a repository report.

## Scanner verification on December 23

Both indexes now use the same revisions for the 77 shared repositories. We rescanned 100 PQ repositories and 76 Constellation repositories. Switchboard returned 404, so both indexes keep its archived result at `2121341f`. Surfpool and Meteora DLMM advanced in the PQ index. No scores changed in either index.

Lean replayed 880 individual verdicts from the recorded matches and checked the scores and grades of all 178 rows. The [verification instructions](README.md#verify-the-published-scores) explain the scope and the archive exception.

## Second review, new address and corrected claims on December 23

The site now lives at [solpq.xyz](https://solpq.xyz/). The old address, `pq.vardek.xyz`, serves the same pages.

An independent reviewer checked the published results against the source code. The average moved from 73.6 to 73.9, and the original 77 average 74.5. Fourteen repositories changed score. None of them because of a new commit.

| Repository | Before | After | Reason |
| --- | ---: | ---: | --- |
| Firedancer | 60 | 80 | The evidence was three comments. The code sets a separate limit per version. |
| Solana Web3.js, Anza Solana SDK | 60 | 80 | Only legacy transactions use the 1,232 B limit. |
| OKX Solana Wallet SDK | 10 | 30 | Same as above. |
| Metaplex Umi | 70 | 80 | It picks the limit by version, but has no 8,192 B path for V2. |
| Kamino Lend SDK | 60 | 80 | Its own token account helper accepts PDA owners. |
| Kamino Liquidity SDK | 50 | 70 | Same as above. |
| BitGo Solana SDK | 40 | 50 | Only a benchmark script uses the 1,232 B constant. |
| Orca Whirlpools, Mango v4, Jito StakeNet | 60 | 40 | They limit transactions through `PACKET_DATA_SIZE`, which the scanner missed. |
| Mayan Swap SDK | 50 | 30 | Same as above. |
| Pyth Crosschain | 40 | 30 | Same as above, next to a separate V1 limit. |
| Hyperlane Solana | 60 | 40 | The scan now covers its relayer and token adapters. |

We also checked the research and ecosystem pages against their sources:

- SIMD-0781, SIMD-0782 and SIMD-0784 are gone from the site. The author of this index wrote them and closed all three without a merge.
- Quantum attack times are now marked as estimates for future machines. The 21 second figure is for secp256k1, the curve of Bitcoin and Ethereum.
- The Squads multisig on mainnet is listed as a test. Ethereum's choice of PQ Orbit, Phantom's key exchange figure and Solana's February 2027 targets are up to date.
- The roadmap now shows which features are active on each cluster. The Agave team wants SIMD-0742 (8 KB transactions) to wait two more releases, although the official target is still January.
- A SIMD-0772 vote takes 2,552 B in the current draft. We had 2,648 B from an older one.
- The author's own tools are labeled as unreviewed. Five that relied on closed proposals or a withdrawn sample are no longer listed.

## 24 more repositories and stricter scanner rules on December 23

The index now scores 101 repositories. The average moved from 75.5 to 73.6. The original 77 average 74.3 under the new rules.

We searched each new repository separately from the scanner and read the code behind doubtful results. An independent review then found three wrong results. Both steps turned up gaps in the scanner, so these rules changed for all repositories:

- Kit's `getSetComputeUnitPriceInstruction` and `getSetComputeUnitLimitInstruction` now count as legacy compute budget instructions. Gill, Kamino Lend and Kamino Liquidity lost 20 points each.
- Sizes written as `1_232` are now found. Solana Pay lost 20 points.
- More ways to depend on Ed25519 are now found: Curve25519 libraries, the fixed `SIGNATURE_BYTES` constant, `@noble/ed25519`, Web Crypto keys and sizes computed as signers times 64 bytes. Carbon, Jito TS and Light Protocol lost 20 points each. Token-2022, Surfpool and the Helius SDK lost 10.
- A 64-byte check on a P-256 or secp256k1 signature no longer counts as Ed25519. Turnkey gained 10 points.
- Importing the V1 `TransactionConfig` now counts as header configuration. Anchor gained 20 points. Agave, Agave Edgenet, Agave Block Production and Jito-Solana gained 10.
- A repository that picks a V1 size limit by version now gets partial credit. Helium gained 10 points.
- Fixtures, stories, Jest settings and files ending in `-test` no longer count as evidence. The 1,232 B limit of off-chain messages no longer counts as a transaction limit.

GitHub still returns 404 for Switchboard, so it keeps its last verified result under the old rules. The Constellation index keeps its 77 repositories.

The mainnet program table now has 33 programs. It adds PumpSwap, Meteora DAMM v2 and Velocity, the program that replaced Drift v2. The other 30 records did not change.

## SIMD-0723 merge and programmatic-signer PRs at 20:30 UTC on December 22

The [PQ feed](https://pq.vardek.xyz/#open-prs) now records four more items. Scores stay at 75.5 because open PRs and SIMDs outside the scored repositories contribute zero points.

- [SIMD-0723](https://github.com/solana-foundation/solana-improvement-documents/pull/723), "Remove Durable Nonces", merged at 19:32 UTC as `5000a47` after approvals from `bw-solana`, `2501babe` and `ptaffet-jump`. Anza and Firedancer reviewers said mainnet activation waits for nonce replacement tooling.
- [programmatic-signer #206](https://github.com/solana-program/programmatic-signer/pull/206), "Refactor: core program, per-scheme verify program", by `mcintyre94`. Merged Dec 21, 2026.
- [programmatic-signer #208](https://github.com/solana-program/programmatic-signer/pull/208), "Add ml-dsa-44 verifier", by `mcintyre94`. Open.
- [programmatic-signer #212](https://github.com/solana-program/programmatic-signer/pull/212), "program: verify programmatic signer PDA binding before verifier CPI", by `0xNyk`. Open.

[SIMD-0772](https://github.com/solana-foundation/solana-improvement-documents/pull/772) advanced to head `7882c0d` and stays open. [pq-key-registry #80](https://github.com/solana-program/pq-key-registry/pull/80) advanced to `201efc3` and stays open.

| Dashboard | Score | Active including drafts | Merged | Closed without merging |
| --- | ---: | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 75.5 | 83 | 14 | 20 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 15.3 | 23 | 2 | 3 |

## Firedancer TxV2 and 8 KiB PRs at 19:00 UTC

The [PQ feed](https://pq.vardek.xyz/#open-prs) now tracks two new Firedancer client PRs by `topointon-jump`. Scores stay at 75.5 because open PRs contribute zero points.

- [firedancer #13202](https://github.com/firedancer-io/firedancer/pull/13202), "firedancer: txn v2 + typed transaction signers" (SIMD-0759). Open rough draft targeting `firedancer-tx-v1-8k-size-limit-enabled` (`d651220`), with a stub `fd_mldsa44_verify` for testing against the PQ community cluster.
- [firedancer #13199](https://github.com/firedancer-io/firedancer/pull/13199), "firedancer: increase transaction v1 size limit to 8192" (SIMD-0742). Open WIP targeting `firedancer-increase-tx-v1-account-lock-limit-128` (`e9cc10f`).

| Dashboard | Score | Active including drafts | Merged | Closed without merging |
| --- | ---: | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 75.5 | 81 | 12 | 20 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 15.3 | 23 | 2 | 3 |

## Dashboard refresh at 18:51 UTC

Both scans covered the same 77 repositories. Thirteen branches advanced since the previous scan. No repository changed score. GitHub returned 404 for Switchboard, so both scans used its last verified commit, `2121341f`. We verified the other 76 branch tips.

| Dashboard | Score | Active including drafts | Merged | Closed without merging |
| --- | ---: | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 75.5 | 79 | 12 | 20 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 15.3 | 23 | 2 | 3 |

Kit [#2295](https://github.com/anza-xyz/kit/pull/2295) and [#2297](https://github.com/anza-xyz/kit/pull/2297) merged into `experimental/tx-v2`. The scanner reads Kit’s `main` branch. [Agave block production #136](https://github.com/anza-xyz/agave-block-production/pull/136) also merged into a separate branch. The tracker records all three merges and five Kit closures. Open PRs contribute zero points.

All 30 mainnet program records matched at finalized slot 484,705,731. We verified the 12 archived Edgenet receipts and the saved replay. Edgenet still returned the baseline RPC format.

## Client milestones at 14:30 UTC

The [PQ feed](https://pq.vardek.xyz/#open-prs) now tracks two core client PRs. Scores stay at 75.5. Open PRs add zero points, and the merge came after the scanned Firedancer commit.

- [agave #17235](https://github.com/anza-xyz/agave/pull/17235), "SIMD-0741: Remove Transaction V0", by `2501babe`. It is open. It was opened on Dec 2, 2026 and is newly added to the feed today.
- [firedancer #13188](https://github.com/firedancer-io/firedancer/pull/13188), "ballet: add ML-KEM-768", by `ripatel-fd`. `topointon-jump` approved it, and it merged at 13:53 UTC on Dec 22, 2026 as [`b960f1e`](https://github.com/firedancer-io/firedancer/commit/b960f1ed48b4520b9e6b6dca4d6dddfd0513518c). The PR commit is [`bdd2657`](https://github.com/firedancer-io/firedancer/commit/bdd26579ea50637c57dc0476fc95d79547286040).

Firedancer also opened [issue #13187](https://github.com/firedancer-io/firedancer/issues/13187), "TXv2 support", by `ripatel-fd` at 12:55 UTC. It is open. The feed lists PRs only, so this issue is recorded here.

| Dashboard | Score | Active | Merged | Closed without merging |
| --- | ---: | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 75.5 | 87 | 9 | 15 |

## Earlier: Kit wire size correction

Replaying the same 77 commits raised the PQ score from 75.3 to 75.5. Only Kit changed, from 60 to 70. Its [size check](https://github.com/anza-xyz/kit/blob/f905808ae3f546c877caf2b45e64d915356cba04/packages/transactions/src/transaction-size.ts#L56-L63) gives v1 transactions [4,096 bytes](https://github.com/anza-xyz/kit/blob/f905808ae3f546c877caf2b45e64d915356cba04/packages/transactions/src/transaction-size-limits.ts#L29). That earns partial credit. The scanned commit lacks an 8,192-byte v2 path. The scanner also excludes the separate hardware wallet limit for off-chain messages.

## Starkraft and wallet recovery

The [Starkraft listing](https://pq.vardek.xyz/#starkraft) tracks [PR #7](https://github.com/blueshift-gg/starkraft/pull/7) at [`4042f62`](https://github.com/blueshift-gg/starkraft/pull/7/commits/4042f6211e54694ebf2adc31f73a77b2d6b95b42). The new test checks that verification rejects trailing data when a proof ends exactly at a window boundary. Starkraft is an unscored prototype. Recording a migration does not move funds.

The [recovery comparison](https://pq.vardek.xyz/#wallet-recovery) now reflects the 74-byte registry account introduced by [registry PR #67](https://github.com/solana-program/pq-key-registry/pull/67). The PR moved to merged history. Its merge came after the scanned registry commit, so this update leaves both scores unchanged.

| Dashboard | Score | Active | Merged | Closed without merging |
| --- | ---: | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 75.5 | 86 | 8 | 15 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 15.3 | 23 | 2 | 3 |

## Earlier refresh at 03:06 UTC

At 03:06 UTC I added two Dec 22, 2026 upstream contributions to the [PQ dashboard](https://pq.vardek.xyz/#open-prs). Published scores stay at **75.3/100** for [post-quantum readiness](data/scoreboard.json) and **15.3/100** for [Constellation readiness](data/constellation.json). Open PRs contribute zero points to the published averages.

The PQ feed now tracks [pq-key-registry #79](https://github.com/solana-program/pq-key-registry/pull/79), which fixes [issue #75](https://github.com/solana-program/pq-key-registry/issues/75). Commit `1c41994` is SSH-verified. The change switches spend authorization to compact Merkle proofs through shared `verify_key_compact` for the on-chain program and the runtime. Default-set spend sizes move from 3,901 B to 3,805 B for ML-DSA-44, from 1,818 B to 1,722 B for FN-DSA-R3-512, and from 8,057 B to 7,929 B for SLH-DSA-SHA2-128s. Remaining room in a 4,096 B v1 transaction grows from 195 B to 291 B. The PR reports 18/18 interface tests, 21/21 clients/keys tests, and strict clippy/rustdoc. The PR base `c9fedb99` differs from the scanned registry commit `2230e07d`, so the feed records that the base differs from the scan.

The PQ feed also tracks [starkraft #7](https://github.com/blueshift-gg/starkraft/pull/7), which fixes [issue #6](https://github.com/blueshift-gg/starkraft/issues/6). Commit `9f40a30` is SSH-verified. The change enforces streaming mode (`WRONG_MODE`) and hash-chain exhaustion (`h.chain == [0; 32]`) in `Finalize`, and rejects early `StepResult::Complete` with trailing buffer bytes (`VerifyError::TrailingData`) in `VerifyBuffered`. The PR reports `cargo-build-sbf`, Mollusk SVM adversarial, substitution, buffered, and mollusk tests, 78 workspace tests, and clippy. Starkraft sits outside the scored repositories.

| Dashboard | Active | Merged | Closed without merging |
| --- | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 82 | 6 | 13 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 24 | 2 | 2 |

The PQ feed has 82 active PRs out of 101 tracked. [Constellation](https://pq.vardek.xyz/constellation/#open-prs) still has 24 active out of 28. Both counts include drafts.

### Earlier refresh at 00:57 UTC

At 00:57 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [Post-quantum readiness](data/scoreboard.json) held at **75.3/100** and [Constellation readiness](data/constellation.json) held at **15.3/100**. We verified 76 branch tips. Each matched the 00:44 scan. Both scans used Switchboard’s last verified commit, `2121341f`, because GitHub returned 404.

Four SIMD PRs closed. Their discussions remain open for feedback. Active counts include drafts.

| Dashboard | Active | Merged | Closed without merging |
| --- | ---: | ---: | ---: |
| [Post-quantum](https://pq.vardek.xyz/#open-prs) | 80 | 6 | 13 |
| [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | 24 | 2 | 2 |

| Closed PR | Discussion |
| --- | --- |
| [#781](https://github.com/solana-foundation/solana-improvement-documents/pull/781) | [PQ witness separation and byte-weighted fees](https://github.com/solana-foundation/solana-improvement-documents/discussions/785) |
| [#782](https://github.com/solana-foundation/solana-improvement-documents/pull/782) | [Q-Day cutover and recovery](https://github.com/solana-foundation/solana-improvement-documents/discussions/786) |
| [#784](https://github.com/solana-foundation/solana-improvement-documents/pull/784) | [Transaction size limit](https://github.com/solana-foundation/solana-improvement-documents/discussions/787) |
| [#788](https://github.com/solana-foundation/solana-improvement-documents/pull/788) | [SHAKE256 syscall](https://github.com/solana-foundation/solana-improvement-documents/discussions/789) |

We verified 30 [mainnet program records](public/mainnet-exposure.json) at finalized slot 484,407,955, checked 12 archived Edgenet transactions and validated the [saved replay](replay/report.md) against its original sample of 1,000 transactions.

### Earlier refresh at 00:44 UTC

At 00:44 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [Post-quantum readiness](data/scoreboard.json) held at **75.3/100** and [Constellation readiness](data/constellation.json) held at **15.3/100**. All 76 available branch tips matched the 00:24 scan. GitHub returned 404 for Switchboard, so both scans used its last verified commit, `2121341f`.

The [PQ dashboard](https://pq.vardek.xyz/#open-prs) now tracks [Surfpool #1052](https://github.com/solana-foundation/surfpool/pull/1052). It fixes how `getRecentPrioritizationFees` reads V1 transaction fees. The proposed merge raises Surfpool’s PQ score from 80 to 100 and leaves its Constellation score at 30. Open PRs contribute zero points to the published averages.

The PQ feed has 84 active PRs out of 99 tracked. [Constellation](https://pq.vardek.xyz/constellation/#open-prs) has 24 active out of 28. Both counts include drafts.

We verified all 30 [mainnet program records](public/mainnet-exposure.json) at finalized slot 484,404,491, checked 12 archived Edgenet transactions and validated the [saved replay](replay/report.md) against its original sample of 1,000 transactions.

### Benchmark receipts

Five Dec 22, 2026 primary-source receipts are on the index: Jito bundles at `4e860363`, Falcon-512 differential fuzzing, Firedancer QUIC and Rotor at `f37f01eb`, STARK vote aggregation (a step Quantumglow avoids), and the SIMD-0772 verifier at `008d6ffe` (13/13 tests, 0 divergences across 7 interoperability cases). Measured figures and modeled figures are labeled separately. The 75.3 average is unchanged.

### Earlier refresh at 00:24 UTC

At 00:24 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [Post-quantum readiness](data/scoreboard.json) held at **75.3/100** and [Constellation readiness](data/constellation.json) held at **15.3/100**. No repository changed score.

We verified 76 branch tips. Two advanced since the December 21 scan at 23:52 UTC.

| Repository | New commit | PQ | Constellation |
| --- | --- | ---: | ---: |
| Agave mainnet validator | [`0b6de5d0`](https://github.com/anza-xyz/agave/commit/0b6de5d0ed850f96f604558d578a1c5810d58ad8) | 70 | 40 |
| Firedancer | [`606260d2`](https://github.com/firedancer-io/firedancer/commit/606260d24e83ee3cffe1ac8203330873b6014466) | 60 | 10 |

GitHub returned 404 for the Switchboard Solana SDK. Both scanners used the last verified commit, `2121341f`.

The [PQ dashboard](https://pq.vardek.xyz/#open-prs) shows 83 active pull requests out of 98 tracked. [Constellation](https://pq.vardek.xyz/constellation/#open-prs) shows 24 active out of 28. Both active counts include drafts. Pending changes contribute zero points to both averages.

All 30 [mainnet program records](public/mainnet-exposure.json) matched at finalized slot 484,398,732. We also verified 12 archived Edgenet transactions and checked the [saved replay](replay/report.md) against its original sample of 1,000 transactions.

## December 21, 2026

At 23:52 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [PQ readiness](data/scoreboard.json) rose from 75.1 to 75.3. [Constellation readiness](data/constellation.json) held at 15.3. Four repositories changed scores at the same commits after we corrected the scanner.

| Repository | PQ points | Evidence |
| --- | --- | --- |
| Helium Program Library | 10 → 30 | The [V1 builder](https://github.com/helium/helium-program-library/blob/abf491d032c769bc94779b41d17cd9923527c479/packages/spl-utils/src/v1Transaction.ts#L184-L197) passes its resource settings to Kit’s `setTransactionMessageConfig`. |
| Kamino Lend SDK | 70 → 80 | [The buffer conversion](https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/market.ts#L1114) serializes a number with `bn.js`. |
| Raydium SDK V2 | 70 → 80 | The [V1 builder](https://github.com/raydium-io/raydium-sdk-V2/blob/50aba7c43ae9136e1dda3e71281c15f1a6d62555/src/common/txTool/buildV1Tx.ts#L116) already sets the priority fee in lamports. [PR #246](https://github.com/raydium-io/raydium-sdk-V2/pull/246) switches to a combined setter. |
| Surfpool | 100 → 80 | The previous [header example](https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/rpc/full.rs#L3517) lives in a test. The [scenario builder](https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/scenarios/protocols/phoenix-eternal/v1/state_builder.rs#L489) sets a legacy compute limit. |

The fee check looks for direct configuration in source. It can miss delegated behavior such as [Surfpool’s fee calculation](https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/surfnet/svm.rs#L2337-L2347). The score cannot establish runtime compatibility.

We verified 76 branch tips. Firedancer advanced to `f37f01eb` without changing either score. GitHub returned 404 for Switchboard, so both scans used its last verified commit `2121341f`.

The refresh covers 98 PQ and 28 Constellation PRs. Both dashboards now let readers search the history and filter by repository point change. Pending proposals add zero points to the published averages.

The [mainnet report](public/mainnet-exposure.json) records a newer Jupiter v6 deployment at slot 484,256,245. All 30 programs kept their previous upgrade authorities. We rechecked the records at finalized slot 484,388,512 and verified 12 archived Edgenet transactions.

### Earlier refresh at 23:03 UTC

The PQ scanner counted [Orca’s inline comment](https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/transactions/constants.ts#L4) as a hardcoded transaction size. The code imports `PACKET_DATA_SIZE` from web3.js. Only the comment says `1232`. The wire check now ignores comments and quoted text in JavaScript and TypeScript.

Orca’s PQ score rose from 40 to 60 at the same commit. This correction accounts for the entire increase in [PQ readiness](data/scoreboard.json) from 74.8 to 75.1. It does not establish that Orca supports larger transactions. [Constellation readiness](data/constellation.json) held at 15.3.

At 23:03 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md) and checked 98 PQ and 28 Constellation pull requests. We verified 76 branch tips. Firedancer advanced to `7574d6a9` with both scores unchanged. GitHub returned 404 for Switchboard, so both scans used its last verified commit `2121341f`.

### Earlier refresh at 22:34 UTC

The [Constellation feed](https://pq.vardek.xyz/constellation/#open-prs) now lists [Wallet Standard #106](https://github.com/anza-xyz/wallet-standard/pull/106) under Confirmation. The fix makes the wallet adapter reject a transaction when confirmation reports an execution error. The scanner gives Wallet Standard 0 points on both `master` and the proposed merge. This change adds no points to the projection.

At 22:34 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md) at the same revisions as the previous scan. [PQ readiness](data/scoreboard.json) held at 74.8 and [Constellation readiness](data/constellation.json) held at 15.3. We verified 76 branch tips. GitHub returned 404 for Switchboard, so both scans used its last verified commit `2121341f`.

The refresh covers 98 PQ pull requests (83 active, 15 resolved) and 28 Constellation pull requests (24 active, 4 resolved). Active counts include drafts.

### Earlier refresh at 22:13 UTC

At 22:13 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [PQ readiness](data/scoreboard.json) held at 74.8 and [Constellation readiness](data/constellation.json) held at 15.3. Agave advanced to `d5ccbf3a` and Firedancer to `4ffe3ebf`. Neither changed score. We verified 76 branch tips. GitHub returned 404 for Switchboard, so both scans used its last verified commit `2121341f`.

The refresh covers 98 PQ pull requests (83 active, 15 resolved) and 27 Constellation pull requests (23 active, 4 resolved). The [Constellation feed](https://pq.vardek.xyz/constellation/#open-prs) now tracks [Raydium CLMM #208](https://github.com/raydium-io/raydium-clmm/pull/208). It preserves the transaction signature on RPC errors and lets users limit rebroadcasts. The compute budgets filter now includes [#207](https://github.com/raydium-io/raydium-clmm/pull/207), which estimates how much compute a liquidity change needs.

Raydium CLMM scores 10 on its default branch and 30 in either merge preview. The projection counts the largest gain per repository once. Neither open PR contributes to the published averages.

### Earlier refresh at 21:47 UTC

At 21:47 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [PQ readiness](data/scoreboard.json) held at 74.8 and [Constellation readiness](data/constellation.json) held at 15.3. Agave advanced to `b2b6b066` and Firedancer to `3194c6c7`. Neither changed score. We verified 76 branch tips and used Switchboard’s last verified commit `2121341f` because GitHub returned 404.

We checked 98 PQ pull requests (83 active, 15 resolved) and 26 Constellation pull requests (22 active, 4 resolved). The [Constellation feed](https://pq.vardek.xyz/constellation/#open-prs) now tracks [marginfi #799](https://github.com/0dotxyz/marginfi-v2/pull/799). It preserves the transaction signature when an RPC call fails and lets users limit rebroadcasts.

GitHub’s proposed merge raises marginfi’s Constellation score from 30 to 50. Its separate [V1 proposal, #798](https://github.com/0dotxyz/marginfi-v2/pull/798), raises its projected PQ score from 80 to 100. Both PRs are open and contribute zero points to the published averages.

### Earlier refresh at 21:09 UTC

At 21:09 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md) at the same commits as the 20:46 UTC scan. [PQ readiness](data/scoreboard.json) rose from 74.2 to 74.8. [Constellation readiness](data/constellation.json) held at 15.3. The scanner corrections account for the entire increase.

| Repository | PQ score | Why the wire check changed |
| --- | ---: | --- |
| [Kora](https://github.com/solana-foundation/kora/blob/d2ab5a78d7f895acdb3d645356ac2184b4122895/crates/lib/src/transaction/transaction.rs#L111-L116) | 80 → 100 | Kora selects the V1 limit before falling back to 1,232 bytes for legacy and v0 transactions. |
| [Shipstern](https://github.com/solana-rpc/shipstern/blob/8646ee67f5132172edd02e4427e207f2fa1152d4/crates/jetstreamer-source/src/lib.rs#L2465-L2473) | 70 → 90 | A regression test requires fixtures larger than 1,232 bytes. |
| [Surfpool](https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/rpc/utils.rs#L149-L158) | 90 → 100 | Tests check legacy and v0 error messages. Production code selects the limit by version. |

The wire check ignores Rust test blocks and quoted text. It still flags legacy limits used outside the version switch, including references from another crate. Passing this check alone does not establish support for 8,192-byte TxV2 transactions.

Both scans used 76 verified branch tips, including the Agave Edgenet branch. GitHub returned 404 for Switchboard, so the scanners used a local copy of its last verified commit `2121341f`. Both exports flag this exception with `source_note`.

We checked 98 PQ pull requests (83 active, 15 resolved) and 25 Constellation pull requests (21 active, 4 resolved). [Solend #228](https://github.com/solendprotocol/solana-program-library/pull/228) joins the [Constellation feed](https://pq.vardek.xyz/constellation/#open-prs). It checks the original signature after an uncertain RPC submission and lets the operator limit rebroadcasts.

GitHub’s proposed merge scores 40 against Solend’s current 20. The projection still uses [#227](https://github.com/solendprotocol/solana-program-library/pull/227), which scores 50, because it takes the largest gain per repository. Open PRs add zero points to the published averages.

### Earlier refresh at 20:46 UTC

At 20:46 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md). [PQ readiness](data/scoreboard.json) held at 74.2 and [Constellation readiness](data/constellation.json) held at 15.3. Agave advanced to `4f9b5c51`, Firedancer to `1c603e59` and Manifest to `10054177`. All three kept their previous scores on both indexes.

We checked 98 PQ pull requests (83 active, 15 resolved) and 24 Constellation pull requests (20 active, 4 resolved). Four open PRs joined the feeds. Each row compares the scanned repository with GitHub’s proposed merge. Open PRs add zero points to the published averages.

| Pull request | Index | Proposed change | Repository score |
| --- | --- | --- | ---: |
| [Kamino #92](https://github.com/Kamino-Finance/kliquidity-sdk/pull/92) | [PQ](https://pq.vardek.xyz/#open-prs) | Keep pool and Kamino reward accounts separate when closing a strategy | 70 → 90 |
| [Solend #227](https://github.com/solendprotocol/solana-program-library/pull/227) | [Constellation](https://pq.vardek.xyz/constellation/#open-prs) | Cap redemption priority fees using simulated compute usage | 20 → 50 |
| [Squads #215](https://github.com/Squads-Protocol/v4/pull/215) | Constellation | Check reviewed blockhashes and limit RPC retries | 20 → 40 |
| [PQ Key Registry #76](https://github.com/solana-program/pq-key-registry/pull/76) | Constellation | Check offline blockhashes and limit RPC retries | 0 → 20 |

The projection takes the largest gain per repository in each index. Kamino #92 replaces the 10-point gain from [#91](https://github.com/Kamino-Finance/kliquidity-sdk/pull/91) in the projection. Squads #215 ties the 20-point gain from [#214](https://github.com/Squads-Protocol/v4/pull/214), so the projection counts that gain once.

### Earlier refresh at 20:20 UTC

We checked 97 PQ pull requests (82 active, 15 resolved) and 21 Constellation pull requests (17 active, 4 resolved). [Agave Block Production #106](https://github.com/anza-xyz/agave-block-production/pull/106) merged into a development branch. The scanner still reads `master`.

Three proposals joined the [PQ feed](https://pq.vardek.xyz/#open-prs). Each gained 20 repository points in a separate local trial merge against the scanned commit. The dashboard excludes these trials from its pending projection because GitHub’s merge previews use different base commits. Open PRs add zero points to the published averages.

| Proposal | Scanned commit | PR head | Local PQ result |
| --- | --- | --- | --- |
| [Solana SDK #1137](https://github.com/anza-xyz/solana-sdk/pull/1137) adds typed signers and ML-DSA-44 support | `05d5c16d` | `276d032a` | 60 → 80 |
| [Agave #17579](https://github.com/anza-xyz/agave/pull/17579) generates typed signer seeds | `cc5383bc` | `f68d0b03` | 70 → 90 |
| [Turnkey #1702](https://github.com/tkhq/sdk/pull/1702) adds ML-DSA-44 API key stamping | `2b124645` | `94a4b62b` | 80 → 100 |

Both Anza proposals are drafts. Turnkey targets `landon/api-sync`, the head branch of [#1703](https://github.com/tkhq/sdk/pull/1703). That parent alone scored 80. The API key change does not establish support for signing Solana transactions.

## What moved the average

| Snapshot | Total points | Average out of 100 |
| --- | ---: | ---: |
| Previous results | 5,470 | 71.0 |
| Previous commits scored with the 08:27 scanner | 5,610 | 72.9 |
| December 21 at 08:27 UTC | 5,640 | 73.2 |
| December 21 at 11:41 UTC | 5,670 | 73.6 |
| December 21 at 15:22 UTC | 5,670 | 73.6 |
| December 21 at 19:19 UTC | 5,710 | 74.2 |
| December 21 at 20:20 UTC | 5,710 | 74.2 |
| December 21 at 20:46 UTC | 5,710 | 74.2 |
| December 21 at 21:09 UTC | 5,760 | 74.8 |

### Earlier refresh at 19:19 UTC

Token-2022, MagicBlock, Mayan and marginfi TS each gained 10 points at unchanged commits. The scanner previously counted error declarations and imports, quoted names and optional guards as evidence of owner rejection. It now checks for a negative curve test and a rejection in that branch. Each of these four repositories still has a mix of ATA calls with and without explicit support for off-curve owners.

Seven PQ branch tips and five Constellation branch tips changed since their previous scans. None of those changes moved the scores.

### Earlier refresh at 15:22 UTC

Seven branches changed since 11:41 UTC. We rescanned those revisions and reused the results for 70 identical commits. All scores stayed the same. We also verified 44 tracked PRs. [PQ Key Registry #68](https://github.com/solana-program/pq-key-registry/pull/68) merged, leaving 43 open, including [#67](https://github.com/solana-program/pq-key-registry/pull/67), which moved out of draft.

### Earlier refresh at 11:41 UTC

We rescanned five changed branches and reused the results for 72 identical commits. [Meteora DLMM #337](https://github.com/MeteoraAg/dlmm-sdk/pull/337) moved the SDK to Solana Kit. Its score rose from 50 to 80 as the SDK and off-curve checks improved. The other four updates left scores unchanged.

### Earlier refresh at 08:27 UTC

Nine repositories changed commits. We fetched their previous revisions and scored them again, reusing the current results for the 68 identical revisions. Only [Meteora DAMM v2](https://github.com/MeteoraAg/damm-v2-sdk/compare/d61099ffc15433749ae059fcb55c7e807ed214e3...8a4fd4f6d21a758cc3e7044e425f98f3cd4f27d0) changed score under the same rules. Its move to Solana Kit took it from 70 to 100 on the static checks.

The other 140 points reflect differences between the earlier snapshot and the current scanner, including validator handling. The scanner follows simple local ATA helpers that explicitly default to allowing off-curve owners, separates version flags from wire and configuration evidence, and checks for fixed signature sizes beyond the first displayed examples. It skips symbolic links and collects evidence in a stable order.

## Proposed SDK changes

These examples compare the scanned commits with proposed patches. The index excludes pending changes.

| Pull request | Scanned | Patched | Regression covered |
| --- | ---: | ---: | --- |
| [Phoenix #184](https://github.com/Ellipsis-Labs/phoenix-sdk/pull/184) | 70 | 80 | Create a trader token account or prepare a devnet airdrop for a PDA. |
| [Streamflow #391](https://github.com/streamflow-finance/js-sdk/pull/391) | 60 | 70 | Derive the default receiver using the selected token program for wallets and PDAs. |
| [MagicBlock #376](https://github.com/magicblock-labs/ephemeral-rollups-sdk/pull/376) | 60 | 60 | Send a public SPL transfer to a PDA while keeping source validation. Other paths still trigger the check. |
| [Token-2022 #1712](https://github.com/solana-program/token-2022/pull/1712) | 60 | 80 | Build, simulate and send V1 token transactions with explicit limits and priority fees. |
| [Raydium CLMM #206](https://github.com/raydium-io/raydium-clmm/pull/206) | 70 | 90 | Support V1 swaps and position creation while preserving legacy messages. |

The scanner credits V1 message configuration under `txv2_config`. Token-2022 #1712 and Raydium CLMM #206 support Solana V1 transactions with a 4,096-byte limit. This check alone cannot establish compatibility with post-quantum V2 transactions.

[Phoenix #183](https://github.com/Ellipsis-Labs/phoenix-sdk/pull/183) separately fixes the test fixture that prevented the existing TypeScript suite from compiling. The dashboard excludes that fixture-only change.

## Other checks

- The [replay](replay/report.md) covers 1,000 distinct confirmed transactions. All 200 sampled Drift transactions failed on-chain. Their serialized sizes are useful for the model, but the sample cannot establish execution success or network-wide rates.
- All 30 [mainnet program records](public/mainnet-exposure.json) matched the original deployment metadata at finalized slot 484,133,892. At finalized slot 484,339,094, the only change was a newer Jupiter v6 deployment at slot 484,256,245. Its upgrade authority stayed the same. The dated study retains the original observation.
- The 12 archived benchmark receipts still showed successful execution on Edgenet 5.0.0-alpha.2. We sent no new transactions. Historical benchmarks and research retain their original dates.
