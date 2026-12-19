# Solana Post-Quantum Readiness Index

Live interactive scoreboard: **[https://pq.vardek.xyz](https://pq.vardek.xyz)**

Automated, line-referenced static readiness audit of 75 top Solana protocols, wallets, validators, and SDKs against **Solana Edgenet (`5.0.0-alpha.2`)** post-quantum requirements: ML-DSA-44 off-curve PDAs, 8,192 B TxV2 wire caps, and TxV2 header priority fees.

## Key Findings (Dec 20, 2026)

- **Repositories Audited:** 75 (0 errors, pinned to live GitHub `HEAD` commits)
- **Ecosystem Average Score:** **70.7 / 100**
- **Grade Breakdown:** 35 READY (80-100), 28 PARTIAL (50-79), 9 AT RISK (25-49), 3 BROKEN (0-24)
- **37.3% (28/75)** rely on legacy `ComputeBudgetProgram` instructions without TxV2 header config (silently pays 0 priority fee on Edgenet TxV2)
- **24.0% (18/75)** fail or only partially handle off-curve ML-DSA-44 owners (`getAssociatedTokenAddress` omitting `allowOwnerOffCurve = true` or explicit `!isOnCurve` gates)
- **24.0% (18/75)** hardcode Solana's legacy `1,232`-byte packet cap
- **29.3% (22/75)** couple directly to 64-byte Ed25519 signatures or `Ed25519Program` without PQ abstraction
- **73.3% (55/75)** are still tied to legacy `@solana/web3.js` v1 (`.toBuffer()` / `findProgramAddressSync()`) or lack `@solana/kit` / ML-DSA integration

Note: GitHub redirects `CKS-Systems/manifest` to `Bonasa-Tech/manifest`, `solana-foundation/anchor` and `coral-xyz/anchor` to `otter-sec/anchor`, `rpcpool/yellowstone-vixen` to `solana-rpc/shipstern`, `txtx/surfpool` to `solana-foundation/surfpool`, and `drift-labs/protocol-v2` to `velocity-exchange/protocol-v2`.

## Methodology (5 Objective Static Checks, 20 pts Each)

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 9 | 9 | 57 | 12.0% | 24.0% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 18 | 0 | 57 | 24.0% | 24.0% |
| Ed25519 vs PQ Crypto Coupling | 11 | 11 | 53 | 14.7% | 29.3% |
| ComputeBudget vs TxV2 Header Config | 25 | 3 | 47 | 33.3% | 37.3% |
| Web3.js v4 / Kit / ML-DSA Readiness | 16 | 39 | 20 | 21.3% | 73.3% |

## Summary Table (75 Repositories)

| Protocol | Repo | Category | Stars | Score | Grade | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---|---|---|---|---|
| LiteSVM | `LiteSVM/litesvm` (`3caa7675`) | Core SDKs & Frameworks | 653 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`fd0c47e4`) | Core SDKs & Frameworks | 475 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | 414 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Helius SDK | `helius-labs/helius-sdk` (`14f2b37d`) | Wallets, Infra & Core Baseline | 302 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | 256 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 219 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`5adf17b8`) | Multisigs, Oracles & Bridges | 76 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`e8cde282`) | Core SDKs & Frameworks | 67 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`69a82c5d`) | Wallets, Infra & Core Baseline | 10 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Pay | `solana-foundation/pay` (`e5782b1c`) | Wallets, Infra & Core Baseline | 1,815 | **90** | READY | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,031 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Pinocchio | `anza-xyz/pinocchio` (`826e59ed`) | Core SDKs & Frameworks | 982 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | 808 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | 652 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | 284 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Steel Framework | `regolith-labs/steel` (`5391d5e9`) | Core SDKs & Frameworks | 264 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | 254 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Manifest CLOB | `Bonasa-Tech/manifest` (`b6d725c0`) | DEXs & Aggregators | 161 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | 119 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | 60 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | 54 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | 50 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`efac70a2`) | Core SDKs & Frameworks | 37 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | 28 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | 8 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,036 | **80** | READY | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`5064a403`) | Core SDKs & Frameworks | 632 | **80** | READY | PASS | FAIL | PASS | PASS | PASS |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 328 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`ab1b0db3`) | Perps, Lending & Staking | 312 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| Kora Relayer | `solana-foundation/kora` (`2f2c2676`) | Wallets, Infra & Core Baseline | 206 | **80** | READY | PASS | FAIL | PASS | PASS | PASS |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | 129 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | 104 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | 834 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | 420 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`e7e5cabe`) | DEXs & Aggregators | 356 | **70** | PARTIAL | PASS | PASS | PASS | PARTIAL | FAIL |
| Mollusk SVM | `anza-xyz/mollusk` (`46ba00e2`) | Core SDKs & Frameworks | 313 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`24032a84`) | Wallets, Infra & Core Baseline | 270 | **70** | PARTIAL | PASS | FAIL | PASS | PASS | PARTIAL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **70** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PASS |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | 115 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 99 | **70** | PARTIAL | PARTIAL | PASS | PASS | PASS | FAIL |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`d61099ff`) | DEXs & Aggregators | 54 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | 47 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | 8 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Anchor Framework | `otter-sec/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,175 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`17a6f87a`) | Core SDKs & Frameworks | 2,780 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`c1c84d91`) | Wallets, Infra & Core Baseline | 1,584 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`a2b4711f`) | Core SDKs & Frameworks | 707 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`c64de398`) | Core SDKs & Frameworks | 269 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | 168 | **60** | PARTIAL | PARTIAL | PASS | PASS | PARTIAL | FAIL |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | 85 | **60** | PARTIAL | PASS | FAIL | PASS | FAIL | PASS |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Wallets, Infra & Core Baseline | 4 | **60** | PARTIAL | PASS | FAIL | PASS | FAIL | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`d495a323`) | DEXs & Aggregators | 315 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | 264 | **50** | PARTIAL | FAIL | PASS | PASS | PARTIAL | FAIL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 230 | **50** | PARTIAL | FAIL | PASS | PASS | FAIL | PARTIAL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | 45 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`228b5998`) | Wallets, Infra & Core Baseline | 24 | **50** | PARTIAL | FAIL | PASS | FAIL | PASS | PARTIAL |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`a2d90363`) | Wallets, Infra & Core Baseline | 2,024 | **40** | AT RISK | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`4e860363`) | Wallets, Infra & Core Baseline | 769 | **40** | AT RISK | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **40** | AT RISK | PASS | FAIL | PASS | FAIL | FAIL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | 113 | **40** | AT RISK | FAIL | PASS | PASS | FAIL | FAIL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | 84 | **40** | AT RISK | FAIL | PASS | PASS | FAIL | FAIL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | 410 | **10** | BROKEN | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | 163 | **10** | BROKEN | FAIL | FAIL | FAIL | FAIL | PARTIAL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **0** | BROKEN | FAIL | FAIL | FAIL | FAIL | FAIL |

## Reproduce Locally

```bash
python3 audit.py
```
