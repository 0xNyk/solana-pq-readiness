# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 23, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 101
- **Average Score:** 70.4 / 100
- **Readiness:** BROAD (53), MODERATE (22), LIMITED (23), MINIMAL (3)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 3 | 16 | 82 | 3.0% | 18.8% |
| TxV2 8 KB Wire Cap (vs 1,232 B) | 15 | 5 | 81 | 14.9% | 19.8% |
| Ed25519 vs PQ Crypto Coupling | 19 | 20 | 62 | 18.8% | 38.6% |
| ComputeBudget vs TxV2 Header Config | 28 | 3 | 70 | 27.7% | 30.7% |
| Web3.js v2+ / Kit / ML-DSA Readiness | 20 | 49 | 32 | 19.8% | 68.3% |

## V2 parser results

If every tested build failed to read every valid V2 fixture, the score cannot exceed 40. The five source checks remain visible below.

- Solana Web3.js (@solana/web3.js 1.99.0, 3.2.1) scored 80 on source and 40 overall.
- Firedancer Validator (Firedancer 26.12.1) scored 80 on source and 40 overall.
- Anza Kit (@solana/kit) (@solana/kit 8.7.0) scored 70 on source and 40 overall.
- Solders Python SDK (solders 0.29.0) scored 80 on source and 40 overall.
- Gill SDK (gill 0.14.0) scored 80 on source and 40 overall.
- Anza Solana SDK (solana-transaction 6.0.0) scored 80 on source and 40 overall.
- Metaplex Umi (@metaplex-foundation/umi-bundle-defaults 1.6.0) scored 80 on source and 40 overall.
- Ledger Solana App (Ledger Solana app 1.18.1) scored 70 on source and 40 overall.
- Solflare Wallet SDK (@solflare-wallet/sdk 1.4.3) scored 100 on source and 40 overall.

## Full Scoreboard

