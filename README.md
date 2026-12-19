# Solana Post-Quantum Readiness Index

Live interactive scoreboard: **[https://pq.vardek.xyz](https://pq.vardek.xyz)**

Automated, line-referenced static readiness audit of 30 top Solana protocols, wallets, and SDKs against **Solana Edgenet (`5.0.0-alpha.2`)** post-quantum requirements: ML-DSA-44 off-curve PDAs, 8,192 B TxV2 wire caps, and TxV2 header priority fees.

Built by [Vardek](https://vardek.xyz) ([@nykdotdev](https://x.com/nykdotdev)).

## Snapshot (Dec 19, 2026)

- **Repositories Audited:** 30
- **Ecosystem Average Score:** **63.3 / 100**
- **Grade Distribution:** 9 READY, 14 PARTIAL, 6 AT RISK, 1 BROKEN
- **46.7% (14/30)** rely on legacy `ComputeBudgetProgram` instructions without TxV2 header config (silently pays 0 priority fee on Edgenet TxV2)
- **33.3% (10/30)** fail or only partially handle off-curve ML-DSA-44 owners (`getAssociatedTokenAddress` omitting `allowOwnerOffCurve = true` or explicit `!isOnCurve` gates)
- **30.0% (9/30)** hardcode Solana's legacy `1,232`-byte packet cap
- **73.3% (22/30)** are still tied to legacy `@solana/web3.js` v1 (`.toBuffer()` / `findProgramAddressSync()`) or lack `@solana/kit` / ML-DSA integration

Every `FAIL` and `PARTIAL` finding in `data/scoreboard.json` and on [pq.vardek.xyz](https://pq.vardek.xyz) links directly to the verified GitHub `HEAD` commit SHA, exact `file:line` permalink, code snippet, and 1-line remediation.

## Audit Methodology (5 Objective Checks x 20 Points)

Each check awards **20 pts** for `PASS`, **10 pts** for `PARTIAL`, and **0 pts** for `FAIL` (100 points total):

1. **Off-Curve ATA (20 pts):** Flags `getAssociatedTokenAddress` calls omitting `allowOwnerOffCurve = true` and explicit `!isOnCurve` / `TokenOwnerOffCurveError` rejections. 100/100 ML-DSA-44 addresses are off-curve PDAs.
2. **8 KB Wire Cap (20 pts):** Flags hardcoded legacy `1,232`-byte packet/transaction size limits. Single-signer ML-DSA-44 SPL transfers measure 3,962 B; dual-PQ DeFi bundles hit 7,898 B out of TxV2's 8,192 B cap.
3. **PQ Crypto (20 pts):** Flags hardcoded 64-byte Ed25519 signature checks, direct `tweetnacl` / `ed25519_dalek` coupling, and `Ed25519Program` assumptions without ML-DSA-44 (2,420 B signature) abstraction.
4. **TxV2 Config (20 pts):** Flags legacy `ComputeBudgetProgram.setComputeUnitPrice` / `setComputeUnitLimit` instructions without TxV2 header config. Live Edgenet Wave 14 tests proved ComputeBudget instructions inside TxV2 silently pay 0 priority fee.
5. **SDK / Kit (20 pts):** Flags legacy `@solana/web3.js` v1 calls (`.toBuffer()`, `findProgramAddressSync()`) that crash on `@solana/web3.js` v4 experimental vs modern `@solana/kit` / ML-DSA readiness.

### Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 4 | 6 | 20 | 13.3% | 33.3% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 9 | 0 | 21 | 30.0% | 30.0% |
| Ed25519 vs PQ Crypto Coupling | 6 | 8 | 16 | 20.0% | 46.7% |
| ComputeBudget vs TxV2 Header Config | 13 | 1 | 16 | 43.3% | 46.7% |
| Web3.js v4 / Kit / ML-DSA Readiness | 9 | 13 | 8 | 30.0% | 73.3% |

## Summary Table (30 Repositories)

| Protocol | Repo | Category | Stars | Score | Grade | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---|---|---|---|---|
| Helius SDK | `helius-labs/helius-sdk` (`14f2b37d`) | Wallets, Infra & Core Baseline | 302 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 219 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Pay | `solana-foundation/pay` (`e5782b1c`) | Wallets, Infra & Core Baseline | 1,815 | **90** | READY | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,031 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,036 | **80** | READY | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 328 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`e7e5cabe`) | DEXs & Aggregators | 356 | **70** | PARTIAL | PASS | PASS | PASS | PARTIAL | FAIL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **70** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PASS |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 99 | **70** | PARTIAL | PARTIAL | PASS | PASS | PASS | FAIL |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Anchor Framework | `otter-sec/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,175 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`17a6f87a`) | Core SDKs & Frameworks | 2,780 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`a2b4711f`) | Core SDKs & Frameworks | 707 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Wallets, Infra & Core Baseline | 4 | **60** | PARTIAL | PASS | FAIL | PASS | FAIL | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`d495a323`) | DEXs & Aggregators | 315 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 230 | **50** | PARTIAL | FAIL | PASS | PASS | FAIL | PARTIAL |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`228b5998`) | Wallets, Infra & Core Baseline | 24 | **50** | PARTIAL | FAIL | PASS | FAIL | PASS | PARTIAL |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`a2d90363`) | Wallets, Infra & Core Baseline | 2,024 | **40** | AT RISK | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **40** | AT RISK | PASS | FAIL | PASS | FAIL | FAIL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **0** | BROKEN | FAIL | FAIL | FAIL | FAIL | FAIL |

## Live Solana Edgenet (5.0.0-alpha.2) Proof Transactions

- **Double PQ Tx (ML-DSA-44 payer + on-chain SBPF v3 ML-DSA-44 verifier):** [Slot 917289, 665,169 CU, 7,707 B, 5,000 lamports](https://explorer.solana.com/tx/a385035fdd65d6d2981056f0cade6871b21f075075347a4394362c1381e21b76?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com)
- **ML-DSA-44 Token-2022 TransferCheckedWithFee (1%):** [Slot 911550, 3,971 B, 3,680 CU](https://explorer.solana.com/tx/7de43c84b93c755af797cb0a09b3966bca5a9d33b1f42d6bc1912e0e02b54f98?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com)
- **Dual-PQ DeFi Bundle (CreateATA + TransferChecked + Memo):** [Slot 911553, 7,898 B / 8,192 B (294 B headroom)](https://explorer.solana.com/tx/24b3a282cdf4baa65a7dc24f63cebddab1d517b5f39cee4b40b9e12dff5a1987?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com)

## Reproduce the Audit Locally

Requires Python 3.10+ and `git` (plus `gh` CLI or `GITHUB_TOKEN` for higher GitHub API rate limits).

```bash
python3 audit.py
```

Running `audit.py` clones/fetches shallow `HEAD` snapshots of all 30 repositories, executes the 5 static checks, and regenerates:

- `data/scoreboard.json`
- `site/data.js`
- `AUDIT_SUMMARY.md`

To preview the static web app locally:

```bash
python3 -m http.server 8080 --directory site
```

## Updating Your Protocol Score (Open a PR)

If your protocol shipped fixes for off-curve ML-DSA-44 ATAs, 8 KB TxV2 wire caps, PQ signature abstraction, TxV2 header priority fees, or `@solana/kit` / web3.js v4 support:

1. Fork this repository and rerun `python3 audit.py` (or update your repo entry if a new repository should be tracked).
2. Open a Pull Request with the updated `data/scoreboard.json`, `site/data.js`, and `AUDIT_SUMMARY.md`.
3. Once merged, [https://pq.vardek.xyz](https://pq.vardek.xyz) auto-redeploys with your updated score and verified commit SHA.
