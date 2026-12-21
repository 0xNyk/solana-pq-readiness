# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 21, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 77
- **Average Score:** 74.2 / 100
- **Grades:** READY (39), PARTIAL (30), AT RISK (5), BROKEN (3)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 3 | 12 | 62 | 3.9% | 19.5% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 14 | 1 | 62 | 18.2% | 19.5% |
| Ed25519 vs PQ Crypto Coupling | 11 | 12 | 54 | 14.3% | 29.9% |
| ComputeBudget vs TxV2 Header Config | 21 | 7 | 49 | 27.3% | 36.4% |
| Web3.js v4 / Kit / ML-DSA Readiness | 15 | 39 | 23 | 19.5% | 70.1% |

## Full Scoreboard

| Protocol | Repo | Category | Stars | Score | Grade | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---|---|---|---|---|
| LiteSVM | `LiteSVM/litesvm` (`4d8a6cf9`) | Core SDKs & Frameworks | 653 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`94d5fe69`) | Core SDKs & Frameworks | 476 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | 414 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Helius SDK | `helius-labs/helius-sdk` (`41635835`) | Wallets, Infra & Core Baseline | 302 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | 256 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 219 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`8efeac74`) | Multisigs, Oracles & Bridges | 76 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`978129b4`) | Core SDKs & Frameworks | 67 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`8a4fd4f6`) | DEXs & Aggregators | 54 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`69a82c5d`) | Wallets, Infra & Core Baseline | 10 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| PQ Key Registry Program | `solana-program/pq-key-registry` (`2230e07d`) | Wallets, Infra & Core Baseline | 2 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Pay | `solana-foundation/pay` (`e5782b1c`) | Wallets, Infra & Core Baseline | 1,816 | **90** | READY | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,032 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Pinocchio | `anza-xyz/pinocchio` (`545b17ef`) | Core SDKs & Frameworks | 983 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | 808 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | 652 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`5064a403`) | Core SDKs & Frameworks | 631 | **90** | READY | PASS | PARTIAL | PASS | PASS | PASS |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | 284 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Steel Framework | `regolith-labs/steel` (`03159e54`) | Core SDKs & Frameworks | 264 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | 254 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Manifest CLOB | `Bonasa-Tech/manifest` (`affc092b`) | DEXs & Aggregators | 161 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | 119 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | 60 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | 54 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | 50 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`efac70a2`) | Core SDKs & Frameworks | 37 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | 29 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | 8 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Wallets, Infra & Core Baseline | 4 | **90** | READY | PASS | PASS | PASS | PARTIAL | PASS |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,035 | **80** | READY | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 328 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`08b89df3`) | DEXs & Aggregators | 316 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`a0b08053`) | Perps, Lending & Staking | 312 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| Kora Relayer | `solana-foundation/kora` (`d2ab5a78`) | Wallets, Infra & Core Baseline | 206 | **80** | READY | PASS | FAIL | PASS | PASS | PASS |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | 129 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | 104 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`60f4d2a4`) | Wallets, Infra & Core Baseline | 2,024 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | 835 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`4e860363`) | Wallets, Infra & Core Baseline | 769 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | 420 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`50aba7c4`) | DEXs & Aggregators | 356 | **70** | PARTIAL | PASS | PASS | PASS | PARTIAL | FAIL |
| Mollusk SVM | `anza-xyz/mollusk` (`ca125d91`) | Core SDKs & Frameworks | 313 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`8646ee67`) | Wallets, Infra & Core Baseline | 270 | **70** | PARTIAL | PASS | FAIL | PASS | PASS | PARTIAL |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | 264 | **70** | PARTIAL | PASS | PASS | PASS | PARTIAL | FAIL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **70** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PASS |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | 115 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 99 | **70** | PARTIAL | PARTIAL | PASS | PASS | PASS | FAIL |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | 48 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | 8 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Agave Block Production | `anza-xyz/agave-block-production` (`cfa33f36`) | Wallets, Infra & Core Baseline | 2 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| Anchor Framework | `otter-sec/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,175 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`7adb7d47`) | Core SDKs & Frameworks | 2,780 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`dc59571f`) | Wallets, Infra & Core Baseline | 1,585 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`f905808a`) | Core SDKs & Frameworks | 707 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`05d5c16d`) | Core SDKs & Frameworks | 269 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 230 | **60** | PARTIAL | PARTIAL | PASS | PASS | FAIL | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | 168 | **60** | PARTIAL | PARTIAL | PASS | PASS | PARTIAL | FAIL |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | 113 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | 85 | **60** | PARTIAL | PASS | FAIL | PASS | FAIL | PASS |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`52a650b3`) | Wallets, Infra & Core Baseline | 24 | **60** | PARTIAL | PARTIAL | PASS | FAIL | PASS | PARTIAL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | 84 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | 45 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **40** | AT RISK | PASS | FAIL | PASS | FAIL | FAIL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | 410 | **10** | BROKEN | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | 163 | **10** | BROKEN | FAIL | FAIL | FAIL | FAIL | PARTIAL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **10** | BROKEN | PARTIAL | FAIL | FAIL | FAIL | FAIL |
