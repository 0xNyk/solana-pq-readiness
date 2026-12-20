# Mainnet DeFi Replay Under Solana Edgenet TxV2 + ML-DSA-44

**Experiment Date:** 2026-12-20 (UTC+1 / CET)
**Target Specification:** Solana Edgenet `5.0.0-alpha.2` Transaction v2 (TxV2) + ML-DSA-44 (FIPS 204 / SIMD-0759)
**Sample Size:** 1,000 real, distinct, confirmed Solana mainnet transactions (200 per protocol)
**Mainnet Slot Range:** `482,543,699` to `483,604,170` (Solana slots are 200ms)
**Primary RPC:** `https://solana-rpc.publicnode.com` (with `https://api.mainnet-beta.solana.com` archive fallback)

---

## 1. Executive Summary

We sampled 1,000 real, distinct, confirmed Solana mainnet transactions across 5 top DeFi and multisig protocols (**Jupiter v6**, **Kamino Lending**, **Drift v2**, **Raydium AMM/CLMM**, and **Squads v4**), decoded their exact raw binary wire bytes across all live mainnet versions (**legacy**, **v0**, and **v1**), and replayed every transaction through the exact **Edgenet 5.0.0-alpha.2 TxV2 + ML-DSA-44** wire serializer.

**Headline Findings:**

1. **Single-PQ (Scenario A: 1 ML-DSA-44 fee payer + ALTs stripped) has 0.0% breakage at Edgenet's 8 KB cap (8,192 B), but shatters Firedancer's 4 KB MTU (91.4% break at 4,096 B).** Across all 1,000 real mainnet transactions, Scenario A reaches a median of **4,994 B**, p95 of **6,308 B**, and max of **6,870 B** (leaving 1,322 B of headroom on the largest single-signer Jupiter v6 swap). Legacy 1,232 B breaks **100.0%** (1,000/1,000), and 4,096 B breaks **91.4%** (914/1,000).
2. **Multi-Signer PQ (Scenario B: All signers ML-DSA-44 + ALTs stripped) hits a hard 8 KB cliff: 10.4% overall (104/1,000) break at 8,192 B, including 26.0% of Raydium AMM/CLMM (52/200) and 25.5% of Jupiter v6 (51/200).** Two ML-DSA-44 typed signatures alone consume **7,468 B**, leaving only **724 B** under 8,192 B for headers, accounts, and instructions.
3. **Raising the TxV2 wire cap from 8 KB (8,192 B) to 12 KB (12,288 B) eliminates 99.0% of Multi-Signer PQ breakage**, dropping overall Scenario B failures from **10.4% (104/1,000)** to **0.1% (1/1,000)** (a single 3-signer Jupiter v6 transaction at **12,793 B**). At **16 KB (16,384 B)**, breakage drops to **0.0% (0/1,000)**.
4. **Mainnet DeFi has already migrated heavily to TxV1 (44.0% of sampled txs) and obeys the 64-account ceiling (0.0% exceed 64 accounts even after ALT stripping).** 94.0% of Kamino Lending, 66.0% of Raydium AMM/CLMM, and 60.0% of Jupiter v6 transactions are already on TxV1 (no ALTs). On v0 transactions that still rely on ALTs (31.9% overall, 92.0% on Drift v2), stripping ALTs adds up to **+1,500 B** (Raydium max) and **+1,255 B** (Drift v2 max), reducing median wire size by **384 B** overall (**4,994 B** in Scenario A vs **4,610 B** in Scenario C with hypothetical TxV2 ALTs kept).

---

## 2. Exact TxV2 + ML-DSA-44 Wire Methodology

All byte accounting is derived directly from `@solana/web3.js@4.0.0-experimental-20261218223435` and `@solana/kit@8.7.0-experimental-20261218140548` and verified to **0 bytes of error** against live Edgenet `5.0.0-alpha.2` finalized transactions:

- **Fixed TxV2 message header:** `42 B` (`1 B` version `0x82` + `3 B` header + `4 B` `configMask` u32 + `32 B` recentBlockhash + `1 B` `numInstructions` u8 + `1 B` `numStaticAccounts` u8)
- **Static account keys:** `32 B * numStaticAccounts` (TxV2 hard cap: `64` static accounts, `64` instructions)
- **TxV2 config values:** Mandatory `8 B` (`4 B` `computeUnitLimit` + `4 B` `loadedAccountsDataSizeLimit`, because omitting them defaults both to 0 on Edgenet and fails simulation), plus `8 B` if `SetComputeUnitPrice` is present and `4 B` if `RequestHeapFrame` is present
- **Compiled instructions:** `4 B` header per instruction (`1 B` programIdx + `1 B` numAccounts + `2 B` u16 dataLen) + `numAccounts` bytes + `dataLen` bytes
- **Typed signatures (appended message-first, no length prefix):**
  - Ed25519 signer: **65 B** (`[0x00 || 64 B sig]`)
  - ML-DSA-44 signer: **3,734 B** (`[0x01 || 1 B bump || 1,312 B pubkey || 2,420 B sig]`)
