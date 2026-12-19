# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 19, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 30
- **Average Score:** 63.3 / 100
- **Grades:** READY (9), PARTIAL (14), AT RISK (6), BROKEN (1)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 4 | 6 | 20 | 13.3% | 33.3% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 9 | 0 | 21 | 30.0% | 30.0% |
| Ed25519 vs PQ Crypto Coupling | 6 | 8 | 16 | 20.0% | 46.7% |
| ComputeBudget vs TxV2 Header Config | 13 | 1 | 16 | 43.3% | 46.7% |
| Web3.js v4 / Kit / ML-DSA Readiness | 9 | 13 | 8 | 30.0% | 73.3% |

## Full Scoreboard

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
