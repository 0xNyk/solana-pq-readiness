# Solana Post-Quantum Readiness Audit Summary

- **Audit Date:** Dec 26, 2026 (Solana Edgenet `5.0.0-alpha.2` baseline)
- **Repositories Audited:** 250
- **Transaction-Handling Average:** 28.5 / 100 (star-weighted 27.8 / 100) over 115 tested reader repositories
- **Programs & Tools (Source-Only Track):** 85 repositories, 76.4 / 100 avg, 56 source-clean, 2 PQ-native at 100/100
- **Readiness:** BROAD (0), MODERATE (2), LIMITED (98), MINIMAL (15), SOURCE CHECKS ONLY (135)

## Failure Rates Across the 5 Checks

| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |
|---|---:|---:|---:|---:|---:|
| Off-Curve ML-DSA-44 ATA/PDA | 4 | 21 | 225 | 1.6% | 10.0% |
| Transaction size limits (1,232 B and 4,096 B) | 32 | 29 | 189 | 12.8% | 24.4% |
| Ed25519 vs PQ Crypto Coupling | 49 | 198 | 3 | 19.6% | 98.8% |
| ComputeBudget vs TxV2 Header Config | 50 | 8 | 192 | 20.0% | 23.2% |
| Web3.js v2+ / Kit / ML-DSA Readiness | 34 | 81 | 135 | 13.6% | 46.0% |

## V2 parser results

Track 1 (transaction-handling repositories: validators, wallets, SDKs, explorers, indexers, and tx-lifecycle repos) scores 50 points from static source checks (10/5/0), 20 points for passing every valid V2 8 KiB fixture on the newest stable build, 10 points for passing 12 KiB wire probes without an 8 KiB cap (requires a V2 pass), and 20 points for verified end-to-end post-quantum signing and verification tests. A build that reads no V2 fixtures scores at most 30 overall, and so does a project whose transaction library reads none. Track 2 (on-chain programs, IDLs, and frameworks with no wire reader) scores its five applicable source checks out of 100 (20/10/0), caps at 60/100 on any breakage FAIL (off_curve, wire_limit, or crypto_assumptions), receives grade SOURCE, and is excluded from the transaction-handling average.

2 passed, 0 partial, 50 failed and 198 without a comparable test.