- **Zero-byte proof checks against live Edgenet transactions:**
  - TxV2 Ed25519 1-signer transfer: `42 + 96 + 8 + 18 + 65 = 229 B` (live Edgenet: `229 B`)
  - TxV2 1x ML-DSA-44 1-signer transfer: `42 + 96 + 8 + 18 + 3,734 = 3,898 B` (live Edgenet: `3,898 B`)
  - TxV2 2x ML-DSA-44 2-signer dual transfer: `42 + 128 + 8 + 36 + 7,468 = 7,682 B` (live Edgenet: `7,682 B`)

### Three Replayed Scenarios

- **Scenario A (Edgenet TxV2 Today: 1 ML-DSA-44 fee payer + ALTs stripped):** All ALT-resolved addresses are inlined as 32-byte static account keys, the fee payer is upgraded to ML-DSA-44 (3,734 B), any additional co-signers remain typed Ed25519 (65 B), and legacy `ComputeBudget` instructions are migrated into TxV2 header config (removing the `ComputeBudget` program key when unreferenced). We also computed **Scenario A (no CB strip)** keeping legacy ComputeBudget instructions intact: ComputeBudget stripping occurs on **443/1,000 txs**, saving an average of **19.0 B** (max **56 B**), and does not change breakage at 8 KB or 12 KB (**0.0%** both ways).
- **Scenario B (All-Signers ML-DSA-44 + ALTs stripped):** Every required signer is upgraded to ML-DSA-44 (3,734 B each) with ALTs stripped.
- **Scenario C (1 ML-DSA-44 fee payer + Hypothetical TxV2 ALTs kept):** Fee payer upgraded to ML-DSA-44 (3,734 B) while preserving the original v0 ALT lookup section on the wire, isolating ALT-stripping bloat from ML-DSA-44 signature bloat.

### Sampling Note on Confirmed Transactions

All 1,000 transactions are real, distinct, confirmed Solana mainnet transactions. Succeeded transactions (`meta.err == null`) were preferred for every protocol: Kamino Lending (200/200), Raydium AMM/CLMM (200/200), Squads v4 (200/200), and Jupiter v6 (112/200; supplemented with recent confirmed txs to reach 200 distinct txs). For Drift v2 (`dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH`), all 500 most recent confirmed on-chain transactions returned `InstructionError: Custom(101)` across slots `482,027,603` to `483,590,181`; 200 distinct confirmed Drift v2 mainnet transactions were sampled and byte-decoded verbatim.

---

## 3. Protocol-by-Protocol Results Table

| Protocol | n | Leg / v0 / v1 | Uses ALT | Multi-Signer (max) | Orig p50 / max | ALT Exp p50 / max | Scen A p50 / p95 / max | Scen A >4K / >8K / >12K | Scen B p50 / p95 / max | Scen B >8K / >12K / >16K | Scen C p50 / max |
| --- | ---: | :---: | ---: | ---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Jupiter v6** | 200 | 0 / 80 / 120 | 38.5% | 25.5% (3) | 1,110 / 3,200 B | 0 / 1,351 B | 4,946 / 5,984 / 6,870 B | 100.0% / **0.0%** / 0.0% | 5,022 / 9,572 / 12,793 B | **25.5%** / **0.5%** / 0.0% | 4,780 / 6,870 B |
| **Kamino Lending** | 200 | 0 / 12 / 188 | 5.5% | 0.0% (1) | 2,407 / 2,737 B | 0 / 1,174 B | 6,077 / 6,308 / 6,407 B | 100.0% / **0.0%** / 0.0% | 6,077 / 6,308 / 6,407 B | **0.0%** / **0.0%** / 0.0% | 6,077 / 6,407 B |
| **Drift v2** | 200 | 0 / 200 / 0 | 92.0% | 8.0% (2) | 793 / 1,191 B | 579 / 1,255 B | 4,985 / 5,841 / 5,969 B | 100.0% / **0.0%** / 0.0% | 4,985 / 7,816 / 7,816 B | **0.0%** / **0.0%** / 0.0% | 4,437 / 4,835 B |
| **Raydium AMM/CLMM** | 200 | 15 / 53 / 132 | 13.5% | 26.0% (2) | 1,461 / 2,737 B | 0 / 1,500 B | 5,131 / 6,308 / 6,407 B | 100.0% / **0.0%** / 0.0% | 5,134 / 9,310 / 9,888 B | **26.0%** / **0.0%** / 0.0% | 5,131 / 6,407 B |
| **Squads v4** | 200 | 6 / 194 / 0 | 10.0% | 8.5% (3) | 477 / 1,097 B | -1 / 306 B | 4,158 / 4,633 / 4,864 B | 57.0% / **0.0%** / 0.0% | 4,158 / 7,841 / 12,202 B | **0.5%** / **0.0%** / 0.0% | 4,159 / 4,775 B |
| **Overall** | **1,000** | **21 / 539 / 440** | **31.9%** | **13.6% (3)** | **966 / 3,200 B** | **0 / 1,500 B** | **4,994 / 6,308 / 6,870 B** | **91.4% / 0.0% / 0.0%** | **5,131 / 9,055 / 12,793 B** | **10.4% / 0.1% / 0.0%** | **4,610 / 6,870 B** |