| Protocol | Repo | Category | Stars | Score | Grade | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---|---|---|---|---|
| LiteSVM | `LiteSVM/litesvm` (`b91f6bdd`) | Core SDKs & Frameworks | 653 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`2b8b0e4c`) | Core SDKs & Frameworks | 478 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | 256 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 220 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Coinbase CDP Solana SDK | `coinbase/cdp-sdk` (`91e48a6f`) | Wallets, Infra & Core Baseline | 213 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Kora Relayer | `solana-foundation/kora` (`0ef220b4`) | Wallets, Infra & Core Baseline | 205 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`8c9c1ecf`) | Multisigs, Oracles & Bridges | 77 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| System Program Clients | `solana-program/system` (`664c4f9e`) | Core SDKs & Frameworks | 77 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`7e6eeb56`) | Core SDKs & Frameworks | 67 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Program Metadata Program | `solana-program/program-metadata` (`e08d4770`) | Core SDKs & Frameworks | 65 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`8a4fd4f6`) | DEXs & Aggregators | 54 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Wallets, Infra & Core Baseline | 4 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| PQ Key Registry Program | `solana-program/pq-key-registry` (`c9fedb99`) | Wallets, Infra & Core Baseline | 3 | **100** | BROAD | PASS | PASS | PASS | PASS | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,032 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Pinocchio | `anza-xyz/pinocchio` (`545b17ef`) | Core SDKs & Frameworks | 984 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Solana Explorer | `solana-foundation/explorer` (`b60cf5c0`) | Wallets, Infra & Core Baseline | 899 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | 808 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Helius SDK | `helius-labs/helius-sdk` (`41635835`) | Wallets, Infra & Core Baseline | 303 | **90** | BROAD | PASS | PASS | PARTIAL | PASS | PASS |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | 284 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`8646ee67`) | Wallets, Infra & Core Baseline | 270 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Steel Framework | `regolith-labs/steel` (`03159e54`) | Core SDKs & Frameworks | 264 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | 254 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Manifest CLOB | `Bonasa-Tech/manifest` (`10054177`) | DEXs & Aggregators | 161 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex DAS API | `metaplex-foundation/digital-asset-rpc-infrastructure` (`2474d84b`) | Wallets, Infra & Core Baseline | 121 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | 119 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | 104 | **90** | BROAD | PASS | PASS | PARTIAL | PASS | PASS |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | 60 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | 54 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Chainlink CCIP Solana | `smartcontractkit/chainlink-ccip` (`5b75fb3f`) | Multisigs, Oracles & Bridges | 54 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | 51 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`8f8dbd73`) | Core SDKs & Frameworks | 37 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| ZK ElGamal Proof SDK | `solana-program/zk-elgamal-proof` (`eac70cf5`) | Core SDKs & Frameworks | 36 | **90** | BROAD | PASS | PASS | PARTIAL | PASS | PASS |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | 29 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Fireblocks Web3 Adapter | `fireblocks/solana-web3-adapter` (`4480c47b`) | Wallets, Infra & Core Baseline | 10 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | 8 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Governance | `Mythic-Project/solana-program-library` (`5afaf6f5`) | Multisigs, Oracles & Bridges | 8 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Axelar Solana | `axelarnetwork/axelar-amplifier-solana` (`007229e5`) | Multisigs, Oracles & Bridges | 3 | **90** | BROAD | PASS | PASS | PASS | PASS | PARTIAL |
| Anchor Framework | `otter-sec/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,176 | **80** | BROAD | PASS | PASS | PASS | PASS | FAIL |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,037 | **80** | BROAD | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`ef32498a`) | Wallets, Infra & Core Baseline | 2,025 | **80** | BROAD | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Trezor Suite Solana | `trezor/trezor-suite` (`c7e0df7a`) | Wallets, Infra & Core Baseline | 1,102 | **80** | BROAD | PASS | PASS | PASS | FAIL | PASS |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`d78ce921`) | Wallets, Infra & Core Baseline | 769 | **80** | BROAD | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`50aba7c4`) | DEXs & Aggregators | 356 | **80** | BROAD | PASS | PASS | PASS | PASS | FAIL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 329 | **80** | BROAD | PASS | PASS | FAIL | PASS | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`60a7606d`) | DEXs & Aggregators | 316 | **80** | BROAD | PASS | PASS | PASS | FAIL | PASS |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`a0b08053`) | Perps, Lending & Staking | 313 | **80** | BROAD | PASS | PASS | PASS | FAIL | PASS |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | 129 | **80** | BROAD | PASS | PASS | PASS | PASS | FAIL |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **80** | BROAD | PASS | PASS | PASS | FAIL | PASS |
| Swig Smart Wallet | `anagrambuild/swig-wallet` (`42f1662c`) | Wallets, Infra & Core Baseline | 50 | **80** | BROAD | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Address Lookup Table Program | `solana-program/address-lookup-table` (`5ce921dc`) | Core SDKs & Frameworks | 34 | **80** | BROAD | PASS | FAIL | PASS | PASS | PASS |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **80** | BROAD | PASS | PASS | PASS | PASS | FAIL |
| Agave Block Production | `anza-xyz/agave-block-production` (`cfa33f36`) | Wallets, Infra & Core Baseline | 2 | **80** | BROAD | PASS | PASS | PARTIAL | PASS | PARTIAL |
| x402 Solana Payments | `x402-foundation/x402` (`dcd6d4f6`) | Wallets, Infra & Core Baseline | 6,882 | **70** | MODERATE | PASS | PARTIAL | FAIL | PASS | PASS |
| Solana Pay | `solana-foundation/pay` (`3b00fc4c`) | Wallets, Infra & Core Baseline | 1,816 | **70** | MODERATE | PASS | FAIL | PARTIAL | PASS | PASS |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | 835 | **70** | MODERATE | PASS | PASS | PASS | FAIL | PARTIAL |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | 652 | **70** | MODERATE | PASS | PASS | FAIL | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`ab0d7375`) | Core SDKs & Frameworks | 631 | **70** | MODERATE | PASS | PASS | PARTIAL | FAIL | PASS |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | 420 | **70** | MODERATE | PASS | PASS | PASS | FAIL | PARTIAL |
| Mollusk SVM | `anza-xyz/mollusk` (`01995b11`) | Core SDKs & Frameworks | 313 | **70** | MODERATE | PASS | PASS | FAIL | PASS | PARTIAL |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | 264 | **70** | MODERATE | PASS | PASS | PASS | PARTIAL | FAIL |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **70** | MODERATE | PASS | PASS | FAIL | PASS | PARTIAL |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **70** | MODERATE | PASS | PASS | FAIL | PASS | PARTIAL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | 115 | **70** | MODERATE | PASS | PASS | PASS | FAIL | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 100 | **70** | MODERATE | PARTIAL | PASS | PASS | PASS | FAIL |
| Squads Smart Accounts | `Squads-Protocol/smart-account-program` (`339f2e28`) | Multisigs, Oracles & Bridges | 46 | **70** | MODERATE | PASS | FAIL | PASS | PASS | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | 8 | **70** | MODERATE | PASS | PASS | PASS | FAIL | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | 168 | **60** | MODERATE | PARTIAL | PASS | PASS | PARTIAL | FAIL |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **60** | MODERATE | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | 85 | **60** | MODERATE | PASS | FAIL | PASS | FAIL | PASS |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`52a650b3`) | Wallets, Infra & Core Baseline | 25 | **60** | MODERATE | PARTIAL | PASS | FAIL | PASS | PARTIAL |
| BitGo Solana SDK | `BitGo/BitGoJS` (`2b5657f7`) | Wallets, Infra & Core Baseline | 406 | **50** | MODERATE | PARTIAL | PASS | FAIL | PASS | FAIL |
| Keystone Solana App | `KeystoneHQ/keystone3-firmware` (`1df3d22d`) | Wallets, Infra & Core Baseline | 232 | **50** | MODERATE | PASS | FAIL | FAIL | PASS | PARTIAL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 231 | **50** | MODERATE | PARTIAL | PASS | PARTIAL | FAIL | PARTIAL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | 45 | **50** | MODERATE | PARTIAL | PASS | PASS | FAIL | FAIL |
| Reown AppKit Solana | `reown-com/appkit` (`6ee9c0af`) | Wallets, Infra & Core Baseline | 5,457 | **40** | LIMITED | FAIL | PASS | FAIL | FAIL | PASS |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`da86db1a`) | Core SDKs & Frameworks | 2,780 | **40** | LIMITED | PASS | PASS | FAIL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`50dbd2ea`) | Wallets, Infra & Core Baseline | 1,584 | **40** | LIMITED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`eebc6088`) | Core SDKs & Frameworks | 708 | **40** | LIMITED | PASS | PARTIAL | FAIL | PASS | PASS |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **40** | LIMITED | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Solders Python SDK | `kevinheavey/solders` (`d16a99f1`) | Core SDKs & Frameworks | 454 | **40** | LIMITED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | 414 | **40** | LIMITED | PASS | PASS | PASS | FAIL | PASS |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`05d5c16d`) | Core SDKs & Frameworks | 270 | **40** | LIMITED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **40** | LIMITED | PARTIAL | PARTIAL | PASS | FAIL | FAIL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **40** | LIMITED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **40** | LIMITED | PASS | FAIL | PASS | FAIL | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | 163 | **40** | LIMITED | FAIL | PARTIAL | FAIL | PASS | PARTIAL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | 113 | **40** | LIMITED | PASS | FAIL | PASS | FAIL | FAIL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **40** | LIMITED | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Chainlink Solana | `smartcontractkit/chainlink-solana` (`2b8b24ff`) | Multisigs, Oracles & Bridges | 92 | **40** | LIMITED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **40** | LIMITED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Hyperlane Solana | `hyperlane-xyz/hyperlane-monorepo` (`bba62cc6`) | Multisigs, Oracles & Bridges | 76 | **40** | LIMITED | PARTIAL | FAIL | FAIL | PASS | PARTIAL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | 48 | **40** | LIMITED | PASS | PASS | FAIL | PASS | PARTIAL |
| SPL Stake Pool | `solana-program/stake-pool` (`98889d02`) | Perps, Lending & Staking | 40 | **40** | LIMITED | FAIL | PASS | PASS | FAIL | FAIL |
| LazorKit Passkey Wallet | `lazor-kit/lazor-kit` (`20fd18a0`) | Wallets, Infra & Core Baseline | 36 | **40** | LIMITED | PASS | FAIL | PARTIAL | PARTIAL | FAIL |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`2a334874`) | Wallets, Infra & Core Baseline | 10 | **40** | LIMITED | PASS | PASS | PASS | PASS | PASS |
| OKX Solana Wallet SDK | `okx/js-wallet-sdk` (`8d5e8089`) | Wallets, Infra & Core Baseline | 383 | **30** | LIMITED | PARTIAL | PASS | FAIL | FAIL | FAIL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | 84 | **30** | LIMITED | PARTIAL | FAIL | PASS | FAIL | FAIL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **20** | MINIMAL | PARTIAL | FAIL | FAIL | FAIL | PARTIAL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | 410 | **10** | MINIMAL | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **10** | MINIMAL | PARTIAL | FAIL | FAIL | FAIL | FAIL |
