# Helius LaserStream mainnet PQ congestion benchmark (TxV2 + ML-DSA-44)

This harness reads mainnet blocks from Helius, rebuilds every non-vote transaction as a TxV2 message with ML-DSA-44 signers, and reports which transactions would exceed the 8,192 B and 12,288 B caps. It lives in [replay/laserstream/](./) of [0xNyk/solana-pq-readiness](https://github.com/0xNyk/solana-pq-readiness) and uses the same byte model as [replay/blocks.py](../blocks.py).

Three modes share one decoder and byte model.

| Mode | Access | Source |
|---|---|---|
| `--mode offline` | No key | 20 saved transactions from 18 slots |
| `--mode rpc-sample` | Standard Helius key | Helius mainnet JSON-RPC `getBlock` (finalized), latest N produced blocks |
| `--mode laserstream` | once the key is on Business or Professional (mainnet LaserStream) | Helius LaserStream gRPC block subscription (`blocks` filter, `includeTransactions: true`) |

Status on Dec 26, 2026: `rpc-sample` ran on 3 live mainnet blocks (slots 486033778 through 486033780). The TypeScript rows matched the Python `measure()` reference on 864 of 864 non-vote transactions, with 0 mismatches. A `laserstream` probe against `laserstream-mainnet-fra` was refused by Helius with `Unsupported plan type`. The harness is ready for 1,000-block LaserStream runs once Helius Business is active on the key.

## Setup

From the repository root, with Node.js 20 or newer:

```sh
cd replay/laserstream
npm ci --ignore-scripts
```

## Replay saved transactions offline

```sh
npm run bench:offline -- --rows
```

Open the Markdown report in `out/` to compare five signer scenarios. The JSON report and rows file contain the same run’s measurements. No network or Helius key is needed after installation. In offline reports, each entry in `blocks` groups selected examples from one slot. These examples cannot establish mainnet overflow rates.

[Browse the saved transactions](https://solpq.xyz/transactions/#saved-replay) or [download the rows](https://solpq.xyz/replay-rows.json). The browser groups examples by modeled size for the selected signer scenario. Filter by program to see transactions with a matching account key. A match does not prove that the transaction called the program. For example, [open Squads v4 transactions over 12 KiB with the Wallets scenario](https://solpq.xyz/transactions/?scenario=wallets&program=Squads+v4&fit=over#saved-replay). The inspector preserves these filters when you copy a link or return to the list.

Choose **Export view (JSON)** to save only the visible rows in their displayed order. The file includes the selected filters and a `replayUrl` that reopens the view. Each row adds `modeledBytes` and `sizeBand` for the chosen signer scenario. **Download all rows (JSON)** always returns the original dataset.

Each row includes its source slot and an `inspectorUrl`. Open the link to compare the five signer scenarios in SolPQ. The Markdown report links the largest overflows to the same inspector. Saved signatures load from the published examples. Other signatures may need a node with transaction history.

With `--rows`, the CLI writes each transaction to a temporary file as it processes the sample. It publishes the JSON array when the run completes. Omit `--rows` for a summary. The reporter retains size frequencies, block summaries and up to ten overflow examples. Byte expansion compares modeled and original bytes for the same encodable transactions.

To verify every row against the Python model, install `numpy` and `requests` and run `python3 fixtures/crosscheck.py --offline`. The checker reads the newest offline rows file, checks the inspector links, transaction bytes and signer balances, then compares all five modeled sizes. Use `--out DIR` with both commands to select another output directory.

When updating the saved examples, run the offline command with `--rows` and copy that run’s `rows-*.json` to `../../public/replay-rows.json`. The offline checker also compares the published rows with the CLI output.

## Checks

```sh
npm run typecheck
npm test
```

`npm test` runs offline unit tests. They cover the slot sizes, signer scenarios, base58, compact-u16, the 20 saved replay examples (legacy, v0 and v1), gRPC re-serialization, API key redaction and region endpoints. The tests do not need a network or an API key.

## Run today: RPC sample

For either live mode, set `HELIUS_API_KEY` in the process environment through your secret manager. Keep it out of command arguments, files and reports.

```sh
npm run bench:rpc -- --blocks 3 --rows
# same as: npx tsx src/cli.ts --mode rpc-sample --blocks 3 --rows
# optional: --start-slot N to sample older finalized blocks
```

`--rows` writes one JSON row per measured transaction. Use that file with the Python cross-check below.

## Run once LaserStream is enabled

```sh
npm run bench:laserstream -- --blocks 1000 --region fra
# same as: npx tsx src/cli.ts --mode laserstream --blocks 1000 --region fra
```

Options: `--region` `ewr|pitt|slc|lax|lon|ams|fra|tyo|sgp` (default `fra`, Frankfurt) or the matching HTTPS mainnet URL; `--endpoint URL` overrides; `--commitment confirmed|finalized` (default `confirmed`); `--timeout-s S`; `--out DIR`.

Output: `out/benchmark-<timestamp>.json` (machine readable) and `out/benchmark-<timestamp>.md` (summary). Timestamps in file names are UTC. `out/` is gitignored.

## Cross-check against the Python model

After an RPC sample with `--rows`, compare every row with `replay/blocks.py` `measure()`:

```sh
python3 fixtures/crosscheck.py
```

The script reads `HELIUS_API_KEY` from the environment, fetches the same slots, and prints the mismatch count. It needs the `requests` and `numpy` packages used by `replay/blocks.py`.

To refresh the 20 saved examples from [public/replay-examples.json](../../public/replay-examples.json):

```sh
node fixtures/fetch-examples.mjs
```

## LaserStream connection facts (Helius docs, checked Dec 26, 2026)

- SDK: `helius-laserstream` v2 (installed 2.1.0), Rust core with NAPI bindings. `@triton-one/yellowstone-grpc` also works because LaserStream is wire-compatible with Yellowstone gRPC.
- Auth: the Helius API key, sent as the gRPC `x-token` metadata header (`apiKey` in the SDK config, `xToken` in the Yellowstone client).
- Mainnet endpoints: `https://laserstream-mainnet-<region>.helius-rpc.com` for regions ewr, pitt, slc, lax, lon, ams, fra, tyo, sgp. The harness accepts only these mainnet endpoints so reports identify the correct cluster.
- Plans: mainnet LaserStream needs Business or Professional.
- gRPC block updates carry structured protobuf transactions, not raw bytes. `src/grpc-convert.ts` re-serializes them to the exact wire bytes, and the unit tests confirm byte-for-byte equality with the RPC base64 payloads for legacy, v0 and v1 transactions.

## Byte model (same as this repository's replay)

Port of `replay/blocks.py` `rebuild_message` and `replay/replay.py` `decode_wire_transaction`.

- TxV2 message: legacy, v0 and v1 transactions rebuilt as V2. Lookup-table addresses are inlined from `meta.loadedAddresses` because TxV2 has no ALTs. ComputeBudget instructions 1 to 4 move into the config header.
- ML-DSA-44 signer slot: 3,734 B = 1 B scheme tag + 1 B bump + 1,312 B pubkey + 2,420 B signature.
- Ed25519 signer slot: 65 B.
- Modeled size = TxV2 message bytes + pq x 3,734 + (signers - pq) x 65.
- Scenarios: `payer` (1 PQ signer), `sponsored` (max(n - one_off - 1, 1)), `funded` (n - one_off - unfunded), `wallets` (n - one_off), `all` (n). one_off = non-payer signer that starts at 0 lamports and ends funded; unfunded = non-payer signer at 0 before and after.
- Vote transactions are excluded, as in the study.
- Block byte expansion = sum of modeled PQ wire bytes / sum of original wire bytes in the block.

## What is live and what is modeled

The RPC and LaserStream modes read mainnet data from Helius. Offline mode uses saved transactions. The PQ sizes are modeled encodings. No ML-DSA-44 transaction executed on mainnet in these samples. A few blocks are a pipeline check, not a representative mainnet rate.

## Attribution

Reports carry: "Mainnet block data streamed via Helius (LaserStream gRPC / Helius RPC). Benchmark by solpq.xyz."

## Layout

```
src/cli.ts             argument parsing, mode dispatch, output writing
src/rpc.ts             Helius JSON-RPC block sampling (read-only), key redaction
src/offline.ts         saved transactions grouped by source slot
src/laserstream.ts     LaserStream gRPC block subscriber, region endpoints
src/grpc-convert.ts    gRPC protobuf transaction -> exact wire bytes
src/wire.ts            legacy/v0/v1 wire decoder, TxV2 message rebuild
src/model.ts           signer scenarios, ML-DSA-44 / Ed25519 slot sizes, program groups
src/aggregate.ts       per-block, per-scenario and per-program stats
src/report.ts          JSON + Markdown report
src/base58.ts          base58
test/model.test.ts     unit tests
fixtures/              saved replay examples with loadedAddresses, fixture fetcher, Python cross-check
out/                   benchmark outputs (gitignored)
```
