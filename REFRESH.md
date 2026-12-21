# Readiness refresh, December 21, 2026

At 20:20 UTC we rescanned [77 repositories](AUDIT_SUMMARY.md) at the same revisions for both indexes. [PQ readiness](data/scoreboard.json) held at 74.2 and [Constellation readiness](data/constellation.json) held at 15.3. Only Agave advanced, to `cc5383bc`. Its scores stayed at 70 and 40 respectively.

Both scans used 76 verified branch tips, including the Agave Edgenet branch. GitHub returned 404 for Switchboard, so the scanners used a local copy of its last verified commit `2121341f`. Both exports flag this exception with `source_note`.

## Contribution history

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
| Previous commits scored with the current scanner | 5,610 | 72.9 |
| December 21 at 08:27 UTC | 5,640 | 73.2 |
| December 21 at 11:41 UTC | 5,670 | 73.6 |
| December 21 at 15:22 UTC | 5,670 | 73.6 |
| December 21 at 19:19 UTC | 5,710 | 74.2 |
| December 21 at 20:20 UTC | 5,710 | 74.2 |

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
- All 30 [mainnet program records](public/mainnet-exposure.json) matched the original deployment metadata at finalized slot 484,133,892. The original observation time and later verification time are recorded separately.
- The 12 archived benchmark receipts still showed successful execution on Edgenet 5.0.0-alpha.2. We sent no new transactions. Historical benchmarks and research retain their original dates.
