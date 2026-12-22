# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 22, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 77
- **Average Score:** 75.5 / 100
- **Grades:** READY (42), PARTIAL (28), AT RISK (5), BROKEN (2)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 3 | 12 | 62 | 3.9% | 19.5% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 10 | 1 | 66 | 13.0% | 14.3% |
| Ed25519 vs PQ Crypto Coupling | 11 | 12 | 54 | 14.3% | 29.9% |
| ComputeBudget vs TxV2 Header Config | 21 | 6 | 50 | 27.3% | 35.1% |
| Web3.js v4 / Kit / ML-DSA Readiness | 15 | 38 | 24 | 19.5% | 68.8% |

## Full Scoreboard

| Protocol | Repo | Category | Stars | Score | Grade | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---|---|---|---|---|
| LiteSVM | `LiteSVM/litesvm` (`b91f6bdd`) | Core SDKs & Frameworks | 653 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`2b8b0e4c`) | Core SDKs & Frameworks | 477 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | 414 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Helius SDK | `helius-labs/helius-sdk` (`41635835`) | Wallets, Infra & Core Baseline | 303 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | 256 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 219 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Kora Relayer | `solana-foundation/kora` (`b6d9d28e`) | Wallets, Infra & Core Baseline | 206 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`8efeac74`) | Multisigs, Oracles & Bridges | 77 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`7e6eeb56`) | Core SDKs & Frameworks | 67 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`8a4fd4f6`) | DEXs & Aggregators | 54 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`2a334874`) | Wallets, Infra & Core Baseline | 10 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| PQ Key Registry Program | `solana-program/pq-key-registry` (`c9fedb99`) | Wallets, Infra & Core Baseline | 3 | **100** | READY | PASS | PASS | PASS | PASS | PASS |
| Solana Pay | `solana-foundation/pay` (`3b00fc4c`) | Wallets, Infra & Core Baseline | 1,816 | **90** | READY | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,032 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Pinocchio | `anza-xyz/pinocchio` (`545b17ef`) | Core SDKs & Frameworks | 984 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | 808 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | 652 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | 284 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`8646ee67`) | Wallets, Infra & Core Baseline | 270 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Steel Framework | `regolith-labs/steel` (`03159e54`) | Core SDKs & Frameworks | 264 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | 254 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Manifest CLOB | `Bonasa-Tech/manifest` (`10054177`) | DEXs & Aggregators | 161 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | 119 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | 60 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | 54 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | 51 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`8f8dbd73`) | Core SDKs & Frameworks | 37 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | 29 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | 8 | **90** | READY | PASS | PASS | PASS | PASS | PARTIAL |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Wallets, Infra & Core Baseline | 4 | **90** | READY | PASS | PASS | PASS | PARTIAL | PASS |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,036 | **80** | READY | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`a812ec97`) | Core SDKs & Frameworks | 631 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`50aba7c4`) | DEXs & Aggregators | 356 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 329 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`08b89df3`) | DEXs & Aggregators | 316 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`a0b08053`) | Perps, Lending & Staking | 312 | **80** | READY | PASS | PASS | PASS | FAIL | PASS |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | 129 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | 104 | **80** | READY | PASS | PASS | FAIL | PASS | PASS |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **80** | READY | FAIL | PASS | PASS | PASS | PASS |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **80** | READY | PASS | PASS | PASS | PASS | FAIL |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`93cf9a5b`) | Wallets, Infra & Core Baseline | 2,024 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | 835 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`4e860363`) | Wallets, Infra & Core Baseline | 769 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`eebc6088`) | Core SDKs & Frameworks | 707 | **70** | PARTIAL | PASS | PARTIAL | FAIL | PASS | PASS |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | 420 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Mollusk SVM | `anza-xyz/mollusk` (`01995b11`) | Core SDKs & Frameworks | 313 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | 264 | **70** | PARTIAL | PASS | PASS | PASS | PARTIAL | FAIL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **70** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PASS |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | 115 | **70** | PARTIAL | PASS | PASS | PASS | FAIL | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 100 | **70** | PARTIAL | PARTIAL | PASS | PASS | PASS | FAIL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | 48 | **70** | PARTIAL | PASS | PASS | FAIL | PASS | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | 8 | **70** | PARTIAL | FAIL | PASS | PASS | PASS | PARTIAL |
| Agave Block Production | `anza-xyz/agave-block-production` (`cfa33f36`) | Wallets, Infra & Core Baseline | 2 | **70** | PARTIAL | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| Anchor Framework | `otter-sec/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,176 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`7adb7d47`) | Core SDKs & Frameworks | 2,781 | **60** | PARTIAL | PASS | FAIL | FAIL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`e7a07d70`) | Wallets, Infra & Core Baseline | 1,584 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **60** | PARTIAL | PARTIAL | PASS | PASS | FAIL | PARTIAL |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`05d5c16d`) | Core SDKs & Frameworks | 269 | **60** | PARTIAL | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 230 | **60** | PARTIAL | PARTIAL | PASS | PASS | FAIL | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | 168 | **60** | PARTIAL | PARTIAL | PASS | PASS | PARTIAL | FAIL |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | 113 | **60** | PARTIAL | PASS | PASS | PASS | FAIL | FAIL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **60** | PARTIAL | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | 85 | **60** | PARTIAL | PASS | FAIL | PASS | FAIL | PASS |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`52a650b3`) | Wallets, Infra & Core Baseline | 25 | **60** | PARTIAL | PARTIAL | PASS | FAIL | PASS | PARTIAL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | 84 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | 45 | **50** | PARTIAL | PARTIAL | PASS | PASS | FAIL | FAIL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **40** | AT RISK | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **40** | AT RISK | PASS | FAIL | PASS | FAIL | FAIL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **40** | AT RISK | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | 163 | **30** | AT RISK | FAIL | FAIL | FAIL | PASS | PARTIAL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | 410 | **10** | BROKEN | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **10** | BROKEN | PARTIAL | FAIL | FAIL | FAIL | FAIL |
