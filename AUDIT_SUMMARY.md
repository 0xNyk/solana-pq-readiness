# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 24, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 120
- **Average Score:** 38.4 / 100 over 63 repositories with something to test
- **Readiness:** BROAD (2), MODERATE (0), LIMITED (56), MINIMAL (5), SOURCE CHECKS ONLY (57)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 3 | 16 | 101 | 2.5% | 15.8% |
| Legacy wire cap review (1,232 B) | 18 | 17 | 85 | 15.0% | 29.2% |
| Ed25519 vs PQ Crypto Coupling | 20 | 27 | 73 | 16.7% | 39.2% |
| ComputeBudget vs TxV2 Header Config | 28 | 5 | 87 | 23.3% | 27.5% |
| Web3.js v2+ / Kit / ML-DSA Readiness | 20 | 63 | 37 | 16.7% | 69.2% |

## V2 parser results

The five source checks contribute up to 70 points. The newest stable build tested must pass every valid V2 fixture to earn the other 30. A build that reads none scores at most 40 overall, and so does a project whose transaction library reads none. A repository with no transaction reader has nothing to test. It is scored out of 70 and left out of the average.

2 passed, 0 partial, 42 failed and 76 without a comparable test.

- Solana Explorer (Solana Explorer parsers 0af6482b) passed 4/4 fixtures.
- Agave Edgenet (PQ Baseline) (agave-transaction-view c166a83a) passed 4/4 fixtures.
- x402 Solana Payments (@x402/svm 2.35.0) passed 0/4 fixtures.
- Solana Web3.js (@solana/web3.js 3.2.1) passed 0/4 fixtures.
- Agave Validator (Mainnet) (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Solana Pay (@solana/pay 1.2.0) passed 0/4 fixtures.
- Firedancer Validator (Firedancer 26.12.1) passed 0/4 fixtures.
- Trezor Suite Solana (@trezor/network-solana 10.0.1) passed 0/4 fixtures.
- Jito-Solana Validator (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Anza Kit (@solana/kit) (@solana/kit 8.7.0) passed 0/4 fixtures.
- Carbon Indexer (solana-transaction (wincode) 5.1.0) passed 0/4 fixtures.
- Surfpool (surfpool-core 1.12.0) passed 0/4 fixtures.
- Solders Python SDK (solders 0.29.0) passed 0/4 fixtures.
- Gill SDK (gill 0.14.0) passed 0/4 fixtures.
- Helius SDK (helius-sdk 5.0.0) passed 0/4 fixtures.
- Anza Solana SDK (solana-transaction 6.0.0) passed 0/4 fixtures.
- Yellowstone Vixen (Shipstern) (solana-transaction 4.3.0) passed 0/4 fixtures.
- Jito ShredStream Proxy (solana-entry 2.2.1) passed 0/4 fixtures.
- Metaplex Umi (@metaplex-foundation/umi-bundle-defaults 1.6.0) passed 0/4 fixtures.
- Kora Relayer (kora-lib 3.1.0) passed 0/4 fixtures.
- Jito TS SDK (jito-ts 4.2.1) passed 0/4 fixtures.
- Streamflow SDK (@streamflow/common 13.5.0) passed 0/4 fixtures.
- Solana Wallet Standard (@solana/wallet-standard-wallet-adapter-base 1.1.7) passed 0/4 fixtures.
- Yellowstone Jet (yellowstone-jet 4773928c) passed 0/4 fixtures.
- Paladin Validator (agave-transaction-view 3.1.4) passed 0/4 fixtures.
- Ledger Solana App (Ledger Solana app 1.18.1) passed 0/4 fixtures.
- Harmonic Agave (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Marinade TS SDK (@marinade.finance/marinade-ts-sdk 6.1.0) passed 0/4 fixtures.
- Harmonic Firedancer (Harmonic Firedancer 26.11.5) passed 0/4 fixtures.
- Rakurai Validator (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Agave SDK (Transaction View) (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Frankendancer Agave Runtime (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- FireBAM (FireBAM 26.12.1) passed 0/4 fixtures.
- Triton Preconfs Client (solana-transaction 4.3.0) passed 0/4 fixtures.
- Agave Block Production (agave-transaction-view 7.0.0) passed 0/4 fixtures.
- BitGo Solana SDK (@bitgo/sdk-coin-sol 8.23.1) passed 0/4 fixtures.
- Keystone Solana App (Keystone Solana app 1df3d22d) passed 0/4 fixtures.
- Solayer CLI & SDK (@solana/web3.js 1.95.3) passed 0/4 fixtures.
- Helium Program Library (@helium/spl-utils 0.16.1) passed 0/4 fixtures.
- Hyperlane Solana (@hyperlane-xyz/sealevel-sdk 46.0.0) passed 0/4 fixtures.
- OKX Solana Wallet SDK (@okxweb3/coin-solana 2.4.12) passed 0/4 fixtures.
- Chainlink Solana (solana-go 1.24.0) passed 0/4 fixtures.
- Drift Protocol v2 (@drift-labs/sdk 2.156.0) passed 0/4 fixtures.
- marginfi TS SDK (marginfi-v2-ui adcfdae4) passed 0/4 fixtures.

## Full Scoreboard

| Protocol | Repo | Category | Stars | Score | Grade | Source /70 | V2 /30 | Runtime | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---:|---:|---|---:|---:|---|---|---|---|---|---|
| Solana Explorer | `solana-foundation/explorer` (`b60cf5c0`) | Wallets, Infra & Core Baseline | 899 | **93/100** | BROAD | 63 | 30 | PASSED | PASS | PASS | PASS | PASS | PARTIAL |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Validators & Runtime | 4 | **93/100** | BROAD | 63 | 30 | PASSED | PASS | PARTIAL | PASS | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`2b8b0e4c`) | Core SDKs & Frameworks | 478 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | 256 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | 220 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Solana Keychain | `solana-foundation/solana-keychain` (`554715b9`) | Wallets, Infra & Core Baseline | 79 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`8c9c1ecf`) | Multisigs, Oracles & Bridges | 77 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| System Program Clients | `solana-program/system` (`664c4f9e`) | Core SDKs & Frameworks | 77 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`7e6eeb56`) | Core SDKs & Frameworks | 67 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Program Metadata Program | `solana-program/program-metadata` (`e08d4770`) | Core SDKs & Frameworks | 65 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`8a4fd4f6`) | DEXs & Aggregators | 54 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Upgradeable Loader v3 | `solana-program/loader-v3` (`dab80b6b`) | Core SDKs & Frameworks | 6 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| PQ Key Registry Program | `solana-program/pq-key-registry` (`c9fedb99`) | Wallets, Infra & Core Baseline | 3 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Loader v4 | `solana-program/loader-v4` (`b49f5757`) | Core SDKs & Frameworks | 2 | **70/70** | SOURCE | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Pinocchio | `anza-xyz/pinocchio` (`545b17ef`) | Core SDKs & Frameworks | 984 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | 808 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | 284 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Steel Framework | `regolith-labs/steel` (`03159e54`) | Core SDKs & Frameworks | 264 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | 254 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | 249 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Manifest CLOB | `Bonasa-Tech/manifest` (`10054177`) | DEXs & Aggregators | 161 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | 119 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | 60 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | 54 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | 51 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`8f8dbd73`) | Core SDKs & Frameworks | 37 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| ZK ElGamal Proof SDK | `solana-program/zk-elgamal-proof` (`eac70cf5`) | Core SDKs & Frameworks | 36 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | 29 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Fireblocks Web3 Adapter | `fireblocks/solana-web3-adapter` (`4480c47b`) | Wallets, Infra & Core Baseline | 10 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | 8 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| SPL Governance | `Mythic-Project/solana-program-library` (`5afaf6f5`) | Multisigs, Oracles & Bridges | 8 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Axelar Solana | `axelarnetwork/axelar-amplifier-solana` (`007229e5`) | Multisigs, Oracles & Bridges | 3 | **63/70** | SOURCE | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | 2,037 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`60a7606d`) | DEXs & Aggregators | 316 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PASS |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`a0b08053`) | Perps, Lending & Staking | 313 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PASS |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | 129 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PASS | PASS | FAIL |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | 60 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PASS |
| Swig Smart Wallet | `anagrambuild/swig-wallet` (`42f1662c`) | Wallets, Infra & Core Baseline | 50 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Address Lookup Table Program | `solana-program/address-lookup-table` (`5ce921dc`) | Core SDKs & Frameworks | 34 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | FAIL | PASS | PASS | PASS |
| Compute Budget Program Clients | `solana-program/compute-budget` (`b6fd7fb8`) | Core SDKs & Frameworks | 11 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PASS |
| Anza SVM | `anza-xyz/svm` (`11d56df5`) | Validators & Runtime | 9 | **56/70** | SOURCE | 56 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | 835 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PARTIAL |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | 420 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PARTIAL |
| Mollusk SVM | `anza-xyz/mollusk` (`01995b11`) | Core SDKs & Frameworks | 313 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PARTIAL |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | 264 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | PASS | PARTIAL | FAIL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | 115 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | 8 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PARTIAL |
| Nozomi QUIC Client | `temporalxyz/nozomi-quic-client` (`a3a8c37e`) | Wallets, Infra & Core Baseline | 2 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | FAIL | PASS | PASS | PARTIAL |
| Nozomi SDK | `temporalxyz/nozomi-sdk` (`5fcb664e`) | Wallets, Infra & Core Baseline | 0 | **49/70** | SOURCE | 49 | 0 | UNTESTED | PASS | FAIL | PASS | PASS | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | 85 | **42/70** | SOURCE | 42 | 0 | UNTESTED | PASS | FAIL | PASS | FAIL | PASS |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`52a650b3`) | Wallets, Infra & Core Baseline | 25 | **42/70** | SOURCE | 42 | 0 | UNTESTED | PARTIAL | PASS | FAIL | PASS | PARTIAL |
| x402 Solana Payments | `x402-foundation/x402` (`dcd6d4f6`) | Wallets, Infra & Core Baseline | 6,882 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| Anchor Framework | `solana-foundation/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | 5,176 | **40/100** | LIMITED | 56 | 0 | UNTESTED | PASS | PASS | PASS | PASS | FAIL |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`da86db1a`) | Core SDKs & Frameworks | 2,780 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | FAIL | PASS | PASS |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`ef32498a`) | Validators & Runtime | 2,025 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Solana Pay | `solana-foundation/pay` (`3b00fc4c`) | Wallets, Infra & Core Baseline | 1,816 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | FAIL | PARTIAL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`50dbd2ea`) | Validators & Runtime | 1,584 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Trezor Suite Solana | `trezor/trezor-suite` (`c7e0df7a`) | Wallets, Infra & Core Baseline | 1,102 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | PASS | FAIL | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | 1,032 | **40/100** | LIMITED | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`d78ce921`) | Validators & Runtime | 769 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`eebc6088`) | Core SDKs & Frameworks | 708 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| LiteSVM | `LiteSVM/litesvm` (`b91f6bdd`) | Core SDKs & Frameworks | 653 | **40/100** | LIMITED | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | 652 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`da7dbcd8`) | Core SDKs & Frameworks | 630 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Solders Python SDK | `kevinheavey/solders` (`d16a99f1`) | Core SDKs & Frameworks | 454 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | 414 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | PASS | FAIL | PASS |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`50aba7c4`) | DEXs & Aggregators | 356 | **40/100** | LIMITED | 56 | 0 | UNTESTED | PASS | PASS | PASS | PASS | FAIL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | 329 | **40/100** | LIMITED | 56 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Helius SDK | `helius-labs/helius-sdk` (`41635835`) | Wallets, Infra & Core Baseline | 303 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`05d5c16d`) | Core SDKs & Frameworks | 270 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`8646ee67`) | Wallets, Infra & Core Baseline | 270 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PASS | PASS | PARTIAL |
| Jito ShredStream Proxy | `jito-labs/shredstream-proxy` (`b96e369f`) | Wallets, Infra & Core Baseline | 246 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PASS | PASS | PARTIAL |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | 243 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Coinbase CDP Solana SDK | `coinbase/cdp-sdk` (`91e48a6f`) | Wallets, Infra & Core Baseline | 213 | **40/100** | LIMITED | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Kora Relayer | `solana-foundation/kora` (`0ef220b4`) | Wallets, Infra & Core Baseline | 205 | **40/100** | LIMITED | 70 | 0 | FAILED | PASS | PASS | PASS | PASS | PASS |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | 200 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | 168 | **40/100** | LIMITED | 42 | 0 | FAILED | PARTIAL | PASS | PASS | PARTIAL | FAIL |
| Jito Geyser gRPC Plugin | `jito-foundation/geyser-grpc-plugin` (`c9a99618`) | Wallets, Infra & Core Baseline | 146 | **40/100** | LIMITED | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | 138 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Metaplex DAS API | `metaplex-foundation/digital-asset-rpc-infrastructure` (`2474d84b`) | Wallets, Infra & Core Baseline | 121 | **40/100** | LIMITED | 63 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PARTIAL |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | 114 | **40/100** | LIMITED | 42 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | 104 | **40/100** | LIMITED | 63 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone Jet | `rpcpool/yellowstone-jet` (`4773928c`) | Wallets, Infra & Core Baseline | 103 | **40/100** | LIMITED | 42 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | 100 | **40/100** | LIMITED | 49 | 0 | UNTESTED | PARTIAL | PASS | PASS | PASS | FAIL |
| Paladin Validator | `paladin-bladesmith/paladin-solana` (`fae920dd`) | Validators & Runtime | 63 | **40/100** | LIMITED | 42 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| Chainlink CCIP Solana | `smartcontractkit/chainlink-ccip` (`5b75fb3f`) | Multisigs, Oracles & Bridges | 54 | **40/100** | LIMITED | 49 | 0 | UNTESTED | PASS | PASS | PASS | FAIL | PARTIAL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | 48 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Squads Smart Accounts | `Squads-Protocol/smart-account-program` (`339f2e28`) | Multisigs, Oracles & Bridges | 46 | **40/100** | LIMITED | 49 | 0 | UNTESTED | PASS | FAIL | PASS | PASS | PARTIAL |
| Harmonic Agave | `harmonic/salsa` (`cf34bdc4`) | Validators & Runtime | 42 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | 24 | **40/100** | LIMITED | 56 | 0 | FAILED | PASS | PASS | PASS | PASS | FAIL |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`2a334874`) | Wallets, Infra & Core Baseline | 10 | **40/100** | LIMITED | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Harmonic Firedancer | `harmonic/samba` (`8c49d3d0`) | Validators & Runtime | 9 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Rakurai Validator | `rakurai-io/rakurai-validator` (`89cdb021`) | Validators & Runtime | 8 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Agave SDK (Transaction View) | `anza-xyz/agave-sdk` (`fa6de876`) | Validators & Runtime | 7 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PASS | PASS | PARTIAL |
| Frankendancer Agave Runtime | `firedancer-io/agave` (`b9b952e8`) | Validators & Runtime | 7 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Programmatic Signer | `solana-program/programmatic-signer` (`be4bc842`) | Core SDKs & Frameworks | 6 | **40/100** | LIMITED | 70 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| FireBAM | `jito-foundation/firebam` (`d6879384`) | Validators & Runtime | 5 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Triton Preconfs Client | `rpcpool/preconfs-client` (`f5d65664`) | Wallets, Infra & Core Baseline | 3 | **40/100** | LIMITED | 63 | 0 | FAILED | PASS | PASS | PASS | PASS | PARTIAL |
| Agave Block Production | `anza-xyz/agave-block-production` (`cfa33f36`) | Validators & Runtime | 2 | **40/100** | LIMITED | 49 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| BitGo Solana SDK | `BitGo/BitGoJS` (`b18240cf`) | Wallets, Infra & Core Baseline | 406 | **35/100** | LIMITED | 35 | 0 | FAILED | PARTIAL | PASS | FAIL | PASS | FAIL |
| Keystone Solana App | `KeystoneHQ/keystone3-firmware` (`1df3d22d`) | Wallets, Infra & Core Baseline | 232 | **35/100** | LIMITED | 35 | 0 | FAILED | PASS | FAIL | FAIL | PASS | PARTIAL |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | 231 | **35/70** | SOURCE | 35 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | PARTIAL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | 45 | **35/100** | LIMITED | 35 | 0 | FAILED | PARTIAL | PASS | PASS | FAIL | FAIL |
| Reown AppKit Solana | `reown-com/appkit` (`6ee9c0af`) | Wallets, Infra & Core Baseline | 5,457 | **28/100** | LIMITED | 28 | 0 | UNTESTED | FAIL | PASS | FAIL | FAIL | PASS |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | 576 | **28/70** | SOURCE | 28 | 0 | UNTESTED | PARTIAL | FAIL | PASS | FAIL | PARTIAL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | 253 | **28/70** | SOURCE | 28 | 0 | UNTESTED | PARTIAL | PARTIAL | PASS | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | 208 | **28/70** | SOURCE | 28 | 0 | UNTESTED | PASS | FAIL | PASS | FAIL | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | 163 | **28/100** | LIMITED | 28 | 0 | FAILED | FAIL | PARTIAL | FAIL | PASS | PARTIAL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | 113 | **28/100** | LIMITED | 28 | 0 | UNTESTED | PASS | FAIL | PASS | FAIL | FAIL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | 93 | **28/70** | SOURCE | 28 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | 85 | **28/70** | SOURCE | 28 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Hyperlane Solana | `hyperlane-xyz/hyperlane-monorepo` (`bba62cc6`) | Multisigs, Oracles & Bridges | 76 | **28/100** | LIMITED | 28 | 0 | FAILED | PARTIAL | FAIL | FAIL | PASS | PARTIAL |
| SPL Stake Pool | `solana-program/stake-pool` (`98889d02`) | Perps, Lending & Staking | 40 | **28/70** | SOURCE | 28 | 0 | UNTESTED | FAIL | PASS | PASS | FAIL | FAIL |
| LazorKit Passkey Wallet | `lazor-kit/lazor-kit` (`20fd18a0`) | Wallets, Infra & Core Baseline | 36 | **28/100** | LIMITED | 28 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PARTIAL | FAIL |
| OKX Solana Wallet SDK | `okx/js-wallet-sdk` (`8d5e8089`) | Wallets, Infra & Core Baseline | 383 | **21/100** | MINIMAL | 21 | 0 | FAILED | PARTIAL | PASS | FAIL | FAIL | FAIL |
| Chainlink Solana | `smartcontractkit/chainlink-solana` (`2b8b24ff`) | Multisigs, Oracles & Bridges | 92 | **21/100** | MINIMAL | 21 | 0 | FAILED | PARTIAL | FAIL | FAIL | PASS | FAIL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | 84 | **21/70** | SOURCE | 21 | 0 | UNTESTED | PARTIAL | FAIL | PASS | FAIL | FAIL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | 341 | **14/100** | MINIMAL | 14 | 0 | UNTESTED | PARTIAL | FAIL | FAIL | FAIL | PARTIAL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | 410 | **7/100** | MINIMAL | 7 | 0 | FAILED | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | 100 | **7/100** | MINIMAL | 7 | 0 | FAILED | PARTIAL | FAIL | FAIL | FAIL | FAIL |
