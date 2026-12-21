# Readiness refresh, December 21, 2026

The [77-repository scan](AUDIT_SUMMARY.md) completed at 08:27 UTC. It found 38 Ready, 30 Partial, 6 At risk and 3 Broken. Each [source record](data/scoreboard.json) includes the commit used for the five static checks. The grading thresholds stayed the same.

## What moved the average

| Snapshot | Total points | Average out of 100 |
| --- | ---: | ---: |
| Previous results | 5,470 | 71.0 |
| Previous commits scored with the current scanner | 5,610 | 72.9 |
| Current commits scored with the current scanner | 5,640 | 73.2 |

Nine repositories changed commits. We fetched their previous revisions and scored them again, reusing the current results for the 68 identical revisions. Only [Meteora DAMM v2](https://github.com/MeteoraAg/damm-v2-sdk/compare/d61099ffc15433749ae059fcb55c7e807ed214e3...8a4fd4f6d21a758cc3e7044e425f98f3cd4f27d0) changed score under the same rules. Its move to Solana Kit took it from 70 to 100 on the static checks.

The other 140 points reflect differences between the earlier snapshot and the current scanner, including validator handling. The scanner follows simple local ATA helpers that explicitly default to allowing off-curve owners, separates version flags from wire and configuration evidence, and checks for fixed signature sizes beyond the first displayed examples. It skips symbolic links and collects evidence in a stable order.

## Proposed SDK changes

These are local comparisons against the scanned commits. The index excludes all pending changes.

| Pull request | Scanned | Patched | Regression covered |
| --- | ---: | ---: | --- |
| [Phoenix #184](https://github.com/Ellipsis-Labs/phoenix-sdk/pull/184) | 70 | 80 | Create a trader token account or prepare a devnet airdrop for a PDA. |
| [Streamflow #391](https://github.com/streamflow-finance/js-sdk/pull/391) | 60 | 70 | Derive the default receiver using the selected token program for wallets and PDAs. |
| [MagicBlock #376](https://github.com/magicblock-labs/ephemeral-rollups-sdk/pull/376) | 50 | 50 | Send a public SPL transfer to a PDA while keeping source validation. Other paths still trigger the check. |

Together those patches would score 5,660 points, or 73.5 on average, if all other code stayed fixed. [Phoenix #183](https://github.com/Ellipsis-Labs/phoenix-sdk/pull/183) separately fixes the test fixture that prevented the existing TypeScript suite from compiling. The dashboard tracks the three compatibility PRs and excludes the fixture-only change.

## Other checks

- The [replay](replay/report.md) covers 1,000 distinct confirmed transactions. All 200 sampled Drift transactions failed on-chain. Their serialized sizes are useful for the model, but the sample cannot establish execution success or network-wide rates.
- All 30 [mainnet program records](public/mainnet-exposure.json) matched the original deployment metadata at finalized slot 484,133,892. The original observation time and later verification time are recorded separately.
- The 12 archived benchmark receipts still showed successful execution on Edgenet 5.0.0-alpha.2. We sent no new transactions. Historical benchmarks and research retain their original dates.
