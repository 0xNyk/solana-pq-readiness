# Solana mainnet replay under TxV2 and ML-DSA-44

> Superseded by the random block sample in `blocks.json`. This sample took the most recent transactions of five programs, so some rows cover only seconds of traffic. Do not quote its percentages as network rates.

Collected 2026-12-21 UTC from slots 483,092,132 through 484,133,734. The sample contains 1,000 distinct confirmed transactions, including 800 successful and 200 failed transactions. The model uses Agave 5.0.0-alpha.2 TxV2 + ML-DSA-44.

At 8,192 bytes, 0 transactions (0.0%) exceed the limit when only the fee payer uses ML-DSA-44. Converting every signer puts 140 (14.0%) over that limit. At 12,288 bytes the latter count falls to 2 (0.2%).

These estimates measure wire size. They do not predict execution success, validator acceptance or the share of all network traffic affected. The sample weights the five protocols equally.

All 200 sampled Drift v2 transactions failed on-chain. Their bytes are included in the size estimates.

## Protocols

| Protocol | Confirmed | Successful | Legacy / v0 / v1 | Uses ALTs | Multiple signers | A median / max (B) | B median / max (B) | B over 8 KiB | B over 12 KiB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Jupiter v6 | 200 | 200 | 0 / 88 / 112 | 43.0% | 41.0% | 4,932 / 6,258 | 5,356 / 9,853 | 41.0% | 0.0% |
| Kamino Lending | 200 | 200 | 0 / 35 / 165 | 15.5% | 0.0% | 6,092 / 6,407 | 6,092 / 6,407 | 0.0% | 0.0% |
| Drift v2 | 200 | 0 | 0 / 200 / 0 | 94.0% | 6.0% | 4,985 / 6,000 | 5,464 / 7,816 | 0.0% | 0.0% |
| Raydium AMM/CLMM | 200 | 200 | 23 / 30 / 147 | 9.0% | 26.5% | 5,164 / 6,301 | 5,214 / 12,201 | 26.5% | 0.0% |
| Squads v4 | 200 | 200 | 38 / 162 / 0 | 8.0% | 28.5% | 4,115 / 4,909 | 4,278 / 15,861 | 2.5% | 1.0% |
| Overall (1,000 txs) | 1000 | 800 | 61 / 515 / 424 | 33.9% | 20.4% | 4,985 / 6,407 | 5,214 / 15,861 | 14.0% | 0.2% |

## Wire limits

Scenario A uses ML-DSA-44 for the fee payer and Ed25519 for other signers. Scenario B uses ML-DSA-44 for every signer. Both inline addresses from address lookup tables (ALTs). Scenario C estimates the size of A if TxV2 retained the original ALT section.

| Limit (B) | A over limit | B over limit | C over limit |
|---:|---:|---:|---:|
| 1,232 | 1,000 (100.0%) | 1,000 (100.0%) | 1,000 (100.0%) |
| 4,096 | 931 (93.1%) | 933 (93.3%) | 930 (93.0%) |
| 8,192 | 0 (0.0%) | 140 (14.0%) | 0 (0.0%) |
| 12,288 | 0 (0.0%) | 2 (0.2%) | 0 (0.0%) |
| 16,384 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |

After inlining addresses and migrating compute budget instructions, 0 transactions exceed 64 accounts and 0 exceed 64 instructions. These are separate checks from the byte limits.

## Five largest modeled transactions in scenario B

| Protocol | Slot | Signers | Original bytes | A bytes | B bytes | Source |
|---|---:|---:|---:|---:|---:|---|
| Squads v4 | 484,123,211 | 4 | 1,165 | 4,854 | 15,861 | [Explorer](https://explorer.solana.com/tx/5tAo1qfa3SNJYAX7Y7wZCjpWM5ZHRnHkGoH2aKGokPyJKYgbfc3UDYMJ4APVYPztmE6PkUPRMjYGKTmc3KBDQsub) |
| Squads v4 | 484,115,754 | 4 | 1,034 | 4,676 | 15,683 | [Explorer](https://explorer.solana.com/tx/5zzTKbZXA3XDR3zZ9nKK33A5thE4SWy4ardzNpCEYtVxjLBqdWHJZsXEBCCEhyXv9oJkeTGqCh29MArRZZZBVeg1) |
| Squads v4 | 484,130,194 | 3 | 1,086 | 4,864 | 12,202 | [Explorer](https://explorer.solana.com/tx/4FEE93C2mcZe5uwJRzERv3imyVb2vFPDgLdJ94yERDxd64VkHHcyMJq27fpcdLAY4xbGpAX5UiTd9wzPAvVmtsEU) |
| Raydium AMM/CLMM | 484,133,725 | 3 | 1,171 | 4,863 | 12,201 | [Explorer](https://explorer.solana.com/tx/2a5WDuoT1sV9q2i61ii4sf2Ai3jiTRDoWxAteDsfHh5LLWu18XFiRCUCRyxYnGsdxQFJN4Fj9vyGsLWyZrhaaXBS) |
| Jupiter v6 | 484,132,919 | 2 | 2,513 | 6,184 | 9,853 | [Explorer](https://explorer.solana.com/tx/2SZMHx7fYs51sxfsMRotpztMxy98CnF3STAWMen8BzxUzVrfKadikyXJKuwg4EWXaqeykWbt9oVrwxBgMtjmxaqj) |

## Method and reproduction

The collector reads mainnet transaction bytes from public Solana RPCs. It prefers successful signatures and uses confirmed transactions regardless of execution status when the available successful sample is too small. A transaction mentioning a program can include other programs. Each signature is counted only once.

The model uses a 42-byte fixed header, 32 bytes per static key, a 4-byte header per instruction, one byte per instruction account index and the original instruction data. It moves recognized compute budget settings into the header config and drops the program key if unused. The config reserves 8 bytes for compute unit and loaded account data limits plus optional priority fee and heap fields. Typed signature slots cost 65 bytes for Ed25519 or 3,734 bytes for ML-DSA-44 including the inline key. The three reference size checks are 229, 3,898 and 7,682 bytes.

Run from the repository root with [uv](https://docs.astral.sh/uv/). The first command verifies the saved summaries offline after dependency installation. The second downloads a fresh sample and replaces the report only after all five groups pass validation.

```sh
uv run --with numpy --with requests replay/replay.py --check
uv run --with numpy --with requests replay/replay.py
```

[Transaction metrics](results.json) · [CSV summary](summary.csv) · [Replay script](replay.py)