- Solana Explorer (Solana Explorer parsers c3a7400e) passed 4/4 fixtures.
- Agave Edgenet (PQ Baseline) (agave-transaction-view c166a83a) passed 4/4 fixtures.
- x402 Solana Payments (@x402/svm 2.35.0) passed 0/4 fixtures.
- Trust Wallet Core (Trust Wallet Core 4.11.2) passed 0/4 fixtures.
- Solana Web3.js (@solana/web3.js 3.2.1) passed 0/4 fixtures.
- Agave Validator (Mainnet) (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Solana Pay (@solana/pay 1.2.0) passed 0/4 fixtures.
- Solana Go SDK (solana-go 2.4.0) passed 0/4 fixtures.
- Firedancer Validator (Firedancer 26.12.1) passed 0/4 fixtures.
- Trezor Suite Solana (@trezor/network-solana 10.0.1) passed 0/4 fixtures.
- Jito-Solana Validator (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Anza Kit (@solana/kit) (@solana/kit 8.7.0) passed 0/4 fixtures.
- Carbon Indexer (solana-transaction (wincode) 5.1.0) passed 0/4 fixtures.
- Surfpool (surfpool-core 1.12.0) passed 0/4 fixtures.
- Solders Python SDK (solders 0.29.0) passed 0/4 fixtures.
- Gem Wallet Solana (gem_solana 9226882a) passed 0/4 fixtures.
- Gill SDK (gill 0.14.0) passed 0/4 fixtures.
- Solnet .NET SDK (Solnet 10.0.0) passed 0/4 fixtures.
- Helius SDK (helius-sdk 5.0.0) passed 0/4 fixtures.
- Anza Solana SDK (solana-transaction 6.0.0) passed 0/4 fixtures.
- Yellowstone Vixen (Shipstern) (solana-transaction 4.3.0) passed 0/4 fixtures.
- Jito ShredStream Proxy (solana-entry 2.2.1) passed 0/4 fixtures.
- Metaplex Umi (@metaplex-foundation/umi-bundle-defaults 1.6.0) passed 0/4 fixtures.
- Keystone Solana App (Keystone Solana app fb78f3f6) passed 0/4 fixtures.
- Kora Relayer (kora-lib 3.1.0) passed 0/4 fixtures.
- Jito TS SDK (jito-ts 4.2.1) passed 0/4 fixtures.
- Solana Wallet Standard (@solana/wallet-standard-wallet-adapter-base 1.1.7) passed 0/4 fixtures.
- Yellowstone Jet (yellowstone-jet 4773928c) passed 0/4 fixtures.
- Turnkey Solana Parser (solana_parser 89e43c85) passed 0/4 fixtures.
- Sava Java SDK (sava 25.13.6) passed 0/4 fixtures.
- Paladin Validator (agave-transaction-view 3.1.4) passed 0/4 fixtures.
- Ledger Solana App (Ledger Solana app 1.18.1) passed 0/4 fixtures.
- Harmonic Agave (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Marinade TS SDK (@marinade.finance/marinade-ts-sdk 6.1.0) passed 0/4 fixtures.
- Solana Mobile web3-core (web3-solana 0.3.1) passed 0/4 fixtures.
- Harmonic Firedancer (Harmonic Firedancer 26.11.5) passed 0/4 fixtures.
- Rakurai Validator (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Agave SDK (Transaction View) (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- Frankendancer Agave Runtime (agave-transaction-view 10.1.0) passed 0/4 fixtures.
- FireBAM (FireBAM 26.12.1) passed 0/4 fixtures.
- Triton Preconfs Client (solana-transaction 4.3.0) passed 0/4 fixtures.
- Agave Block Production (agave-transaction-view 7.0.0) passed 0/4 fixtures.
- Streamflow SDK (@streamflow/common 13.5.0) passed 0/4 fixtures.
- micro-sol-signer (micro-sol-signer 0.8.2) passed 0/4 fixtures.
- BitGo Solana SDK (@bitgo/sdk-coin-sol 8.24.0) passed 0/4 fixtures.
- Helium Program Library (@helium/spl-utils 0.16.1) passed 0/4 fixtures.
- Hyperlane Solana (@hyperlane-xyz/sealevel-sdk 46.0.0) passed 0/4 fixtures.
- Solayer CLI & SDK (@solana/web3.js 1.95.3) passed 0/4 fixtures.
- OKX Solana Wallet SDK (@okxweb3/coin-solana 2.4.12) passed 0/4 fixtures.
- Chainlink Solana (solana-go 1.24.0) passed 0/4 fixtures.
- Drift Protocol v2 (@drift-labs/sdk 2.156.0) passed 0/4 fixtures.
- marginfi TS SDK (marginfi-v2-ui adcfdae4) passed 0/4 fixtures.

## Full Scoreboard

| Protocol | Repo | Category | Track | Stars | Score | Grade | Source | V2 /20 | 12 KiB /10 | PQ RT /20 | Runtime | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |
|---|---|---|---|---:|---:|---|---:|---:|---:|---:|---|---|---|---|---|---|
| Solana Explorer | `solana-foundation/explorer` (`c3a7400e`) | Wallets, Infra & Core Baseline | Tx-handling | 902 | **70/100** | MODERATE | 40/50 | 20 | 10 | 0 | PASSED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Agave Edgenet (PQ Baseline) | `apfitzge/agave` (`6f54b247`) | Validators & Runtime | Tx-handling | 4 | **65/100** | MODERATE | 45/50 | 20 | 0 | 0 | PASSED | PASS | PARTIAL | PASS | PASS | PASS |
| Blockdaemon Kafka Plugin | `Blockdaemon/solana-accountsdb-plugin-kafka` (`893c0d35`) | Wallets, Infra & Core Baseline | Tx-handling | 130 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Solana Keychain | `solana-foundation/solana-keychain` (`554715b9`) | Wallets, Infra & Core Baseline | Tx-handling | 80 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Meteora DAMM v2 SDK | `MeteoraAg/damm-v2-sdk` (`8a4fd4f6`) | DEXs & Aggregators | Tx-handling | 54 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Swig Smart Wallet | `anagrambuild/swig-wallet` (`42f1662c`) | Wallets, Infra & Core Baseline | Tx-handling | 50 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Meteora Bonding Curve SDK | `MeteoraAg/dynamic-bonding-curve-sdk` (`3d6bdafa`) | DEXs & Aggregators | Tx-handling | 44 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| OneKey Hardware Solana SDK | `OneKeyHQ/hardware-js-sdk` (`00259aa6`) | Wallets, Infra & Core Baseline | Tx-handling | 40 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone Shield | `rpcpool/yellowstone-shield` (`816425e2`) | Wallets, Infra & Core Baseline | Tx-handling | 30 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Kit Plugins | `anza-xyz/kit-plugins` (`2a165a9a`) | Core SDKs & Frameworks | Tx-handling | 28 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Substreams Solana | `streamingfast/substreams-solana` (`f000294c`) | Wallets, Infra & Core Baseline | Tx-handling | 19 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| bloXroute Solana Gateway | `bloXroute-Labs/solana-gateway` (`6768347d`) | Wallets, Infra & Core Baseline | Tx-handling | 15 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone Whirligig Client | `rpcpool/yellowstone-whirligig-client` (`3c0f6df9`) | Wallets, Infra & Core Baseline | Tx-handling | 12 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Anza SVM | `anza-xyz/svm` (`11d56df5`) | Validators & Runtime | Tx-handling | 9 | **45/100** | SOURCE | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Solana Wallet Adapter | `anza-xyz/wallet-adapter` (`36634161`) | Core SDKs & Frameworks | Tx-handling | 2,037 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| SQD Solana SDK | `subsquid/squid-sdk` (`3e2f053a`) | Wallets, Infra & Core Baseline | Tx-handling | 1,346 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Magic Solana Extension | `magiclabs/magic-js` (`cd41433d`) | Wallets, Infra & Core Baseline | Tx-handling | 475 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Jupiter Quote API SDK | `jup-ag/jupiter-quote-api-node` (`6dbd33ab`) | DEXs & Aggregators | Tx-handling | 250 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Relay Solana Adapter | `relayprotocol/relay-kit` (`11c03bf7`) | Multisigs, Oracles & Bridges | Tx-handling | 67 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Helius LaserStream SDK | `helius-labs/laserstream-sdk` (`2a6d58da`) | Wallets, Infra & Core Baseline | Tx-handling | 60 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Yellowstone Fumarole | `rpcpool/yellowstone-fumarole` (`1cc5c94f`) | Wallets, Infra & Core Baseline | Tx-handling | 30 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| CubeSigner Solana SDK | `cubist-labs/CubeSigner-TypeScript-SDK` (`29db4857`) | Wallets, Infra & Core Baseline | Tx-handling | 23 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Bulk Client | `Bulk-trade/bulk-client` (`7f008988`) | Perps, Lending & Staking | Tx-handling | 17 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| MetaMask Connect Solana | `MetaMask/connect-monorepo` (`b606a247`) | Wallets, Infra & Core Baseline | Tx-handling | 13 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Fireblocks Web3 Adapter | `fireblocks/solana-web3-adapter` (`4480c47b`) | Wallets, Infra & Core Baseline | Tx-handling | 10 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| deBridge Solana SDK | `debridge-finance/debridge-solana-sdk` (`e442dd77`) | Multisigs, Oracles & Bridges | Tx-handling | 8 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| MetaMask Solana Wallet Standard | `MetaMask/solana-wallet-standard` (`5307d405`) | Wallets, Infra & Core Baseline | Tx-handling | 2 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Sanctum Router SDK | `igneous-labs/sanctum-router-sdk` (`86b987ab`) | Perps, Lending & Staking | Tx-handling | 1 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Solana Name Service SDK | `SolanaNameService/sns-sdk` (`536f0cbf`) | Wallets, Infra & Core Baseline | Tx-handling | 1 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| bloXroute QUIC Client | `bloXroute-Labs/solana-trader-quic-client-rust` (`d693c29e`) | Wallets, Infra & Core Baseline | Tx-handling | 0 | **40/100** | SOURCE | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Metaboss | `samuelvanderwaal/metaboss` (`923db032`) | Core SDKs & Frameworks | Tx-handling | 715 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Meteora DLMM SDK | `MeteoraAg/dlmm-sdk` (`60a7606d`) | DEXs & Aggregators | Tx-handling | 316 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Kamino Lend SDK | `Kamino-Finance/klend-sdk` (`6a26d6f1`) | Perps, Lending & Staking | Tx-handling | 60 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Kamino Farms SDK | `Kamino-Finance/farms-sdk` (`cbfc6677`) | Perps, Lending & Staking | Tx-handling | 5 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Governance SDK | `Mythic-Project/governance-sdk` (`7a36450c`) | Multisigs, Oracles & Bridges | Tx-handling | 5 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Orca Transaction Sender | `orca-so/tx-sender` (`0ec3c1ab`) | DEXs & Aggregators | Tx-handling | 3 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Seeker Connect | `solana-mobile/seeker-connect` (`86cce47a`) | Wallets, Infra & Core Baseline | Tx-handling | 3 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PARTIAL |
| Nozomi QUIC Client | `temporalxyz/nozomi-quic-client` (`a3a8c37e`) | Wallets, Infra & Core Baseline | Tx-handling | 2 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PASS |
| Kamino Limit Orders SDK | `Kamino-Finance/limo-sdk` (`a88fb0f0`) | DEXs & Aggregators | Tx-handling | 1 | **35/100** | SOURCE | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| x402 Solana Payments | `x402-foundation/x402` (`dcd6d4f6`) | Wallets, Infra & Core Baseline | Tx-handling | 6,887 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| Anchor Framework | `solana-foundation/anchor` (`bcc23b3d`) | Core SDKs & Frameworks | Tx-handling | 5,178 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Trust Wallet Core | `trustwallet/wallet-core` (`71059267`) | Wallets, Infra & Core Baseline | Tx-handling | 3,607 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Solana Web3.js | `solana-foundation/solana-web3.js` (`da86db1a`) | Core SDKs & Frameworks | Tx-handling | 2,781 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PASS |
| Agave Validator (Mainnet) | `anza-xyz/agave` (`ef32498a`) | Validators & Runtime | Tx-handling | 2,025 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Wormhole Core Solana | `wormhole-foundation/wormhole` (`6c77a63b`) | Multisigs, Oracles & Bridges | Tx-handling | 1,907 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | FAIL |
| Solana Pay | `solana-foundation/pay` (`3b00fc4c`) | Wallets, Infra & Core Baseline | Tx-handling | 1,817 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | FAIL | PASS | PASS |
| Solana Go SDK | `solana-foundation/solana-go` (`4f34c4da`) | Core SDKs & Frameworks | Tx-handling | 1,587 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | FAIL | PASS | PASS |
| Firedancer Validator | `firedancer-io/firedancer` (`50dbd2ea`) | Validators & Runtime | Tx-handling | 1,586 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Trezor Suite Solana | `trezor/trezor-suite` (`c7e0df7a`) | Wallets, Infra & Core Baseline | Tx-handling | 1,102 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | FAIL | PASS |
| Yellowstone gRPC | `rpcpool/yellowstone-grpc` (`1d86633e`) | Wallets, Infra & Core Baseline | Tx-handling | 1,033 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Jito-Solana Validator | `jito-foundation/jito-solana` (`d78ce921`) | Validators & Runtime | Tx-handling | 769 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Anza Kit (@solana/kit) | `anza-xyz/kit` (`eebc6088`) | Core SDKs & Frameworks | Tx-handling | 707 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| LiteSVM | `LiteSVM/litesvm` (`b91f6bdd`) | Core SDKs & Frameworks | Tx-handling | 653 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Carbon Indexer | `sevenlabs-hq/carbon` (`b16c0331`) | Wallets, Infra & Core Baseline | Tx-handling | 650 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Surfpool | `solana-foundation/surfpool` (`da7dbcd8`) | Core SDKs & Frameworks | Tx-handling | 631 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| OKX Go Solana SDK | `okx/go-wallet-sdk` (`89c5153f`) | Wallets, Infra & Core Baseline | Tx-handling | 570 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PARTIAL | PASS |
| Web3Auth Solana | `Web3Auth/web3auth-web` (`96c23154`) | Wallets, Infra & Core Baseline | Tx-handling | 493 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Solders Python SDK | `kevinheavey/solders` (`d16a99f1`) | Core SDKs & Frameworks | Tx-handling | 454 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Gem Wallet Solana | `gemwalletcom/wallet` (`0d81e0e1`) | Wallets, Infra & Core Baseline | Tx-handling | 438 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| Gill SDK | `gillsdk/gill` (`b17bcf58`) | Core SDKs & Frameworks | Tx-handling | 414 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | FAIL | PASS |
| Solnet .NET SDK | `bmresearch/Solnet` (`13c44872`) | Core SDKs & Frameworks | Tx-handling | 389 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Raydium SDK V2 | `raydium-io/raydium-sdk-V2` (`50aba7c4`) | DEXs & Aggregators | Tx-handling | 356 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Solana Mobile Wallet Adapter | `solana-mobile/mobile-wallet-adapter` (`6dd6f876`) | Wallets, Infra & Core Baseline | Tx-handling | 329 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Helius SDK | `helius-labs/helius-sdk` (`41635835`) | Wallets, Infra & Core Baseline | Tx-handling | 305 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| deBridge Transaction Parser | `debridge-finance/solana-tx-parser-public` (`d30e1f76`) | Wallets, Infra & Core Baseline | Tx-handling | 300 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Anza Solana SDK | `anza-xyz/solana-sdk` (`05d5c16d`) | Core SDKs & Frameworks | Tx-handling | 269 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Yellowstone Vixen (Shipstern) | `solana-rpc/shipstern` (`8646ee67`) | Wallets, Infra & Core Baseline | Tx-handling | 269 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| LI.FI Solana SDK | `lifinance/sdk` (`5c3823be`) | Multisigs, Oracles & Bridges | Tx-handling | 266 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Jito ShredStream Proxy | `jito-labs/shredstream-proxy` (`b96e369f`) | Wallets, Infra & Core Baseline | Tx-handling | 246 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Metaplex Umi | `metaplex-foundation/umi` (`f442dabb`) | Core SDKs & Frameworks | Tx-handling | 243 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Keystone Solana App | `KeystoneHQ/keystone3-firmware` (`fb78f3f6`) | Wallets, Infra & Core Baseline | Tx-handling | 233 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | FAIL | PASS | PASS |
| Coinbase CDP Solana SDK | `coinbase/cdp-sdk` (`91e48a6f`) | Wallets, Infra & Core Baseline | Tx-handling | 213 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Lighthouse | `Jac0xb/lighthouse` (`9590da87`) | Core SDKs & Frameworks | Tx-handling | 213 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Kora Relayer | `solana-foundation/kora` (`0ef220b4`) | Wallets, Infra & Core Baseline | Tx-handling | 205 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Jito TS SDK | `jito-labs/jito-ts` (`77e94053`) | Perps, Lending & Staking | Tx-handling | 200 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Helius Rust SDK | `helius-labs/helius-rust-sdk` (`f3eadb5f`) | Wallets, Infra & Core Baseline | Tx-handling | 194 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone Old Faithful | `rpcpool/yellowstone-faithful` (`c2c484c9`) | Wallets, Infra & Core Baseline | Tx-handling | 191 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Jupiter Plugin | `jup-ag/plugin` (`fa6f7681`) | DEXs & Aggregators | Tx-handling | 185 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Mithril | `Overclock-Validator/mithril` (`3bf1df81`) | Validators & Runtime | Tx-handling | 175 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | FAIL | PASS | PASS |
| txtx | `solana-foundation/txtx` (`1c5f76b3`) | Core SDKs & Frameworks | Tx-handling | 158 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| OpenZeppelin Relayer Solana | `OpenZeppelin/openzeppelin-relayer` (`b0d2ab3f`) | Wallets, Infra & Core Baseline | Tx-handling | 157 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PASS |
| Richat | `lamports-dev/richat` (`45e8df4c`) | Wallets, Infra & Core Baseline | Tx-handling | 152 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Jito Geyser gRPC Plugin | `jito-foundation/geyser-grpc-plugin` (`c9a99618`) | Wallets, Infra & Core Baseline | Tx-handling | 146 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Solana Wallet Standard | `anza-xyz/wallet-standard` (`c4d06f9f`) | Wallets, Infra & Core Baseline | Tx-handling | 138 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PARTIAL |
| Metaplex DAS API | `metaplex-foundation/digital-asset-rpc-infrastructure` (`2474d84b`) | Wallets, Infra & Core Baseline | Tx-handling | 121 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Photon Indexer | `helius-labs/photon` (`fe892b04`) | Wallets, Infra & Core Baseline | Tx-handling | 115 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Switchboard Solana SDK | `switchboard-xyz/solana-sdk` (`2121341f`) | Multisigs, Oracles & Bridges | Tx-handling | 114 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Turnkey SDK | `tkhq/sdk` (`2b124645`) | Wallets, Infra & Core Baseline | Tx-handling | 104 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Yellowstone Jet | `rpcpool/yellowstone-jet` (`4773928c`) | Wallets, Infra & Core Baseline | Tx-handling | 103 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PARTIAL | PASS |
| Phoenix SDK | `Ellipsis-Labs/phoenix-sdk` (`d722fc16`) | DEXs & Aggregators | Tx-handling | 100 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | PASS | FAIL |
| Solana Pay Kit | `solana-foundation/pay-kit` (`2c0591ec`) | Wallets, Infra & Core Baseline | Tx-handling | 81 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | FAIL | PASS | PASS |
| Turnkey Solana Parser | `tkhq/solana-parser` (`89e43c85`) | Wallets, Infra & Core Baseline | Tx-handling | 79 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | PARTIAL | PASS | PASS |
| Jupiter CLI | `jup-ag/cli` (`67783e13`) | DEXs & Aggregators | Tx-handling | 70 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Sava Java SDK | `sava-software/sava` (`66197f64`) | Core SDKs & Frameworks | Tx-handling | 70 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | FAIL | PASS | PASS |
| ConnectorKit | `solana-foundation/connectorkit` (`3928c1fd`) | Wallets, Infra & Core Baseline | Tx-handling | 69 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | FAIL | PASS | PASS |
| Solana Private Channels | `solana-foundation/solana-private-channels` (`ed3e6dcd`) | Wallets, Infra & Core Baseline | Tx-handling | 67 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Superbank | `solana-rpc/superbank` (`a7bfbdde`) | Wallets, Infra & Core Baseline | Tx-handling | 66 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Solana Developer Platform | `solana-foundation/solana-developer-platform` (`74c89163`) | Wallets, Infra & Core Baseline | Tx-handling | 65 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PARTIAL |
| MagicBlock Validator | `magicblock-labs/magicblock-validator` (`cde1a80e`) | Validators & Runtime | Tx-handling | 64 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Paladin Validator | `paladin-bladesmith/paladin-solana` (`fae920dd`) | Validators & Runtime | Tx-handling | 63 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | PARTIAL | PARTIAL | PASS |
| Chainlink CCIP Solana | `smartcontractkit/chainlink-ccip` (`5b75fb3f`) | Multisigs, Oracles & Bridges | Tx-handling | 54 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Crossmint Solana Wallets | `Crossmint/crossmint-sdk` (`849a215a`) | Wallets, Infra & Core Baseline | Tx-handling | 52 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Ledger Device SDK Solana | `LedgerHQ/device-sdk-ts` (`075877e4`) | Wallets, Infra & Core Baseline | Tx-handling | 51 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | PARTIAL | PARTIAL | PASS | PARTIAL |
| Ledger Solana App | `LedgerHQ/app-solana` (`b5359106`) | Wallets, Infra & Core Baseline | Tx-handling | 48 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PASS | FAIL | PASS | PASS |
| Cloudbreak | `solana-rpc/cloudbreak` (`e4d8bc08`) | Wallets, Infra & Core Baseline | Tx-handling | 46 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Squads Smart Accounts | `Squads-Protocol/smart-account-program` (`339f2e28`) | Multisigs, Oracles & Bridges | Tx-handling | 46 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Harmonic Agave | `harmonic/salsa` (`cf34bdc4`) | Validators & Runtime | Tx-handling | 42 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| GMX Solana | `gmsol-labs/gmx-solana` (`32b2a3fb`) | Perps, Lending & Staking | Tx-handling | 41 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | FAIL | PASS | PARTIAL |
| Helius Priority Fee Estimator | `helius-labs/atlas-priority-fee-estimator` (`d15db477`) | Wallets, Infra & Core Baseline | Tx-handling | 38 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Phoenix Rise SDK | `Ellipsis-Labs/rise-public` (`e181622f`) | Perps, Lending & Staking | Tx-handling | 31 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Astralane Iris | `Astralane/iris-rs` (`9068240c`) | Wallets, Infra & Core Baseline | Tx-handling | 30 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Squads v4 Public Client | `Squads-Protocol/public-v4-client` (`02bbd7d4`) | Multisigs, Oracles & Bridges | Tx-handling | 28 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PARTIAL | PARTIAL |
| MagicBlock Ephemeral Rollups | `magicblock-labs/ephemeral-rollups-sdk` (`52a650b3`) | Wallets, Infra & Core Baseline | Tx-handling | 25 | **30/100** | SOURCE | 30/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | FAIL | PASS | PARTIAL |
| Marinade TS SDK | `marinade-finance/marinade-ts-sdk` (`2efdde6b`) | Perps, Lending & Staking | Tx-handling | 24 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | FAIL |
| Mosaic Token SDK | `solana-foundation/mosaic` (`6ee34f79`) | Core SDKs & Frameworks | Tx-handling | 24 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Firehose Solana | `streamingfast/firehose-solana` (`64237126`) | Wallets, Infra & Core Baseline | Tx-handling | 24 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Anza TPU Tools | `anza-xyz/tpu-tools` (`c390772a`) | Wallets, Infra & Core Baseline | Tx-handling | 21 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| WalletConnect Solana Adapter | `WalletConnect/walletconnect-solana-adapter` (`ac921585`) | Wallets, Infra & Core Baseline | Tx-handling | 21 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| BitGo Solana WASM | `BitGo/BitGoWASM` (`b5fcfd62`) | Wallets, Infra & Core Baseline | Tx-handling | 14 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PARTIAL |
| Solana Mobile web3-core | `solana-mobile/web3-core` (`8fa2a35e`) | Core SDKs & Frameworks | Tx-handling | 12 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Solflare Wallet SDK | `solflare-wallet/solflare-sdk` (`2a334874`) | Wallets, Infra & Core Baseline | Tx-handling | 10 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Harmonic Firedancer | `harmonic/samba` (`8c49d3d0`) | Validators & Runtime | Tx-handling | 9 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Swig TypeScript SDK | `anagrambuild/swig-ts` (`5ca55572`) | Wallets, Infra & Core Baseline | Tx-handling | 8 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Kamino Liquidity SDK | `Kamino-Finance/kliquidity-sdk` (`f1ad21b4`) | Perps, Lending & Staking | Tx-handling | 8 | **30/100** | SOURCE | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Rakurai Validator | `rakurai-io/rakurai-validator` (`89cdb021`) | Validators & Runtime | Tx-handling | 8 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Agave SDK (Transaction View) | `anza-xyz/agave-sdk` (`fa6de876`) | Validators & Runtime | Tx-handling | 7 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Frankendancer Agave Runtime | `firedancer-io/agave` (`b9b952e8`) | Validators & Runtime | Tx-handling | 7 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Programmatic Signer | `solana-program/programmatic-signer` (`be4bc842`) | Core SDKs & Frameworks | Tx-handling | 6 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| FireBAM | `jito-foundation/firebam` (`d6879384`) | Validators & Runtime | Tx-handling | 5 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PARTIAL |
| Privy Node SDK | `privy-io/node-sdk` (`b7392fac`) | Wallets, Infra & Core Baseline | Tx-handling | 4 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| JupUSD Program | `jup-ag/jupusd-program` (`d3c5d079`) | Perps, Lending & Staking | Tx-handling | 3 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Quicknode SDK | `quicknode/sdk` (`8344bd08`) | Wallets, Infra & Core Baseline | Tx-handling | 3 | **30/100** | SOURCE | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Triton Preconfs Client | `rpcpool/preconfs-client` (`f5d65664`) | Wallets, Infra & Core Baseline | Tx-handling | 3 | **30/100** | LIMITED | 45/50 | 0 | 0 | 0 | FAILED | PASS | PASS | PARTIAL | PASS | PASS |
| Agave Block Production | `anza-xyz/agave-block-production` (`cfa33f36`) | Validators & Runtime | Tx-handling | 2 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | FAILED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| LazorKit Protocol | `lazor-kit/lazorkit-protocol` (`78c85f39`) | Wallets, Infra & Core Baseline | Tx-handling | 2 | **30/100** | LIMITED | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | FAIL | PASS | PARTIAL |
| MetaMask Solana Snap | `MetaMask/internal-snaps` (`37588020`) | Wallets, Infra & Core Baseline | Tx-handling | 2 | **30/100** | LIMITED | 35/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Tether WDK Solana | `tetherto/wdk-wallet-solana` (`90b46515`) | Wallets, Infra & Core Baseline | Tx-handling | 1 | **30/100** | LIMITED | 40/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Nozomi SDK | `temporalxyz/nozomi-sdk` (`5fcb664e`) | Wallets, Infra & Core Baseline | Tx-handling | 0 | **30/100** | SOURCE | 30/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PARTIAL |
| Streamflow SDK | `streamflow-finance/js-sdk` (`52898b21`) | Perps, Lending & Staking | Tx-handling | 168 | **25/100** | LIMITED | 25/50 | 0 | 0 | 0 | FAILED | PARTIAL | PASS | PARTIAL | PARTIAL | FAIL |
| Meteora DAMM v1 SDK | `MeteoraAg/damm-v1-sdk` (`5386170f`) | DEXs & Aggregators | Tx-handling | 126 | **25/100** | SOURCE | 25/50 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | FAIL |
| micro-sol-signer | `paulmillr/micro-sol-signer` (`e721ac0b`) | Core SDKs & Frameworks | Tx-handling | 84 | **25/100** | LIMITED | 25/50 | 0 | 0 | 0 | FAILED | PASS | FAIL | FAIL | PASS | PARTIAL |
| Jupiter RFQ Toolkit | `jup-ag/rfq-webhook-toolkit` (`845dee63`) | DEXs & Aggregators | Tx-handling | 31 | **25/100** | LIMITED | 25/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PASS |
| Project 0 TS SDK | `0dotxyz/p0-ts-sdk` (`4e33b951`) | Perps, Lending & Staking | Tx-handling | 7 | **25/100** | SOURCE | 25/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PASS |
| Reown AppKit Solana | `reown-com/appkit` (`6ee9c0af`) | Wallets, Infra & Core Baseline | Tx-handling | 5,458 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | UNTESTED | FAIL | PASS | FAIL | FAIL | PASS |
| BitGo Solana SDK | `BitGo/BitGoJS` (`b18240cf`) | Wallets, Infra & Core Baseline | Tx-handling | 406 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | FAILED | PARTIAL | PARTIAL | FAIL | PASS | FAIL |
| Helium Program Library | `helium/helium-program-library` (`abf491d0`) | Wallets, Infra & Core Baseline | Tx-handling | 163 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | FAILED | FAIL | PARTIAL | FAIL | PASS | PARTIAL |
| Wormhole TS SDK | `wormhole-foundation/wormhole-sdk-ts` (`74fd69af`) | Multisigs, Oracles & Bridges | Tx-handling | 86 | **20/100** | SOURCE | 20/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Hyperlane Solana | `hyperlane-xyz/hyperlane-monorepo` (`bba62cc6`) | Multisigs, Oracles & Bridges | Tx-handling | 76 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | FAILED | PARTIAL | FAIL | FAIL | PASS | PARTIAL |
| Realms Governance App | `Mythic-Project/governance-ui` (`8c2aa483`) | Multisigs, Oracles & Bridges | Tx-handling | 48 | **20/100** | SOURCE | 20/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| Solayer CLI & SDK | `solayer-labs/solayer-cli` (`3ddf68db`) | Perps, Lending & Staking | Tx-handling | 45 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | FAILED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| LazorKit Passkey Wallet | `lazor-kit/lazor-kit` (`20fd18a0`) | Wallets, Infra & Core Baseline | Tx-handling | 36 | **20/100** | MINIMAL | 20/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PARTIAL | FAIL |
| Metaplex CLI | `metaplex-foundation/cli` (`50b6ae4b`) | Core SDKs & Frameworks | Tx-handling | 11 | **20/100** | SOURCE | 20/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Solana Playground | `solana-playground/solana-playground` (`2a8bdb48`) | Core SDKs & Frameworks | Tx-handling | 986 | **15/100** | MINIMAL | 15/50 | 0 | 0 | 0 | UNTESTED | FAIL | FAIL | PARTIAL | PARTIAL | PARTIAL |
| Orca Whirlpools | `orca-so/whirlpools` (`044d0828`) | DEXs & Aggregators | Tx-handling | 576 | **15/100** | SOURCE | 15/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | FAIL | PARTIAL | FAIL | PARTIAL |
| OKX Solana Wallet SDK | `okx/js-wallet-sdk` (`8d5e8089`) | Wallets, Infra & Core Baseline | Tx-handling | 384 | **15/100** | MINIMAL | 15/50 | 0 | 0 | 0 | FAILED | PARTIAL | PASS | FAIL | FAIL | FAIL |
| Squads v4 | `Squads-Protocol/v4` (`8c41b259`) | Multisigs, Oracles & Bridges | Tx-handling | 207 | **15/100** | SOURCE | 15/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | FAIL |
| Mango v4 | `blockworks-foundation/mango-v4` (`ee671d24`) | Perps, Lending & Staking | Tx-handling | 113 | **15/100** | MINIMAL | 15/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | FAIL |
| Chainlink Solana | `smartcontractkit/chainlink-solana` (`2b8b24ff`) | Multisigs, Oracles & Bridges | Tx-handling | 92 | **15/100** | MINIMAL | 15/50 | 0 | 0 | 0 | FAILED | PARTIAL | FAIL | FAIL | PASS | FAIL |
| OneKey Wallet Solana | `OneKeyHQ/app-monorepo` (`f5144e6f`) | Wallets, Infra & Core Baseline | Tx-handling | 2,495 | **10/100** | MINIMAL | 10/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | FAIL | FAIL | FAIL |
| Light Protocol | `Lightprotocol/light-protocol` (`bec7b830`) | Wallets, Infra & Core Baseline | Tx-handling | 341 | **10/100** | MINIMAL | 10/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | FAIL | FAIL | FAIL | PARTIAL |
| Helium Tuktuk | `helium/tuktuk` (`482e9afe`) | Wallets, Infra & Core Baseline | Tx-handling | 94 | **10/100** | SOURCE | 10/50 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | FAIL | FAIL | FAIL |
| Mayan Swap SDK | `mayan-finance/swap-sdk` (`175c518a`) | Multisigs, Oracles & Bridges | Tx-handling | 84 | **10/100** | SOURCE | 10/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | FAIL | PARTIAL | FAIL | FAIL |
| Allbridge Core Solana SDK | `allbridge-io/allbridge-core-js-sdk` (`430762bf`) | Multisigs, Oracles & Bridges | Tx-handling | 32 | **10/100** | MINIMAL | 10/50 | 0 | 0 | 0 | UNTESTED | PARTIAL | FAIL | PARTIAL | FAIL | FAIL |
| Drift Protocol v2 | `velocity-exchange/protocol-v2` (`13e8e9b8`) | Perps, Lending & Staking | Tx-handling | 409 | **5/100** | MINIMAL | 5/50 | 0 | 0 | 0 | FAILED | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| marginfi TS SDK | `mrgnlabs/mrgn-ts` (`adcfdae4`) | Perps, Lending & Staking | Tx-handling | 100 | **5/100** | MINIMAL | 5/50 | 0 | 0 | 0 | FAILED | PARTIAL | FAIL | FAIL | FAIL | FAIL |
| Solana Falcon-512 | `blueshift-gg/solana-falcon512` (`0ee114f6`) | Core SDKs & Frameworks | Source-only | 16 | **100/100** | SOURCE | 100/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| PQ Key Registry Program | `solana-program/pq-key-registry` (`c9fedb99`) | Wallets, Infra & Core Baseline | Source-only | 3 | **100/100** | SOURCE | 100/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PASS | PASS | PASS |
| Pinocchio | `anza-xyz/pinocchio` (`545b17ef`) | Core SDKs & Frameworks | Source-only | 984 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Codama IDL | `codama-idl/codama` (`2b8b0e4c`) | Core SDKs & Frameworks | Source-only | 477 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Raydium AMM v4 | `raydium-io/raydium-amm` (`4287e6fc`) | DEXs & Aggregators | Source-only | 367 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Phoenix v1 CLOB | `Ellipsis-Labs/phoenix-v1` (`6ae54af5`) | DEXs & Aggregators | Source-only | 284 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Steel Framework | `regolith-labs/steel` (`03159e54`) | Core SDKs & Frameworks | Source-only | 264 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Metaplex Token Metadata | `metaplex-foundation/mpl-token-metadata` (`99fe7d18`) | Core SDKs & Frameworks | Source-only | 257 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Token | `solana-program/token` (`a33cf713`) | Core SDKs & Frameworks | Source-only | 220 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Quasar Framework | `blueshift-gg/quasar` (`b0de7db4`) | Core SDKs & Frameworks | Source-only | 165 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Marinade Liquid Staking | `marinade-finance/liquid-staking-program` (`ee498aa5`) | Perps, Lending & Staking | Source-only | 142 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Kamino Scope Oracle | `Kamino-Finance/scope` (`eff5d61b`) | Multisigs, Oracles & Bridges | Source-only | 91 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Crucible Fuzzer | `asymmetric-research/crucible` (`1edb1391`) | Core SDKs & Frameworks | Source-only | 81 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Star Frame | `staratlasmeta/star_frame` (`d13c1f13`) | Core SDKs & Frameworks | Source-only | 80 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Solana Attestation Service | `solana-foundation/solana-attestation-service` (`8c9c1ecf`) | Multisigs, Oracles & Bridges | Source-only | 77 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| System Program Clients | `solana-program/system` (`664c4f9e`) | Core SDKs & Frameworks | Source-only | 77 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Stake Program | `solana-program/stake` (`7e6eeb56`) | Core SDKs & Frameworks | Source-only | 67 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Program Metadata Program | `solana-program/program-metadata` (`e08d4770`) | Core SDKs & Frameworks | Source-only | 65 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| ZK ElGamal Proof SDK | `solana-program/zk-elgamal-proof` (`eac70cf5`) | Core SDKs & Frameworks | Source-only | 36 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Memo | `solana-program/memo` (`c72a2452`) | Core SDKs & Frameworks | Source-only | 25 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Jupiter Lend | `jup-ag/jupiter-lend` (`7960a14a`) | Perps, Lending & Staking | Source-only | 22 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Token Wrap | `solana-program/token-wrap` (`6f5da9e8`) | Core SDKs & Frameworks | Source-only | 19 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Kamino Vaults | `Kamino-Finance/kvault` (`59d29856`) | Perps, Lending & Staking | Source-only | 13 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Payment Channels | `solana-foundation/payment-channels` (`ab36e9b4`) | Wallets, Infra & Core Baseline | Source-only | 13 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Feature Gate Program | `solana-program/feature-gate` (`b3af9942`) | Core SDKs & Frameworks | Source-only | 13 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Token ACL | `solana-foundation/token-acl` (`36e16b12`) | Core SDKs & Frameworks | Source-only | 9 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Governance | `Mythic-Project/solana-program-library` (`5afaf6f5`) | Multisigs, Oracles & Bridges | Source-only | 8 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Upgradeable Loader v3 | `solana-program/loader-v3` (`dab80b6b`) | Core SDKs & Frameworks | Source-only | 6 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Chainlink Data Streams | `smartcontractkit/chainlink-data-streams-solana` (`893d2340`) | Multisigs, Oracles & Bridges | Source-only | 5 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| SPL Record | `solana-program/record` (`c1b4c3f6`) | Core SDKs & Frameworks | Source-only | 5 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Axelar Solana | `axelarnetwork/axelar-amplifier-solana` (`007229e5`) | Multisigs, Oracles & Bridges | Source-only | 3 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Loader v4 | `solana-program/loader-v4` (`b49f5757`) | Core SDKs & Frameworks | Source-only | 2 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| Secp256r1 Program | `solana-program/secp256r1` (`55f37c42`) | Core SDKs & Frameworks | Source-only | 0 | **90/100** | SOURCE | 90/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PASS |
| LayerZero v2 | `LayerZero-Labs/LayerZero-v2` (`9c741e7f`) | Multisigs, Oracles & Bridges | Source-only | 808 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Raydium CP Swap | `raydium-io/raydium-cp-swap` (`3d691227`) | DEXs & Aggregators | Source-only | 255 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Kamino Lend Program | `Kamino-Finance/klend` (`412225a7`) | Perps, Lending & Staking | Source-only | 186 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Metaplex Core | `metaplex-foundation/mpl-core` (`c85a8f27`) | Core SDKs & Frameworks | Source-only | 120 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Meteora DAMM v2 Program | `MeteoraAg/damm-v2` (`ebaab5e3`) | DEXs & Aggregators | Source-only | 116 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Nosana Programs | `nosana-ci/nosana-programs` (`79b69715`) | Perps, Lending & Staking | Source-only | 115 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Metaplex Candy Machine | `metaplex-foundation/mpl-candy-machine` (`0244d066`) | Core SDKs & Frameworks | Source-only | 103 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Meteora Dynamic Bonding Curve | `MeteoraAg/dynamic-bonding-curve` (`4d8f638b`) | DEXs & Aggregators | Source-only | 100 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Plasma AMM | `Ellipsis-Labs/plasma` (`86fb3503`) | DEXs & Aggregators | Source-only | 95 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Vector | `blueshift-gg/vector` (`07d7ca37`) | Core SDKs & Frameworks | Source-only | 71 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PARTIAL | PARTIAL | PASS | PASS |
| Circle CCTP Solana | `circlefin/solana-cctp-contracts` (`ec16e95d`) | Multisigs, Oracles & Bridges | Source-only | 54 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Metaplex Hybrid (MPL-404) | `metaplex-foundation/mpl-hybrid` (`8ed3cce6`) | Core SDKs & Frameworks | Source-only | 43 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Exponent | `exponent-finance/exponent-core` (`8a429680`) | Perps, Lending & Staking | Source-only | 41 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Metaplex Core Candy Machine | `metaplex-foundation/mpl-core-candy-machine` (`f3df3733`) | Core SDKs & Frameworks | Source-only | 40 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| SPL Associated Token Account | `solana-program/associated-token-account` (`8f8dbd73`) | Core SDKs & Frameworks | Source-only | 37 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Kamino Farms | `Kamino-Finance/kfarms` (`f4191331`) | Perps, Lending & Staking | Source-only | 31 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| MagicBlock Delegation Program | `magicblock-labs/delegation-program` (`2f5322b9`) | Wallets, Infra & Core Baseline | Source-only | 29 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Tensor Marketplace | `tensor-foundation/marketplace` (`8be7f2c3`) | DEXs & Aggregators | Source-only | 29 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| SPL Libraries | `solana-program/libraries` (`3eee6b1e`) | Core SDKs & Frameworks | Source-only | 16 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| SPL Single Pool | `solana-program/single-pool` (`39576cdc`) | Perps, Lending & Staking | Source-only | 13 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Marinade Validator Bonds | `marinade-finance/validator-bonds` (`27b03972`) | Perps, Lending & Staking | Source-only | 11 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| SPL Transfer Hook | `solana-program/transfer-hook` (`31aedef1`) | Core SDKs & Frameworks | Source-only | 11 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| Sanctum INF 1.5 | `igneous-labs/inf-1.5` (`d057423a`) | Perps, Lending & Staking | Source-only | 6 | **80/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | PARTIAL |
| ORE Protocol | `regolith-labs/ore` (`0dcb5c73`) | Perps, Lending & Staking | Source-only | 835 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Manifest CLOB | `Bonasa-Tech/manifest` (`10054177`) | DEXs & Aggregators | Source-only | 161 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Metaplex Bubblegum (cNFTs) | `metaplex-foundation/mpl-bubblegum` (`5f9a9476`) | Core SDKs & Frameworks | Source-only | 129 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Save / Solend Program | `solendprotocol/solana-program-library` (`d04ce00b`) | Perps, Lending & Staking | Source-only | 115 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| Sanctum Infinity (S) | `igneous-labs/S` (`66de438b`) | Perps, Lending & Staking | Source-only | 51 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| SPL Token Metadata | `solana-program/token-metadata` (`a8f510a4`) | Core SDKs & Frameworks | Source-only | 20 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Compute Budget Program Clients | `solana-program/compute-budget` (`b6fd7fb8`) | Core SDKs & Frameworks | Source-only | 11 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PASS |
| SPL Token Group | `solana-program/token-group` (`389c0dcf`) | Core SDKs & Frameworks | Source-only | 3 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Account Compression | `solana-program/account-compression` (`d9c46a98`) | Core SDKs & Frameworks | Source-only | 1 | **70/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PASS | FAIL |
| Raydium CLMM | `raydium-io/raydium-clmm` (`6d7a0f82`) | DEXs & Aggregators | Source-only | 420 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| marginfi v2 Program | `0dotxyz/marginfi-v2` (`a0b08053`) | Perps, Lending & Staking | Source-only | 313 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Mollusk SVM | `anza-xyz/mollusk` (`01995b11`) | Core SDKs & Frameworks | Source-only | 313 | **60/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| OpenBook v2 | `openbook-dex/openbook-v2` (`f3e17421`) | DEXs & Aggregators | Source-only | 265 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | PARTIAL | FAIL |
| Jito Tip Programs | `jito-foundation/jito-programs` (`71221ce5`) | Perps, Lending & Staking | Source-only | 98 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Subscriptions Program | `solana-foundation/subscriptions` (`282c0151`) | Core SDKs & Frameworks | Source-only | 48 | **60/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PASS |
| Wormhole NTT Solana | `wormhole-foundation/native-token-transfers` (`cea0383e`) | Multisigs, Oracles & Bridges | Source-only | 48 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | PASS | FAIL |
| Address Lookup Table Program | `solana-program/address-lookup-table` (`5ce921dc`) | Core SDKs & Frameworks | Source-only | 34 | **60/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | PASS | PASS |
| Metaplex Toolbox | `metaplex-foundation/mpl-toolbox` (`8853c6ce`) | Core SDKs & Frameworks | Source-only | 19 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | PARTIAL | FAIL | PARTIAL |
| Circle Gateway Solana | `circlefin/solana-gateway-contracts` (`7509ee04`) | Multisigs, Oracles & Bridges | Source-only | 3 | **60/100** | SOURCE | 70/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PARTIAL |
| Ed25519 Program | `solana-program/ed25519` (`8caacdc0`) | Core SDKs & Frameworks | Source-only | 2 | **60/100** | SOURCE | 80/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | PASS | PASS |
| Ed25519 Proof of Seed Program | `solana-program/ed25519-pokos-program` (`7dfab6fd`) | Core SDKs & Frameworks | Source-only | 0 | **60/100** | SOURCE | 60/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | FAIL | PASS |
| SPL Token-2022 | `solana-program/token-2022` (`23050008`) | Core SDKs & Frameworks | Source-only | 231 | **50/100** | SOURCE | 50/100 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | PARTIAL |
| Jito Restaking | `jito-foundation/restaking` (`3ca67182`) | Perps, Lending & Staking | Source-only | 85 | **50/100** | SOURCE | 50/100 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PASS |
| MetaDAO Programs | `metaDAOproject/programs` (`9736d016`) | DEXs & Aggregators | Source-only | 117 | **40/100** | SOURCE | 40/100 | 0 | 0 | 0 | UNTESTED | PARTIAL | PASS | PARTIAL | FAIL | FAIL |
| ORAO VRF | `orao-network/solana-vrf` (`d274a8e5`) | Multisigs, Oracles & Bridges | Source-only | 99 | **40/100** | SOURCE | 40/100 | 0 | 0 | 0 | UNTESTED | PASS | PASS | FAIL | FAIL | FAIL |
| Jito StakeNet | `jito-foundation/stakenet` (`cad52286`) | Perps, Lending & Staking | Source-only | 94 | **40/100** | SOURCE | 40/100 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| Jito Tip Router | `jito-foundation/jito-tip-router` (`59b44702`) | Perps, Lending & Staking | Source-only | 21 | **40/100** | SOURCE | 40/100 | 0 | 0 | 0 | UNTESTED | PASS | FAIL | PARTIAL | FAIL | PARTIAL |
| SPL Stake Pool | `solana-program/stake-pool` (`98889d02`) | Perps, Lending & Staking | Source-only | 40 | **30/100** | SOURCE | 30/100 | 0 | 0 | 0 | UNTESTED | FAIL | PASS | PARTIAL | FAIL | FAIL |
| Pyth Crosschain | `pyth-network/pyth-crosschain` (`75aa0e3f`) | Multisigs, Oracles & Bridges | Source-only | 253 | **20/100** | SOURCE | 20/100 | 0 | 0 | 0 | UNTESTED | PARTIAL | PARTIAL | FAIL | FAIL | FAIL |