### Breakage Counts Across All Five Wire Caps (Overall, n = 1,000)

| Wire Cap | Reference | Scenario A (1 PQ + No ALT) | Scenario A (No CB Strip) | Scenario B (All PQ + No ALT) | Scenario C (1 PQ + ALT Kept) |
| --- | --- | ---: | ---: | ---: | ---: |
| **1,232 B** | Legacy Solana packet cap | 1,000 (100.0%) | 1,000 (100.0%) | 1,000 (100.0%) | 1,000 (100.0%) |
| **4,096 B** | Firedancer MTU | 914 (91.4%) | 914 (91.4%) | 917 (91.7%) | 914 (91.4%) |
| **8,192 B** | Edgenet TxV2 cap | **0 (0.0%)** | **0 (0.0%)** | **104 (10.4%)** | **0 (0.0%)** |
| **12,288 B** | 12 KB candidate cap | 0 (0.0%) | 0 (0.0%) | **1 (0.1%)** | 0 (0.0%) |
| **16,384 B** | 16 KB reference | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |

*Note on TxV2 account and instruction limits:* **0 / 1,000 (0.0%)** transactions exceed TxV2's 64-account limit after ALT stripping (max observed: 64 accounts), and **0 / 1,000 (0.0%)** exceed the 64-instruction limit.

---

## 4. Top 5 Largest Real Mainnet Transactions (Scenario B: All-Signers ML-DSA-44)

