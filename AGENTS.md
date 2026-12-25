# SolPQ for Solana maintainers

Use this guide to review a specific Solana change with the [SolPQ index](https://solpq.xyz/). The [developer guide](https://solpq.xyz/developers/) generates commands for each indexed project.

To add these checks to another repository, copy the short [AGENTS.md block](https://solpq.xyz/#add-to-your-repo) instead of this whole guide.

## Start with the evidence

Use Git and Python 3.11 or newer. Run the following from a reviewed checkout of [solana-pq-readiness](https://github.com/0xNyk/solana-pq-readiness). Replace `anza-xyz/agave` with the upstream repository and `../agave` with the full local checkout. Use the upstream name for forks so validator rules and monorepo filters stay consistent.

```sh
python3 solpq.py report anza-xyz/agave
python3 solpq.py check ../agave --repo anza-xyz/agave --base HEAD
```

- `report` reads this clone’s bundled snapshot. Record `generated_at`, `head_sha`, `score`, `runtime_status` and any `runtime_evidence` or `source_note`. Every repository is scored out of 100 (`max_score = 100`, where 100 = fully quantum ready). The scanner scales `source_score` out of 100 to `source_points` out of 50 (10/5/0 per check). The other 50 points require a complete V2 8 KiB test pass (`runtime_points` = 20), 12 KiB wire support without an 8 KiB cap (`kib12_points` = 10, requires V2 pass), and verified end-to-end PQ signing/verification (`pq_runtime_points` = 20, requires V2 pass). A repository with `no_reader` has nothing to test for runtime, receives grade `SOURCE` (50 source max out of 100), and is left out of the average. A failed reader or library caps the score at 30. Distinguish an untested build from a failed one. Compare with [the live feed](https://solpq.xyz/data.json) if the date matters.
- `check` scans tracked files as they exist on disk, including edits and deletions, plus non-ignored untracked files. It skips symlinks, submodules and the scanner’s usual excluded paths. A local scan can use an unlisted owner/repository with generic rules. No project build or wallet is needed.
- Local evidence contains paths and line numbers. Read the surrounding implementation before proposing a change. A pass can mean no matching pattern was found. A source score cannot establish runtime compatibility.
- For a reproducible snapshot comparison, install the [pinned Lean toolchain](https://github.com/0xNyk/solana-pq-readiness#verify-the-published-scores) and run `python3 -m verification.replay anza-xyz/agave`. This fetches the published commit. Add `--lean` to a local check for the available extraction and verdict checks.

## Review a pull request

Pin the scanner revision in CI. Use a clean target checkout at the PR head with its base commit available locally. Set `BASE_SHA` to the PR base commit. HEAD alone compares the working tree with its latest commit and misses committed PR changes.

```sh
python3 solpq.py check ../agave --repo anza-xyz/agave \
  --base "${BASE_SHA:?set the PR base SHA}" --fail-on-regression --json
```

Read `checks.<key>.status`, `points`, `summary`, `fix` and `evidence`. A comparison includes `base_sha`, `base_source_score`, signed `point_changes` and `regressions`. The gate returns 1 for any check that loses points, even if another check improves. A successful scan returns 0 unless the gate fires. Usage and scan errors return 2. Keep stderr separate from JSON. Treat local paths as private when sharing artifacts.

## Choose the evidence for your change

- For 12 KiB work, [install the locked dependencies](https://github.com/0xNyk/solana-pq-readiness#test-the-12-kib-target) and run `python3 compat/run.py --boundaries`. Record the SDK build, signer count, byte length and first failing step. Distinguish the 8,192 B Edgenet limit from the 12,288 B model. An offline round trip gives no evidence of validator acceptance.
- For Constellation, add `--index constellation` to `report` or `check`. Use `--base HEAD --lean --fail-on-regression --json` on a working tree or supply the PR base commit in CI. Inspect source order for compute adjustments and bundle confirmations. The five source checks measure code patterns. They cannot establish delivery or ordering under multiple proposers.

## Verify the affected behavior

| Work area | Evidence to collect |
| --- | --- |
| Validator or RPC | Check version-specific size handling and legacy compatibility. Use the [Edgenet probe](https://github.com/0xNyk/solana-pq-readiness#edgenet-validator-compatibility) for finalized RPC responses. Distinguish format acceptance from successful execution. |
| SDK or wallet | Run [saved wires](https://github.com/0xNyk/solana-pq-readiness/blob/main/compat/wires.json) through the changed build. Record the parser version, decode outcome and byte round trip separately. Compare the [release matrix](https://solpq.xyz/transactions/#code-matrix). |
| Program or token client | Verify intended owner types and account derivation. Preserve authority checks and add positive and negative regression tests. |
| Fees and compute | Check the selected message version, fee units and compute limit on the serialized transaction. Compare with the [size simulator](https://solpq.xyz/transactions/#simulator). |

Report the upstream name, scanned commit, working-tree changes, base revision, affected check, file and line, command, observed result and remaining uncertainty. A saved release failure still applies to that tested build until retested. Keep local experiments separate from published measurements.

## When changing SolPQ itself

Run `python3 -m unittest tests.test_cli` for CLI changes and `python3 verification/check.py` for snapshot changes. For web changes run `pnpm typecheck`, `pnpm build` and `pnpm exec playwright test`. Keep fixtures, scanner rules, Lean decisions and public explanations aligned. Use the [full refresh workflow](https://github.com/0xNyk/solana-pq-readiness#data-and-reports) only when updating the published index.