| # | Protocol | Slot | Ver | Signers | Accounts (Static + ALT) | Orig Wire | Scen A | Scen B | Scen C | Explorer Links |
| ---: | --- | ---: | :---: | ---: | :---: | ---: | ---: | ---: | ---: | --- |
| 1 | **Jupiter v6** | 483603990 | v1 | 3 | 42 + 0 = 42 | 1,783 B | 5,455 B | **12,793 B** | 5,455 B | [Solscan](https://solscan.io/tx/4Cuf3qS1syL6eAMUzsAzBstgKiDKfCTBtSswVhYdJm1Y84Hanwd6pHt8pjEthZMLJtYEBZZxtuZHZuBPXBLVMD1K) / [Solana Explorer](https://explorer.solana.com/tx/4Cuf3qS1syL6eAMUzsAzBstgKiDKfCTBtSswVhYdJm1Y84Hanwd6pHt8pjEthZMLJtYEBZZxtuZHZuBPXBLVMD1K) |
| 2 | **Squads v4** | 483601729 | v0 | 3 | 14 + 4 = 18 | 1,086 B | 4,864 B | **12,202 B** | 4,775 B | [Solscan](https://solscan.io/tx/UryGWdLniDSwTSbdjqawFjztAAGm569WKPd9Y9kUcKqJLnUDczwDSST6ojQ9EoEEpM6JKV68HGGo7MNGpCkH8D5) / [Solana Explorer](https://explorer.solana.com/tx/UryGWdLniDSwTSbdjqawFjztAAGm569WKPd9Y9kUcKqJLnUDczwDSST6ojQ9EoEEpM6JKV68HGGo7MNGpCkH8D5) |
| 3 | **Raydium AMM/CLMM** | 483604148 | v0 | 2 | 12 + 52 = 63 | 1,171 B | 6,219 B | **9,888 B** | 4,812 B | [Solscan](https://solscan.io/tx/56Q8gD7G6mGfFUJFD2NEgZ5soDiQPnEkGDKiGGVd9VY7tx1ZTVS6vgAj48E77uo66RFoMZuntCkaDWaDKeyPGGge) / [Solana Explorer](https://explorer.solana.com/tx/56Q8gD7G6mGfFUJFD2NEgZ5soDiQPnEkGDKiGGVd9VY7tx1ZTVS6vgAj48E77uo66RFoMZuntCkaDWaDKeyPGGge) |
| 4 | **Raydium AMM/CLMM** | 483604138 | v1 | 2 | 63 + 0 = 63 | 2,493 B | 6,164 B | **9,833 B** | 6,164 B | [Solscan](https://solscan.io/tx/4kfqTSGoorHzmX2M4kX5vqX4ZtofvndCwoYXE5wBEVybjdnmQr5bjshozyYvCQqaX6rpiqKRjyrDndwrPiLF4hJN) / [Solana Explorer](https://explorer.solana.com/tx/4kfqTSGoorHzmX2M4kX5vqX4ZtofvndCwoYXE5wBEVybjdnmQr5bjshozyYvCQqaX6rpiqKRjyrDndwrPiLF4hJN) |
| 5 | **Raydium AMM/CLMM** | 483604161 | v1 | 2 | 61 + 0 = 61 | 2,472 B | 6,143 B | **9,812 B** | 6,143 B | [Solscan](https://solscan.io/tx/3RHcnqYYgpBgzBVuJEXTyeace6AZxqhy7Vi9S35jVCMN78jkTyMgm2UXrWXXNS5VT9icW2LKiJfKqJZ2sGaoETTp) / [Solana Explorer](https://explorer.solana.com/tx/3RHcnqYYgpBgzBVuJEXTyeace6AZxqhy7Vi9S35jVCMN78jkTyMgm2UXrWXXNS5VT9icW2LKiJfKqJZ2sGaoETTp) |

### Largest Single-Signer Mainnet Transaction (Scenario A)

- **Jupiter v6** (slot `483603982`, v1, 1 signer, 64 static accounts, 0 ALTs): `3,200 B` original -> **6,870 B** under Scenario A, B, and C ([Solscan](https://solscan.io/tx/65Qg6BkeqyiYYNUzESkh8FgjBqmTwUodEUmMPSP9creQWYjdikKoFYThtLuCbWpBztFWhPAZ6s21NoLUTrroHFSY) / [Solana Explorer](https://explorer.solana.com/tx/65Qg6BkeqyiYYNUzESkh8FgjBqmTwUodEUmMPSP9creQWYjdikKoFYThtLuCbWpBztFWhPAZ6s21NoLUTrroHFSY)).

---

## 5. Engineering Takeaways for Solana PQ Readiness

1. **8 KB is enough for 1-signer PQ DeFi, but NOT for real multi-signer DeFi flows.** 25.5% of Jupiter v6 and 26.0% of Raydium AMM/CLMM mainnet transactions use 2+ signers (user + ephemeral position/order keypair or fee-payer relayer). When both signers move to ML-DSA-44, 100% of those 2-signer DeFi transactions exceed 8,192 B.
2. **12 KB (12,288 B) is the sweet spot.** The experimental `@solana/web3.js` SDK already defines `TRANSACTION_V2_SIZE_LIMITS = [4096, 8192, 12288]`, while Edgenet currently enforces 8,192 B. Moving the live validator cap from 8 KB to 12 KB reduces multi-signer PQ breakage across top DeFi protocols from **10.4% to 0.1%** (a 99.0% drop), rescuing 103 out of 104 failing transactions.
3. **Program-level multisig (Squads v4) survives PQ cleanly.** Because Squads v4 splits approvals into single-signer transactions (91.5% single-signer, median 4,158 B in Scenario A and B), only 0.5% (1/200, a 3-signer transaction) breaks at 8 KB. Native N-of-N transaction multisigs do not fit in 8 KB once N >= 3.
4. **ALT restoration helps v0 protocols, but signature size dominates.** Re-enabling ALTs in TxV2/V3 saves up to 1,500 B on Raydium and 1,255 B on Drift v2, which is meaningful for keeping 2-signer transactions closer to 8 KB, but cannot save 2-signer ML-DSA-44 transactions whose signatures alone take 7,468 B.
