#!/usr/bin/env python3
"""
Deterministic, reproducible Solana Post-Quantum Readiness Auditor.
Clones every public Solana repo in REPOS at its live HEAD,
runs 5 objective static checks on real production source code, and writes:
  - data/scoreboard.json
  - AUDIT_SUMMARY.md
"""

import argparse
import bisect
import concurrent.futures
import functools
import itertools
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from verification.check import average, source_only_summary, star_weighted_average, verify_snapshot
from verification.runtime import score_fields, verify_pins
from verification.source import extractor, verify_sources

BASE_DIR = Path(__file__).resolve().parent
_BUNDLED_DATA = BASE_DIR / "solpq_data" / "data"
DATA_DIR = (
    _BUNDLED_DATA
    if not (BASE_DIR / "data" / "scoreboard.json").is_file() and _BUNDLED_DATA.is_dir()
    else BASE_DIR / "data"
)
BT = chr(96)

# Tuple: (category, repo_slug, display_name, branch_override_or_None)
# Both indexes score this list.
# Only repos with TypeScript, JavaScript, Rust, Go, C, C#, Java or Kotlin source belong here, because the scanner reads nothing else.
# compat/ also runs the Go, Python, .NET and JVM libraries.
REPOS = [
    # 1. Core SDKs & Frameworks
    ("Core SDKs & Frameworks", "anza-xyz/kit", "Anza Kit (@solana/kit)", None),
    ("Core SDKs & Frameworks", "solana-foundation/solana-web3.js", "Solana Web3.js", None),
    ("Core SDKs & Frameworks", "solana-program/token", "SPL Token", None),
    ("Core SDKs & Frameworks", "solana-program/token-2022", "SPL Token-2022", None),
    ("Core SDKs & Frameworks", "solana-foundation/anchor", "Anchor Framework", None),
    ("Core SDKs & Frameworks", "anza-xyz/wallet-adapter", "Solana Wallet Adapter", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/umi", "Metaplex Umi", None),
    ("Core SDKs & Frameworks", "anza-xyz/pinocchio", "Pinocchio", None),
    ("Core SDKs & Frameworks", "anza-xyz/solana-sdk", "Anza Solana SDK", None),
    ("Core SDKs & Frameworks", "LiteSVM/litesvm", "LiteSVM", None),
    ("Core SDKs & Frameworks", "anza-xyz/mollusk", "Mollusk SVM", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-core", "Metaplex Core", None),
    ("Core SDKs & Frameworks", "solana-foundation/surfpool", "Surfpool", None),
    # 2. DEXs & Aggregators
    ("DEXs & Aggregators", "jup-ag/jupiter-quote-api-node", "Jupiter Quote API SDK", None),
    ("DEXs & Aggregators", "raydium-io/raydium-sdk-V2", "Raydium SDK V2", None),
    ("DEXs & Aggregators", "orca-so/whirlpools", "Orca Whirlpools", None),
    ("DEXs & Aggregators", "MeteoraAg/dlmm-sdk", "Meteora DLMM SDK", None),
    ("DEXs & Aggregators", "Ellipsis-Labs/phoenix-sdk", "Phoenix SDK", None),
    ("DEXs & Aggregators", "openbook-dex/openbook-v2", "OpenBook v2", None),
    ("DEXs & Aggregators", "tensor-foundation/marketplace", "Tensor Marketplace", None),
    # 3. Perps, Lending & Staking
    ("Perps, Lending & Staking", "Kamino-Finance/klend-sdk", "Kamino Lend SDK", None),
    ("Perps, Lending & Staking", "Kamino-Finance/kliquidity-sdk", "Kamino Liquidity SDK", None),
    ("Perps, Lending & Staking", "mrgnlabs/mrgn-ts", "marginfi TS SDK", None),
    ("Perps, Lending & Staking", "velocity-exchange/protocol-v2", "Drift Protocol v2", None),
    ("Perps, Lending & Staking", "jito-labs/jito-ts", "Jito TS SDK", None),
    ("Perps, Lending & Staking", "jito-foundation/stakenet", "Jito StakeNet", None),
    ("Perps, Lending & Staking", "marinade-finance/marinade-ts-sdk", "Marinade TS SDK", None),
    ("Perps, Lending & Staking", "igneous-labs/S", "Sanctum Infinity (S)", None),
    ("Perps, Lending & Staking", "solendprotocol/solana-program-library", "Save / Solend Program", None),
    # 4. Multisigs, Oracles & Bridges
    ("Multisigs, Oracles & Bridges", "Squads-Protocol/v4", "Squads v4", None),
    ("Multisigs, Oracles & Bridges", "pyth-network/pyth-crosschain", "Pyth Crosschain", None),
    ("Multisigs, Oracles & Bridges", "switchboard-xyz/solana-sdk", "Switchboard Solana SDK", None),
    ("Multisigs, Oracles & Bridges", "wormhole-foundation/wormhole-sdk-ts", "Wormhole TS SDK", None),
    ("Multisigs, Oracles & Bridges", "LayerZero-Labs/LayerZero-v2", "LayerZero v2", None),
    ("Multisigs, Oracles & Bridges", "circlefin/solana-cctp-contracts", "Circle CCTP Solana", None),
    ("Multisigs, Oracles & Bridges", "debridge-finance/debridge-solana-sdk", "deBridge Solana SDK", None),
    # 5. Wallets, Infra & Core Baseline
    ("Wallets, Infra & Core Baseline", "anza-xyz/wallet-standard", "Solana Wallet Standard", None),
    ("Wallets, Infra & Core Baseline", "solana-mobile/mobile-wallet-adapter", "Solana Mobile Wallet Adapter", None),
    ("Wallets, Infra & Core Baseline", "LedgerHQ/app-solana", "Ledger Solana App", None),
    ("Wallets, Infra & Core Baseline", "tkhq/sdk", "Turnkey SDK", None),
    ("Wallets, Infra & Core Baseline", "helius-labs/helius-sdk", "Helius SDK", None),
    ("Wallets, Infra & Core Baseline", "Lightprotocol/light-protocol", "Light Protocol", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-grpc", "Yellowstone gRPC", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/preconfs-client", "Triton Preconfs Client", None),
    ("Wallets, Infra & Core Baseline", "temporalxyz/nozomi-sdk", "Nozomi SDK", None),
    ("Wallets, Infra & Core Baseline", "temporalxyz/nozomi-quic-client", "Nozomi QUIC Client", None),
    ("Wallets, Infra & Core Baseline", "solana-rpc/shipstern", "Yellowstone Vixen (Shipstern)", None),
    ("Wallets, Infra & Core Baseline", "sevenlabs-hq/carbon", "Carbon Indexer", None),
    ("Wallets, Infra & Core Baseline", "magicblock-labs/ephemeral-rollups-sdk", "MagicBlock Ephemeral Rollups", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/pay", "Solana Pay", None),
    ("Validators & Runtime", "firedancer-io/firedancer", "Firedancer Validator", None),
    ("Validators & Runtime", "anza-xyz/agave", "Agave Validator (Mainnet)", None),
    ("Validators & Runtime", "apfitzge/agave", "Agave Edgenet (PQ Baseline)", "pq_tx_sdk_integration"),
    ("Validators & Runtime", "anza-xyz/agave-block-production", "Agave Block Production", None),
    ("Wallets, Infra & Core Baseline", "solana-program/pq-key-registry", "PQ Key Registry Program", None),
    ("Core SDKs & Frameworks", "codama-idl/codama", "Codama IDL", None),
    ("Core SDKs & Frameworks", "gillsdk/gill", "Gill SDK", None),
    ("Core SDKs & Frameworks", "regolith-labs/steel", "Steel Framework", None),
    ("Core SDKs & Frameworks", "solana-program/associated-token-account", "SPL Associated Token Account", None),
    ("Core SDKs & Frameworks", "solana-program/stake", "SPL Stake Program", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-token-metadata", "Metaplex Token Metadata", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-bubblegum", "Metaplex Bubblegum (cNFTs)", None),
    ("DEXs & Aggregators", "Bonasa-Tech/manifest", "Manifest CLOB", None),
    ("DEXs & Aggregators", "Ellipsis-Labs/phoenix-v1", "Phoenix v1 CLOB", None),
    ("DEXs & Aggregators", "raydium-io/raydium-clmm", "Raydium CLMM", None),
    ("DEXs & Aggregators", "raydium-io/raydium-cp-swap", "Raydium CP Swap", None),
    ("DEXs & Aggregators", "MeteoraAg/damm-v2-sdk", "Meteora DAMM v2 SDK", None),
    ("Perps, Lending & Staking", "0dotxyz/marginfi-v2", "marginfi v2 Program", None),
    ("Perps, Lending & Staking", "blockworks-foundation/mango-v4", "Mango v4", None),
    ("Perps, Lending & Staking", "jito-foundation/restaking", "Jito Restaking", None),
    ("Perps, Lending & Staking", "regolith-labs/ore", "ORE Protocol", None),
    ("Perps, Lending & Staking", "streamflow-finance/js-sdk", "Streamflow SDK", None),
    ("Perps, Lending & Staking", "solayer-labs/solayer-cli", "Solayer CLI & SDK", None),
    ("Multisigs, Oracles & Bridges", "mayan-finance/swap-sdk", "Mayan Swap SDK", None),
    ("Multisigs, Oracles & Bridges", "solana-foundation/solana-attestation-service", "Solana Attestation Service", None),
    ("Validators & Runtime", "jito-foundation/jito-solana", "Jito-Solana Validator", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/kora", "Kora Relayer", None),
    ("Wallets, Infra & Core Baseline", "helium/helium-program-library", "Helium Program Library", None),
    ("Wallets, Infra & Core Baseline", "helius-labs/laserstream-sdk", "Helius LaserStream SDK", None),
    ("Wallets, Infra & Core Baseline", "solflare-wallet/solflare-sdk", "Solflare Wallet SDK", None),
    ("Core SDKs & Frameworks", "kevinheavey/solders", "Solders Python SDK", None),
    ("Core SDKs & Frameworks", "solana-program/system", "System Program Clients", None),
    ("Core SDKs & Frameworks", "solana-program/address-lookup-table", "Address Lookup Table Program", None),
    ("Core SDKs & Frameworks", "solana-program/program-metadata", "Program Metadata Program", None),
    ("Core SDKs & Frameworks", "solana-program/zk-elgamal-proof", "ZK ElGamal Proof SDK", None),
    ("Perps, Lending & Staking", "solana-program/stake-pool", "SPL Stake Pool", None),
    ("Multisigs, Oracles & Bridges", "Squads-Protocol/smart-account-program", "Squads Smart Accounts", None),
    ("Multisigs, Oracles & Bridges", "Mythic-Project/solana-program-library", "SPL Governance", None),
    ("Multisigs, Oracles & Bridges", "smartcontractkit/chainlink-solana", "Chainlink Solana", None),
    ("Multisigs, Oracles & Bridges", "smartcontractkit/chainlink-ccip", "Chainlink CCIP Solana", None),
    ("Multisigs, Oracles & Bridges", "hyperlane-xyz/hyperlane-monorepo", "Hyperlane Solana", None),
    ("Multisigs, Oracles & Bridges", "axelarnetwork/axelar-amplifier-solana", "Axelar Solana", None),
    ("Wallets, Infra & Core Baseline", "anagrambuild/swig-wallet", "Swig Smart Wallet", None),
    ("Wallets, Infra & Core Baseline", "lazor-kit/lazor-kit", "LazorKit Passkey Wallet", None),
    ("Wallets, Infra & Core Baseline", "KeystoneHQ/keystone3-firmware", "Keystone Solana App", None),
    ("Wallets, Infra & Core Baseline", "trezor/trezor-suite", "Trezor Suite Solana", None),
    ("Wallets, Infra & Core Baseline", "BitGo/BitGoJS", "BitGo Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "fireblocks/solana-web3-adapter", "Fireblocks Web3 Adapter", None),
    ("Wallets, Infra & Core Baseline", "coinbase/cdp-sdk", "Coinbase CDP Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "okx/js-wallet-sdk", "OKX Solana Wallet SDK", None),
    ("Wallets, Infra & Core Baseline", "reown-com/appkit", "Reown AppKit Solana", None),
    ("Wallets, Infra & Core Baseline", "x402-foundation/x402", "x402 Solana Payments", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/explorer", "Solana Explorer", None),
    ("Wallets, Infra & Core Baseline", "metaplex-foundation/digital-asset-rpc-infrastructure", "Metaplex DAS API", None),
    # Validator clients that report their own ID in gossip. scripts/coverage.py compares this list with
    # the client ID registry and mainnet stake. Zig clients cannot be scanned.
    # Harmonic's default branches lag behind its releases, so these two follow the branch validators run.
    ("Validators & Runtime", "harmonic/salsa", "Harmonic Agave", "v4.5-harmonic"),
    ("Validators & Runtime", "harmonic/samba", "Harmonic Firedancer", "v26.11-harmonic"),
    ("Validators & Runtime", "jito-foundation/firebam", "FireBAM", None),
    ("Validators & Runtime", "rakurai-io/rakurai-validator", "Rakurai Validator", None),
    ("Validators & Runtime", "paladin-bladesmith/paladin-solana", "Paladin Validator", None),
    ("Validators & Runtime", "firedancer-io/agave", "Frankendancer Agave Runtime", None),
    ("Validators & Runtime", "anza-xyz/agave-sdk", "Agave SDK (Transaction View)", None),
    ("Validators & Runtime", "anza-xyz/svm", "Anza SVM", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-jet", "Yellowstone Jet", None),
    ("Wallets, Infra & Core Baseline", "jito-labs/shredstream-proxy", "Jito ShredStream Proxy", None),
    ("Wallets, Infra & Core Baseline", "jito-foundation/geyser-grpc-plugin", "Jito Geyser gRPC Plugin", None),
    ("Core SDKs & Frameworks", "solana-program/compute-budget", "Compute Budget Program Clients", None),
    ("Core SDKs & Frameworks", "solana-program/loader-v3", "Upgradeable Loader v3", None),
    ("Core SDKs & Frameworks", "solana-program/loader-v4", "Loader v4", None),
    ("Core SDKs & Frameworks", "solana-program/programmatic-signer", "Programmatic Signer", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/solana-keychain", "Solana Keychain", None),
    ("Core SDKs & Frameworks", "solana-foundation/solana-go", "Solana Go SDK", None),
    ("Core SDKs & Frameworks", "anza-xyz/kit-plugins", "Kit Plugins", None),
    ("Core SDKs & Frameworks", "blueshift-gg/quasar", "Quasar Framework", None),
    ("Core SDKs & Frameworks", "staratlasmeta/star_frame", "Star Frame", None),
    ("Core SDKs & Frameworks", "solana-foundation/txtx", "txtx", None),
    ("Core SDKs & Frameworks", "asymmetric-research/crucible", "Crucible Fuzzer", None),
    ("Core SDKs & Frameworks", "paulmillr/micro-sol-signer", "micro-sol-signer", None),
    ("Core SDKs & Frameworks", "solana-playground/solana-playground", "Solana Playground", None),
    ("Core SDKs & Frameworks", "blueshift-gg/solana-falcon512", "Solana Falcon-512", None),
    ("Core SDKs & Frameworks", "blueshift-gg/vector", "Vector", None),
    ("Core SDKs & Frameworks", "solana-foundation/mosaic", "Mosaic Token SDK", None),
    ("Core SDKs & Frameworks", "solana-foundation/token-acl", "Token ACL", None),
    ("Core SDKs & Frameworks", "solana-foundation/subscriptions", "Subscriptions Program", None),
    ("Core SDKs & Frameworks", "solana-program/memo", "SPL Memo", None),
    ("Core SDKs & Frameworks", "solana-program/token-wrap", "SPL Token Wrap", None),
    ("Core SDKs & Frameworks", "solana-program/token-metadata", "SPL Token Metadata", None),
    ("Core SDKs & Frameworks", "solana-program/transfer-hook", "SPL Transfer Hook", None),
    ("Core SDKs & Frameworks", "solana-program/token-group", "SPL Token Group", None),
    ("Core SDKs & Frameworks", "solana-program/feature-gate", "Feature Gate Program", None),
    ("Core SDKs & Frameworks", "solana-program/record", "SPL Record", None),
    ("Core SDKs & Frameworks", "solana-program/ed25519", "Ed25519 Program", None),
    ("Core SDKs & Frameworks", "solana-program/secp256r1", "Secp256r1 Program", None),
    ("Core SDKs & Frameworks", "solana-program/ed25519-pokos-program", "Ed25519 Proof of Seed Program", None),
    ("Core SDKs & Frameworks", "solana-program/account-compression", "Account Compression", None),
    ("Core SDKs & Frameworks", "solana-program/libraries", "SPL Libraries", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-toolbox", "Metaplex Toolbox", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-core-candy-machine", "Metaplex Core Candy Machine", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-candy-machine", "Metaplex Candy Machine", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/mpl-hybrid", "Metaplex Hybrid (MPL-404)", None),
    ("Core SDKs & Frameworks", "metaplex-foundation/cli", "Metaplex CLI", None),
    ("Core SDKs & Frameworks", "samuelvanderwaal/metaboss", "Metaboss", None),
    ("Core SDKs & Frameworks", "Jac0xb/lighthouse", "Lighthouse", None),
    ("Core SDKs & Frameworks", "bmresearch/Solnet", "Solnet .NET SDK", None),
    ("Core SDKs & Frameworks", "sava-software/sava", "Sava Java SDK", None),
    ("Core SDKs & Frameworks", "solana-mobile/web3-core", "Solana Mobile web3-core", None),
    ("DEXs & Aggregators", "raydium-io/raydium-amm", "Raydium AMM v4", None),
    ("DEXs & Aggregators", "MeteoraAg/damm-v2", "Meteora DAMM v2 Program", None),
    ("DEXs & Aggregators", "MeteoraAg/dynamic-bonding-curve", "Meteora Dynamic Bonding Curve", None),
    ("DEXs & Aggregators", "MeteoraAg/dynamic-bonding-curve-sdk", "Meteora Bonding Curve SDK", None),
    ("DEXs & Aggregators", "MeteoraAg/damm-v1-sdk", "Meteora DAMM v1 SDK", None),
    ("DEXs & Aggregators", "jup-ag/cli", "Jupiter CLI", None),
    ("DEXs & Aggregators", "jup-ag/plugin", "Jupiter Plugin", None),
    ("DEXs & Aggregators", "jup-ag/rfq-webhook-toolkit", "Jupiter RFQ Toolkit", None),
    ("DEXs & Aggregators", "Ellipsis-Labs/plasma", "Plasma AMM", None),
    ("DEXs & Aggregators", "metaDAOproject/programs", "MetaDAO Programs", None),
    ("DEXs & Aggregators", "orca-so/tx-sender", "Orca Transaction Sender", None),
    ("DEXs & Aggregators", "Kamino-Finance/limo-sdk", "Kamino Limit Orders SDK", None),
    ("Perps, Lending & Staking", "solana-program/single-pool", "SPL Single Pool", None),
    ("Perps, Lending & Staking", "jup-ag/jupiter-lend", "Jupiter Lend", None),
    ("Perps, Lending & Staking", "jup-ag/jupusd-program", "JupUSD Program", None),
    ("Perps, Lending & Staking", "Ellipsis-Labs/rise-public", "Phoenix Rise SDK", None),
    ("Perps, Lending & Staking", "exponent-finance/exponent-core", "Exponent", None),
    ("Perps, Lending & Staking", "gmsol-labs/gmx-solana", "GMX Solana", None),
    ("Perps, Lending & Staking", "Bulk-trade/bulk-client", "Bulk Client", None),
    ("Perps, Lending & Staking", "Kamino-Finance/klend", "Kamino Lend Program", None),
    ("Perps, Lending & Staking", "Kamino-Finance/kvault", "Kamino Vaults", None),
    ("Perps, Lending & Staking", "Kamino-Finance/kfarms", "Kamino Farms", None),
    ("Perps, Lending & Staking", "Kamino-Finance/farms-sdk", "Kamino Farms SDK", None),
    ("Perps, Lending & Staking", "0dotxyz/p0-ts-sdk", "Project 0 TS SDK", None),
    ("Perps, Lending & Staking", "marinade-finance/liquid-staking-program", "Marinade Liquid Staking", None),
    ("Perps, Lending & Staking", "marinade-finance/validator-bonds", "Marinade Validator Bonds", None),
    ("Perps, Lending & Staking", "jito-foundation/jito-programs", "Jito Tip Programs", None),
    ("Perps, Lending & Staking", "jito-foundation/jito-tip-router", "Jito Tip Router", None),
    ("Perps, Lending & Staking", "igneous-labs/inf-1.5", "Sanctum INF 1.5", None),
    ("Perps, Lending & Staking", "igneous-labs/sanctum-router-sdk", "Sanctum Router SDK", None),
    ("Perps, Lending & Staking", "nosana-ci/nosana-programs", "Nosana Programs", None),
    ("Multisigs, Oracles & Bridges", "Kamino-Finance/scope", "Kamino Scope Oracle", None),
    ("Multisigs, Oracles & Bridges", "lifinance/sdk", "LI.FI Solana SDK", None),
    ("Multisigs, Oracles & Bridges", "relayprotocol/relay-kit", "Relay Solana Adapter", None),
    ("Multisigs, Oracles & Bridges", "allbridge-io/allbridge-core-js-sdk", "Allbridge Core Solana SDK", None),
    ("Multisigs, Oracles & Bridges", "wormhole-foundation/native-token-transfers", "Wormhole NTT Solana", None),
    ("Multisigs, Oracles & Bridges", "wormhole-foundation/wormhole", "Wormhole Core Solana", None),
    ("Multisigs, Oracles & Bridges", "circlefin/solana-gateway-contracts", "Circle Gateway Solana", None),
    ("Multisigs, Oracles & Bridges", "orao-network/solana-vrf", "ORAO VRF", None),
    ("Multisigs, Oracles & Bridges", "smartcontractkit/chainlink-data-streams-solana", "Chainlink Data Streams", None),
    ("Multisigs, Oracles & Bridges", "Mythic-Project/governance-sdk", "Governance SDK", None),
    ("Multisigs, Oracles & Bridges", "Mythic-Project/governance-ui", "Realms Governance App", None),
    ("Multisigs, Oracles & Bridges", "Squads-Protocol/public-v4-client", "Squads v4 Public Client", None),
    ("Wallets, Infra & Core Baseline", "debridge-finance/solana-tx-parser-public", "deBridge Transaction Parser", None),
    ("Wallets, Infra & Core Baseline", "OneKeyHQ/app-monorepo", "OneKey Wallet Solana", None),
    ("Wallets, Infra & Core Baseline", "OneKeyHQ/hardware-js-sdk", "OneKey Hardware Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "gemwalletcom/wallet", "Gem Wallet Solana", None),
    ("Wallets, Infra & Core Baseline", "trustwallet/wallet-core", "Trust Wallet Core", None),
    ("Wallets, Infra & Core Baseline", "MetaMask/internal-snaps", "MetaMask Solana Snap", None),
    ("Wallets, Infra & Core Baseline", "MetaMask/connect-monorepo", "MetaMask Connect Solana", None),
    ("Wallets, Infra & Core Baseline", "MetaMask/solana-wallet-standard", "MetaMask Solana Wallet Standard", None),
    ("Wallets, Infra & Core Baseline", "Web3Auth/web3auth-web", "Web3Auth Solana", None),
    ("Wallets, Infra & Core Baseline", "magiclabs/magic-js", "Magic Solana Extension", None),
    ("Wallets, Infra & Core Baseline", "LedgerHQ/device-sdk-ts", "Ledger Device SDK Solana", None),
    ("Wallets, Infra & Core Baseline", "tetherto/wdk-wallet-solana", "Tether WDK Solana", None),
    ("Wallets, Infra & Core Baseline", "okx/go-wallet-sdk", "OKX Go Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "anagrambuild/swig-ts", "Swig TypeScript SDK", None),
    ("Wallets, Infra & Core Baseline", "lazor-kit/lazorkit-protocol", "LazorKit Protocol", None),
    ("Wallets, Infra & Core Baseline", "cubist-labs/CubeSigner-TypeScript-SDK", "CubeSigner Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "WalletConnect/walletconnect-solana-adapter", "WalletConnect Solana Adapter", None),
    ("Wallets, Infra & Core Baseline", "solana-mobile/seeker-connect", "Seeker Connect", None),
    ("Wallets, Infra & Core Baseline", "Crossmint/crossmint-sdk", "Crossmint Solana Wallets", None),
    ("Wallets, Infra & Core Baseline", "privy-io/node-sdk", "Privy Node SDK", None),
    ("Wallets, Infra & Core Baseline", "BitGo/BitGoWASM", "BitGo Solana WASM", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/connectorkit", "ConnectorKit", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/pay-kit", "Solana Pay Kit", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/payment-channels", "Payment Channels", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/solana-developer-platform", "Solana Developer Platform", None),
    ("Wallets, Infra & Core Baseline", "solana-foundation/solana-private-channels", "Solana Private Channels", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-faithful", "Yellowstone Old Faithful", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-fumarole", "Yellowstone Fumarole", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-whirligig-client", "Yellowstone Whirligig Client", None),
    ("Wallets, Infra & Core Baseline", "rpcpool/yellowstone-shield", "Yellowstone Shield", None),
    ("Wallets, Infra & Core Baseline", "solana-rpc/superbank", "Superbank", None),
    ("Wallets, Infra & Core Baseline", "solana-rpc/cloudbreak", "Cloudbreak", None),
    ("Wallets, Infra & Core Baseline", "streamingfast/firehose-solana", "Firehose Solana", None),
    ("Wallets, Infra & Core Baseline", "streamingfast/substreams-solana", "Substreams Solana", None),
    ("Wallets, Infra & Core Baseline", "subsquid/squid-sdk", "SQD Solana SDK", None),
    ("Wallets, Infra & Core Baseline", "helius-labs/helius-rust-sdk", "Helius Rust SDK", None),
    ("Wallets, Infra & Core Baseline", "helius-labs/photon", "Photon Indexer", None),
    ("Wallets, Infra & Core Baseline", "helius-labs/atlas-priority-fee-estimator", "Helius Priority Fee Estimator", None),
    ("Wallets, Infra & Core Baseline", "Blockdaemon/solana-accountsdb-plugin-kafka", "Blockdaemon Kafka Plugin", None),
    ("Wallets, Infra & Core Baseline", "bloXroute-Labs/solana-trader-quic-client-rust", "bloXroute QUIC Client", None),
    ("Wallets, Infra & Core Baseline", "bloXroute-Labs/solana-gateway", "bloXroute Solana Gateway", None),
    ("Wallets, Infra & Core Baseline", "Astralane/iris-rs", "Astralane Iris", None),
    ("Wallets, Infra & Core Baseline", "lamports-dev/richat", "Richat", None),
    ("Wallets, Infra & Core Baseline", "OpenZeppelin/openzeppelin-relayer", "OpenZeppelin Relayer Solana", None),
    ("Wallets, Infra & Core Baseline", "tkhq/solana-parser", "Turnkey Solana Parser", None),
    ("Wallets, Infra & Core Baseline", "magicblock-labs/delegation-program", "MagicBlock Delegation Program", None),
    ("Wallets, Infra & Core Baseline", "helium/tuktuk", "Helium Tuktuk", None),
    ("Wallets, Infra & Core Baseline", "quicknode/sdk", "Quicknode SDK", None),
    ("Wallets, Infra & Core Baseline", "anza-xyz/tpu-tools", "Anza TPU Tools", None),
    ("Wallets, Infra & Core Baseline", "SolanaNameService/sns-sdk", "Solana Name Service SDK", None),
    ("Validators & Runtime", "Overclock-Validator/mithril", "Mithril", None),
    ("Validators & Runtime", "magicblock-labs/magicblock-validator", "MagicBlock Validator", None),
]

# These repos cover many chains. The audit checks out and scores only their Solana code.
SOLANA_PATHS = {
    "Mythic-Project/solana-program-library": ["governance"],
    "smartcontractkit/chainlink-ccip": ["chains/solana"],
    "hyperlane-xyz/hyperlane-monorepo": [
        "rust/sealevel", "rust/main/chains/hyperlane-sealevel", "rust/main/lander/src/adapter/chains/sealevel",
        "typescript/svm-sdk", "typescript/sdk/package.json", "typescript/sdk/src/signers/svm",
        "typescript/sdk/src/core/adapters/SealevelCoreAdapter.ts",
        "typescript/sdk/src/gas/adapters/SealevelIgpAdapter.ts",
        "typescript/sdk/src/ism/adapters/SealevelMultisigAdapter.ts",
        "typescript/sdk/src/quoted-calls/SealevelQuotedTransferProvider.ts",
        "typescript/sdk/src/quoted-calls/composeSealevelTx.ts",
        "typescript/sdk/src/router/adapters/SealevelRouterAdapter.ts",
        "typescript/sdk/src/token/adapters/SealevelTokenAdapter.ts",
        "typescript/sdk/src/token/adapters/SealevelCrossCollateralAdapter.ts",
    ],
    "KeystoneHQ/keystone3-firmware": ["rust/apps/solana"],
    "trezor/trezor-suite": [
        "networks/solana",
        "packages/connect-core/package.json", "packages/connect-core/src/api/solana",
        "packages/blockchain-link/package.json", "packages/blockchain-link/src/workers/solana",
        "packages/blockchain-link-utils/src/solana.ts",
        "suite-common/wallet-core/src/send/sendFormSolanaThunks.ts", "suite-common/wallet-core/src/staking/solana",
        "suite-common/connect-popup/src/popupFlows/solanaComposeTransaction.ts",
        "suite-common/connect-popup/src/popupFlows/solanaSignTransaction.ts",
        "suite-common/walletconnect/src/adapters/solana.ts",
    ],
    "BitGo/BitGoJS": ["modules/sdk-coin-sol"],
    "coinbase/cdp-sdk": [
        "typescript/packages/cdp-sdk/package.json",
        "typescript/packages/cdp-sdk/src/accounts/solana",
        "typescript/packages/cdp-sdk/src/actions/solana",
        "typescript/packages/cdp-sdk/src/client/solana",
    ],
    "okx/js-wallet-sdk": ["bu-packages/coin-solana"],
    "reown-com/appkit": ["packages/adapters/solana"],
    "x402-foundation/x402": ["typescript/packages/mechanisms/svm"],
    "OneKeyHQ/app-monorepo": [
        "packages/core/src/chains/sol",
        "packages/kit-bg/src/vaults/impls/sol",
        "packages/kit-bg/src/providers/ProviderApiSolana.ts",
        "packages/kit-bg/src/services/ServiceWalletConnectPay/wcPaySolanaConsistency.ts",
        "packages/kit-bg/src/services/ServiceWalletConnectPay/solPayUtils.ts",
        "packages/core/package.json",
        "apps/cli/src/signer/impls/sol",
        "apps/cli/src/core/sol",
    ],
    "OneKeyHQ/hardware-js-sdk": ["packages/core/src/api/solana"],
    "gemwalletcom/wallet": [
        "core/crates/gem_solana",
        "core/crates/swapper/src/solana_dex",
        "core/crates/payment/src/solana_pay",
    ],
    "trustwallet/wallet-core": [
        "rust/chains/tw_solana",
        "rust/wallet_core_rs/src/ffi/solana",
        "src/Solana",
        "include/TrustWalletCore/TWSolanaAddress.h",
        "include/TrustWalletCore/TWSolanaMessageSigner.h",
    ],
    "MetaMask/internal-snaps": ["packages/solana-wallet-snap"],
    "MetaMask/connect-monorepo": ["packages/connect-solana"],
    "Web3Auth/web3auth-web": [
        "packages/no-modal/package.json",
        "packages/no-modal/src/base/wallet/solana.ts",
        "packages/no-modal/src/connectors/auth-connector/authSolanaWallet.ts",
        "packages/no-modal/src/connectors/wallet-connect-v2-connector/wcSolanaWallet.ts",
        "packages/no-modal/src/x402",
        "packages/no-modal/src/vue/solana",
        "packages/no-modal/src/react/solana",
        "packages/no-modal/src/connectors/injected-solana-connector",
        "packages/no-modal/src/connectors/base-solana-connector",
        "packages/modal/package.json",
        "packages/modal/src/vue/solana",
        "packages/modal/src/react/solana",
    ],
    "magiclabs/magic-js": ["packages/@magic-ext/solana"],
    "LedgerHQ/device-sdk-ts": [
        "packages/signer/signer-solana",
        "packages/tools/solana-tools",
        "packages/signer/context-module/src/modules/solana",
    ],
    "okx/go-wallet-sdk": ["coins/solana"],
    "lifinance/sdk": ["packages/sdk-provider-solana"],
    "relayprotocol/relay-kit": ["packages/relay-svm-wallet-adapter"],
    "allbridge-io/allbridge-core-js-sdk": [
        "package.json",
        "src/services/bridge/utils.ts",
        "src/services/lifi-intents/index.ts",
        "src/services/models/sol",
        "src/services/bridge/sol",
        "src/services/utils/sol",
        "src/utils/sol",
        "src/services/token/sol",
        "src/services/liquidity-pool/sol",
    ],
    "wormhole-foundation/native-token-transfers": ["solana", "cli/src/solana", "cli/src/commands/solana.ts"],
    "wormhole-foundation/wormhole": [
        "solana", "svm", "node/pkg/watchers/solana",
        "sdk/js/package.json", "sdk/js/src/solana",
        "clients/js/package.json", "clients/js/src/solana.ts",
    ],
    "BitGo/BitGoWASM": ["packages/wasm-solana"],
    "subsquid/squid-sdk": ["solana"],
    "WalletConnect/walletconnect-solana-adapter": ["packages/walletconnect-solana"],
    "OpenZeppelin/openzeppelin-relayer": [
        "src/domain/relayer/solana",
        "src/domain/transaction/solana",
        "src/services/signer/solana",
        "src/services/provider/solana",
        "src/models/transaction/solana",
        "src/models/transaction/request/solana.rs",
        "src/models/rpc/solana",
        "src/models/network/solana",
        "src/constants/solana_transaction.rs",
        "src/config/config_file/network/solana.rs",
        "Cargo.toml",
    ],
}

SKIP_DIRS = {
    ".git", "node_modules", "dist", "build", "target", "out", "coverage",
    ".next", ".turbo", "vendor", "third_party", "contrib", "fixtures", "__fixtures__", "__stories__", "mocks", "__mocks__",
    "__tests__", "test", "tests", "e2e", "examples", "example", "docs",
    "doc", "bench", "benchmarks", "benches", "fuzz", "scripts", "website", "site",
    "target_test", ".github", "migrations", "idl", "fakes",
    "commontest", "jvmtest", "jstest", "nativetest", "androidtest",
}

CODE_EXTS = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".rs", ".go", ".c", ".h", ".cs", ".java", ".kt"}

# What a person reading the code would add to the score. Shown with the evidence.
REVIEW_NOTES = {
    "smartcontractkit/chainlink-solana": "The chain writer builds only legacy and v0 transactions, and 1,232 bytes is the right limit for those. The check still fails because it has no path to a larger transaction. Methods can be set up to send larger payloads through a buffer. The transaction manager also accepts V1.",
    "smartcontractkit/chainlink-ccip": "The compute budget calls are in exported helpers. In the code we read, only tests and a test adapter use them.",
    "temporalxyz/nozomi-sdk": "The 1,232-byte limit is in the TypeScript batch call. The Go client allows 4,096 bytes, which fits V1 but not V2.",
    "temporalxyz/nozomi-quic-client": "Nozomi's documentation allows 4,096 bytes for V1 transactions. This client's batch call still stops at 1,232.",
    "solana-program/zk-elgamal-proof": "The encryption itself rests on Curve25519, so a quantum computer could decrypt stored amounts. See Beyond signatures on the Research page.",
    "anagrambuild/swig-wallet": "The header fee setting is only in the release tool. The wallet SDK still sets fees through compute budget instructions.",
    "fireblocks/solana-web3-adapter": "This is a thin client. Signing happens inside Fireblocks, which this scan cannot see.",
    "coinbase/cdp-sdk": "This is a thin client. Signing happens inside Coinbase, which this scan cannot see.",
    "trezor/trezor-suite": "This is the desktop side. Signing happens on the Trezor device, whose Python firmware this scan cannot read.",
    "OpenZeppelin/openzeppelin-relayer": "The 1,232-byte limit applies to the data of one instruction in an API request, not to the whole transaction.",
    "solana-program/address-lookup-table": "The 1,232-byte limit applies to instruction data. Post-quantum signatures do not count against it, but larger instructions are refused.",
    "KeystoneHQ/keystone3-firmware": "The 1,232-byte limit applies to the data of one instruction. The app checks V1 transactions against 4,096 bytes.",
    "anza-xyz/wallet-adapter": "The only Ed25519 code is in the unsafe-burner wallet, which exists for development.",
    "rpcpool/yellowstone-jet": "Jet decodes each transaction with solana-transaction 4.3, which has no V2 format.",
    "solana-program/compute-budget": "This repository builds the compute budget instructions that the check looks for. V2 transactions carry these settings in the header instead.",
    "solana-program/ed25519": "This program exists to verify Ed25519 signatures, so the signature check cannot pass here. That is no defect.",
    "solana-program/programmatic-signer": "The only signature verifier in this repository is Ed25519. Its interface lets other schemes add their own. Clients and the CLI are at v3. The program is on Devnet only. An ML-DSA-44 verifier is proposed in pull request 208, which is still open.",
    "blueshift-gg/vector": "Vector keeps each signature scheme in its own verifier program. Its ML-DSA-44 verifier lives in blueshift-gg/vector-mldsa44 and is in audit. The Vector 2.0 Readme says it is not deployed and no audit of it is complete.",
    "solana-foundation/solana-keychain": "Experimental ML-DSA, Falcon-512, Vector and SPL Programmatic Signer backends are opt-in and unaudited. Default backends still sign with Ed25519.",
    "firedancer-io/agave": "Frankendancer pairs this Agave fork with Firedancer networking code, which has its own entry.",
    "paladin-bladesmith/paladin-solana": "The last commit on the default branch dates from December 2025.",
    "kevinheavey/solders": "Our tests confirm that Solders reads V1 and refuses V2.",
}

# Size limits that a person traced to the legacy or v0 format, or found unused. The scanner skips only
# these exact lines, so an edited line counts again until someone checks it.
_LEGACY_CLASS = "Only the legacy Transaction class applies the 1,232-byte limit, which is correct for that format."
REVIEWED_LIMITS = {
    "solana-foundation/solana-web3.js": (_LEGACY_CLASS, {
        ("packages/web3.js/src/transaction/legacy.ts", "wireTransaction.length <= PACKET_DATA_SIZE,"),
    }),
    "okx/js-wallet-sdk": (_LEGACY_CLASS + " The SDK builds no newer format.", {
        ("bu-packages/coin-solana/src/lib/web3/transaction/legacy.ts", "wireTransaction.length <= PACKET_DATA_SIZE,"),
    }),
    "anza-xyz/solana-sdk": (
        "Only the JavaScript bindings for legacy transactions apply the 1,232-byte limit, which is correct for that format.", {
            ("sdk-wasm-js/src/transaction.rs", "const MAX_TRANSACTION_SIZE: usize = PACKET_DATA_SIZE;"),
            ("sdk-wasm-js/src/instruction.rs", "const MAX_INSTRUCTION_DATA_LEN: usize = PACKET_DATA_SIZE;"),
        }),
    "anza-xyz/agave-sdk": (
        "The transaction parser applies the 1,232-byte limit only to legacy and v0 transactions, which is correct for those formats.", {
            ("transaction-view/src/address_table_lookup_frame.rs", "((PACKET_DATA_SIZE - MIN_SIZED_PACKET_WITH_ATLS) / MIN_SIZED_ATL) as u8;"),
            ("transaction-view/src/sanitize.rs", "if view.data().len() > solana_packet::PACKET_DATA_SIZE {"),
            ("transaction-view/src/sanitize.rs", "if signed_len.wrapping_add(1) > solana_packet::PACKET_DATA_SIZE {"),
        }),
    "BitGo/BitGoJS": ("The SDK declares a 1,232-byte limit but only a benchmark script uses it.", {
        ("modules/sdk-coin-sol/src/lib/constants.ts", "export const SOLANA_TRANSACTION_MAX_SIZE = 1232;"),
    }),
    "solana-foundation/solana-keychain": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("rust/src/programmatic/mod.rs", "VersionedMessage::Legacy(_) | VersionedMessage::V0(_) => PACKET_DATA_SIZE,"),
        }),
    "solana-foundation/txtx": (
        "Legacy and v0 transactions get 1,232 bytes and V1 gets its own maximum. The second limit is the one the program loader puts on a write instruction.", {
            ("addons/svm/core/src/codec/transaction.rs", "_ => solana_packet::PACKET_DATA_SIZE,"),
            ("addons/svm/core/src/codec/mod.rs", "let loader_room = solana_packet::PACKET_DATA_SIZE.saturating_sub(WRITE_INSTRUCTION_HEADER_LEN);"),
        }),
    "solana-foundation/solana-private-channels": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("core/src/rpc/decode.rs", "_ => PACKET_DATA_SIZE,"),
        }),
    "solana-foundation/connectorkit": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("packages/connector/src/lib/transaction/transaction-validator.ts", "export const MAX_TRANSACTION_SIZE = 1232;"),
        }),
    "solana-foundation/mosaic": ("The number is part of a pattern that recognizes a wallet's error message.", {
        ("apps/app/src/features/confidential/lib/execute-confidential-plan.ts", r"/unsupported (transaction|message) version|unknown (transaction|message) version|transaction version .* not supported|message version \d+ deserialization is not supported|with version 0 but found version|failed to deserialize|loadedAccountsDataSize|Transaction too large: \d+ bytes \(max 1232/i;"),
    }),
    "solana-foundation/pay-kit": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("go/paycore/txv1/policy.go", "PacketDataBytes = 1232"),
        }),
    "Jac0xb/lighthouse": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("clients/rust/src/transaction.rs", "pub const MAX_LEGACY_TRANSACTION_SIZE: usize = 1232;"),
        }),
    "gmsol-labs/gmx-solana": (
        "Bundles use the 1,232-byte limit unless V1 is turned on, and then they use the V1 maximum.", {
            ("crates/solana-utils/src/bundle_builder.rs", "const TRANSACTION_SIZE_LIMIT: usize = PACKET_DATA_SIZE;"),
        }),
    "gemwalletcom/wallet": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("core/crates/gem_solana/src/types/mod.rs", "pub const MAX_TRANSACTION_SIZE: usize = 1232;"),
        }),
    "LedgerHQ/device-sdk-ts": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("packages/tools/solana-tools/src/internal/services/TransactionCrafterService.ts", "const PACKET_DATA_SIZE = 1232;"),
            ("packages/tools/solana-tools/src/internal/services/TransactionCrafterService.ts", "if (transactionSize > PACKET_DATA_SIZE) {"),
        }),
    "rpcpool/yellowstone-jet": (
        "The checks use a PACKET_DATA_SIZE that the project sets to 4,096 bytes.", {
            ("apps/jet/src/solana.rs", "if wire_output.len() > PACKET_DATA_SIZE {"),
            ("apps/jet/src/transaction_handler.rs", "if wire_transaction.len() > PACKET_DATA_SIZE {"),
            ("crates/tpu-client/src/core.rs", "if tx.wire.len() > PACKET_DATA_SIZE && !self.config.unsafe_allow_arbitrary_txn_size {"),
        }),
    "raydium-io/raydium-sdk-V2": (
        "Only legacy and v0 transactions use the 1,232-byte limit, written here as 1,644 base64 characters. That is correct for those formats.", {
            ("src/common/txTool/txUtils.ts", "export const MAX_BASE64_SIZE = 1644;"),
        }),
    "OneKeyHQ/app-monorepo": ("Two of the 1,232-byte limits apply to off-chain messages.", {
        ("packages/core/src/chains/sol/sdkSol/OffchainMessage.ts", "maxLength = 1232;"),
        ("packages/core/src/chains/sol/sdkSol/OffchainMessage.ts", "const maxLength = format === 2 ? 65_535 : 1232;"),
    }),
    "trustwallet/wallet-core": ("The 1,232-byte limit applies to off-chain messages.", {
        ("rust/chains/tw_solana/src/modules/offchain_message.rs", "pub const MAX_MESSAGE_SIZE: usize = 1232;"),
    }),
    "solana-mobile/mobile-wallet-adapter": ("The 1,232-byte limit applies to off-chain messages.", {
        ("android/fakedapp/src/main/java/com/solana/mobilewalletadapter/fakedapp/MainViewModel.kt", "private const val MAX_MESSAGE_SIZE = 1232 // max size of a type 0 or 1 off-chain message + header (https://docs.solana.com/cli/sign-offchain-message)"),
    }),
    "sava-software/sava": (
        "Only legacy and v0 transactions use the 1,232-byte limit, which is correct for those formats. V1 uses its own maximum.", {
            ("sava-core/src/main/java/software/sava/core/tx/TxBuilderImpl.java", "static final int MAX_SERIALIZED_LENGTH_LEGACY = 1_232;"),
        }),
    "magicblock-labs/magicblock-validator": (
        "Only v0 transactions use the 1,232-byte limit, which is correct for that format. V1 uses its own maximum.", {
            ("committor/src/shared/transaction.rs", "pub(crate) const MAX_TRANSACTION_WIRE_SIZE: usize = PACKET_DATA_SIZE;"),
            ("core/src/intent/limits.rs", "if actual_size > solana_packet::PACKET_DATA_SIZE {"),
        }),
    "Overclock-Validator/mithril": (
        "The 1,232-byte limits apply to legacy and v0 transactions, to instruction data, and to packets for UDP, gossip and shreds. V1 transactions use their own maximum.", {
            ("pkg/costmodel/limits.go", "PacketDataSize = 1232"),
            ("pkg/gossip/contact_info.go", "packetDataSize = 1232"),
            ("pkg/rpcserver/send_transaction.go", "legacyTransactionSize                   = 1232"),
            ("pkg/sealevel/system_program.go", "const instructionDeserializationLimit = 1232"),
            ("pkg/tpu/wire/wire.go", "LegacyPacketDataSize = 1232"),
            ("pkg/turbine/entries.go", "legacyTransactionWireLimit = 1232"),
            ("pkg/turbine/shred.go", "packetDataSize = 1232"),
            ("pkg/txverify/txverify.go", "MaxLegacyTransactionSize    = 1232"),
        }),
}

# The reviewed lines use a constant that another file sets. They count again when its value changes.
REVIEWED_DEFINITIONS = {
    "rpcpool/yellowstone-jet": (
        ("crates/tpu-client/src/core.rs", "pub const PACKET_DATA_SIZE: usize = 4096;"),
        ("apps/jet/src/solana.rs", "yellowstone_jet_tpu_client::core::PACKET_DATA_SIZE,"),
        ("apps/jet/src/transaction_handler.rs", "yellowstone_jet_tpu_client::core::PACKET_DATA_SIZE,"),
    ),
}

# 64-byte signatures of another scheme that a person read. The scanner skips only these exact lines.
OTHER_SIGNATURES = {
    "smartcontractkit/chainlink-ccip": {(  # Ethereum-style signatures of Chainlink's risk network, never read on Solana
        "chains/solana/contracts/programs/ccip-offramp/src/context.rs",
        "pub rmn_signatures: Vec<[u8; 64]>, // placeholder for stable interface; r = 32, s = 32; https://github.com/smartcontractkit/chainlink/blob/d1a9f8be2f222ea30bdf7182aaa6428bfa605cf7/contracts/src/v0.8/ccip/interfaces/IRMNRemote.sol#L9",
    )},
}

VALIDATOR_RUNTIME_REPOS = {
    "anza-xyz/agave-block-production",
    "anza-xyz/agave",
    "apfitzge/agave",
    "firedancer-io/firedancer",
    "jito-foundation/jito-solana",
    "harmonic/salsa",
    "harmonic/samba",
    "jito-foundation/firebam",
    "rakurai-io/rakurai-validator",
    "paladin-bladesmith/paladin-solana",
    "firedancer-io/agave",
    "anza-xyz/svm",
    "Overclock-Validator/mithril",
    "magicblock-labs/magicblock-validator",
}

VALIDATOR_RUNTIME_NOTES = {
    "anza-xyz/agave-block-production": {
        "crypto_assumptions": (
            "Validator runtime must retain ed25519_program::id() for legacy/v0 backwards compatibility; "
            "TxV2 with typed signers is in open PR #131."
        ),
        "crypto_fix": (
            "Merge PR #131 (feat(txv2)) "
            "while keeping ed25519_program::id() scoped to legacy/v0 execution."
        ),
        "txv2_config": (
            "Validator runtime retains ComputeBudgetInstruction handling for legacy/v0 backwards compatibility; "
            "native TxV2 header config is in active open PR #131 (feat(txv2) on postquantum_transactions)."
        ),
        "txv2_fix": (
            "Merge open PR #131 (feat(txv2)) to activate native TxV2 header priority-fee and CU config "
            "alongside legacy/v0 ComputeBudgetInstruction compatibility."
        ),
    },
}

def sanitize_dashes(s: str) -> str:
    return s.replace("\u2014", "-").replace("\u2013", "-")

def clean_snippet(line: str, limit: int = 96) -> str:
    s = sanitize_dashes(re.sub(r"\s+", " ", line.strip()))
    if len(s) > limit:
        s = s[: limit - 3] + "..."
    return s

def is_source_file(rel_path: str) -> bool:
    parts = Path(rel_path).parts
    if not parts:
        return False
    ext = Path(rel_path).suffix.lower()
    if ext not in CODE_EXTS:
        return False
    fname = parts[-1].lower()
    if fname in ("tests.rs", "test.rs", "mod_test.rs", "test.cs", "tests.cs", "test.java", "tests.java", "test.kt", "tests.kt") or fname.startswith("test_"):
        return False
    if any(tok in fname for tok in (".test.", ".spec.", ".stories.", "-test.", "jest", ".d.ts", ".min.", ".config.", "mock", "fixture", "_test.rs", "_tests.rs", "_test.go", ".pb.go", "_test.cs", "_tests.cs", "_test.java", "_tests.java", "_test.kt", "_tests.kt")):
        return False
    if parts[-1].endswith(("Test.cs", "Tests.cs", "Test.java", "Tests.java", "Test.kt", "Tests.kt")):
        return False
    for p in parts[:-1]:
        pl = p.lower()
        if pl in SKIP_DIRS or pl.startswith("."):
            return False
    return True

# GitHub follows repository transfers. Keep the public SolPQ slug stable only
# while the Foundation URL still resolves to the same Anchor repository.
ANCHOR_REPO = "solana-foundation/anchor"
ANCHOR_ID = 325891672


def public_repo(slug: str, metadata: dict) -> str:
    if slug.lower() == ANCHOR_REPO and metadata.get("id") != ANCHOR_ID:
        raise ValueError("Anchor repository ID has changed")
    if metadata.get("id") == ANCHOR_ID:
        return ANCHOR_REPO
    return metadata["full_name"]


def gh_meta(slug: str, branch_override: str | None) -> dict:
    p = subprocess.run(["gh", "api", f"repos/{slug}"], capture_output=True, text=True, check=True, timeout=30)
    d = json.loads(p.stdout)
    branch = branch_override or d["default_branch"]
    name = public_repo(slug, d)
    return {
        "full_name": name,
        "stars": int(d["stargazers_count"]),
        "default_branch": branch,
        "pushed_at": d.get("pushed_at", "")[:10],
        "language": d.get("language") or "Multi",
        "html_url": f"https://github.com/{name}",
    }

def clone_snapshot(full_name: str, branch: str, dest: Path, paths: list[str] | None = None) -> str:
    def git(*args):
        subprocess.run(["git", *args], check=True, capture_output=True, text=True, timeout=300)

    partial = ["--filter=blob:none", "--no-checkout"] if paths else []
    git("clone", "--depth", "1", "--branch", branch, "--quiet", *partial,
        f"https://github.com/{full_name}.git", str(dest))
    if paths:
        git("-C", str(dest), "sparse-checkout", "set", "--no-cone", *(f"/{p}" for p in paths))
        git("-C", str(dest), "checkout", "--quiet")
        missing = [p for p in paths if not (dest / p).exists()]
        if missing:
            raise FileNotFoundError(f"{full_name} no longer has {', '.join(missing)}")
    return subprocess.run(
        ["git", "-C", str(dest), "rev-parse", "HEAD"],
        check=True, capture_output=True, text=True, timeout=15,
    ).stdout.strip()

def walk_source_files(repo_dir: Path) -> list[tuple[str, Path]]:
    out = []
    for root, dirs, files in os.walk(repo_dir):
        dirs[:] = sorted(d for d in dirs if d.lower() not in SKIP_DIRS and not d.startswith("."))
        rel_root = os.path.relpath(root, repo_dir)
        for f in files:
            rel = f if rel_root == "." else os.path.join(rel_root, f)
            if is_source_file(rel):
                full = Path(root) / f
                try:
                    if not full.is_symlink() and full.stat().st_size <= 512_000:
                        out.append((rel.replace("\\", "/"), full))
                except OSError:
                    pass
    return sorted(out)

def make_evidence(full_name: str, sha: str, rel_file: str, line_no: int, snippet: str) -> dict:
    return {
        "file": rel_file,
        "line": line_no,
        "url": f"https://github.com/{full_name}/blob/{sha}/{rel_file}#L{line_no}",
        "snippet": clean_snippet(snippet),
    }

def count_top_level_args(call_str: str) -> list[str]:
    start = call_str.find("(")
    if start == -1:
        return []
    depth = 0
    args = []
    cur = []
    in_str = None
    esc = False
    for ch in call_str[start + 1:]:
        if esc:
            cur.append(ch)
            esc = False
            continue
        if in_str:
            cur.append(ch)
            if ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ("'", '"', BT):
            in_str = ch
            cur.append(ch)
        elif ch in ("(", "[", "{"):
            depth += 1
            cur.append(ch)
        elif ch in (")", "]", "}"):
            if depth == 0 and ch == ")":
                arg = "".join(cur).strip()
                if arg:
                    args.append(arg)
                return args
            depth = max(0, depth - 1)
            cur.append(ch)
        elif ch == "," and depth == 0:
            args.append("".join(cur).strip())
            cur = []
        else:
            cur.append(ch)
    return args

def local_ata_defaults(src_files: list[tuple[str, Path]]) -> set[str]:
    """Resolve explicit opt-in defaults in local helpers and relative imports.

    SPL itself defaults to false. Only follow named imports of a matching
    local declaration, including re-exports through barrels.
    """
    sources = {rel: path for rel, path in src_files if path.suffix in {".ts", ".tsx", ".js"}}
    helpers, imports, exports = set(), {}, {}
    declaration = re.compile(
        r"\bfunction\s+getAssociatedTokenAddress\s*\([^,]*,[^,]*,"
        r"\s*allowOwnerOffCurve\s*(?::\s*boolean\s*)?=\s*true\b"
    )
    # These address functions have no curve check on their seeds, so a local helper around them accepts PDA owners.
    pda_helper = re.compile(
        r"\bfunction\s+getAssociatedTokenAddress\s*\([^(){};]*\)\s*"
        r"(?::\s*[\w.<>]+\s*)?\{"
    )

    def accepts_pda(code):
        for match in pda_helper.finditer(code):
            end = closing_delimiter(code, match.end(), "{", "}")
            body = code[match.end():end]
            if (body.endswith("}") and body.count("{") + 1 == body.count("}")
                    and re.search(r"\b(?:findAssociatedTokenPda|getProgramDerivedAddress|findProgramAddress(?:Sync)?)\s*\(", body)
                    and not re.search(r"\bisOnCurve\b", body)):
                return True
        return False

    named = re.compile(r"""import\s*\{[^}]*\bgetAssociatedTokenAddress\s*(?:,[^}]*)?\}\s*from\s*["'](\.[^"']+)["']""")
    barrel = re.compile(r"""export\s*\*\s*from\s*["'](\.[^"']+)["']""")

    def resolve(rel, spec):
        base = os.path.normpath(os.path.join(os.path.dirname(rel), spec))
        # ES modules import ./spl.js although the source file is ./spl.ts.
        source = base.removesuffix(".js")
        for candidate in (base, source + ".ts", source + ".tsx", source + ".js", base + "/index.ts", base + "/index.js"):
            if candidate in sources:
                return candidate
        return None

    for rel, path in sources.items():
        text = path.read_text(encoding="utf-8", errors="ignore")
        if "getAssociatedTokenAddress" in text:
            code = mask_non_code(text)
            if declaration.search(code) or accepts_pda(code):
                helpers.add(rel)
            if match := named.search(text):
                imports[rel] = resolve(rel, match[1])
        if "export" in text:
            exports[rel] = {resolve(rel, spec) for spec in barrel.findall(text)}
    reaches = set(helpers)
    while more := {rel for rel, targets in exports.items() if rel not in reaches and targets & reaches}:
        reaches |= more
    return helpers | {rel for rel, target in imports.items() if target in reaches}


def audit_repo(item: tuple[str, str, str, str | None]) -> dict:
    # Each worker gets a clean checkout that is discarded after scoring.
    with tempfile.TemporaryDirectory(prefix="pq-audit-") as directory:
        root = Path(directory)
        result = score_checkout(item, root)
        result["source_check"] = verify_sources(extractor(), root, "scoreboard", result)
        verify_pins(result["repo"], root)
        return result

def split_lines(text: str) -> list[str]:
    """Split on LF/CRLF only, matching GitHub line anchors and Lean verification."""
    return text.replace("\r\n", "\n").split("\n")


_ASCII_WS = " \t\n\r"


def _parse_semver_part(part: str):
    if not (1 <= len(part) <= 18 and part.isascii() and part.isdigit()):
        return None
    return int(part)


def _parse_semver(token: str):
    """Parse a semver comparator version into (major, minor, patch, has_prerelease)."""
    if token.startswith(("v", "V")):
        token = token[1:]
    token = token.split("+", 1)[0]
    has_pre = "-" in token
    core = token.split("-", 1)[0]
    parts = core.split(".")
    if not (1 <= len(parts) <= 3) or any(not p for p in parts):
        return None
    major = _parse_semver_part(parts[0])
    if major is None:
        return None
    minor = patch = None
    if len(parts) >= 2 and parts[1] not in ("x", "X", "*"):
        minor = _parse_semver_part(parts[1])
        if minor is None:
            return None
    if len(parts) == 3 and parts[2] not in ("x", "X", "*"):
        parsed_patch = _parse_semver_part(parts[2])
        if parsed_patch is None:
            return None
        if minor is not None:
            patch = parsed_patch
    return major, minor, patch, has_pre


def _branch_comparators(branch: str):
    """Tokenize one `||` branch of an npm semver range into (operator, version) pairs."""
    s = branch.strip(_ASCII_WS)
    if not s:
        return None
    if s.startswith("npm:"):
        at = s.rfind("@")
        if at > 4:
            s = s[at + 1 :].strip(_ASCII_WS)
    elif s.startswith("workspace:"):
        s = s[len("workspace:") :].strip(_ASCII_WS)
    words = re.split(r"[ \t\n\r]+", s)
    if len(words) == 3 and words[1] == "-":
        return [(">=", words[0]), ("<=", words[2])]
    out = []
    i, n = 0, len(s)
    while i < n:
        while i < n and (s[i] in _ASCII_WS or s[i] == ","):
            i += 1
        if i >= n:
            break
        if s.startswith(("<=", ">="), i):
            op, i = s[i : i + 2], i + 2
        elif s[i] in "<>=^~":
            op, i = s[i], i + 1
        else:
            op = ""
        while i < n and s[i] in _ASCII_WS:
            i += 1
        start = i
        while i < n and s[i] not in _ASCII_WS and s[i] not in ",<>=^~":
            i += 1
        if i == start:
            return None
        out.append((op, s[start:i]))
    return out or None


def _comparator_bounds(op: str, parsed):
    """Return (low, high) bounds on (major, minor, patch, release_flag) for one comparator."""
    major, minor, patch, has_pre = parsed
    m0 = 0 if minor is None else minor
    p0 = 0 if patch is None else patch
    rel = 0 if has_pre else 1
    if op in ("", "="):
        if minor is None:
            return ((major, 0, 0, 1), True), ((major + 1, 0, 0, 0), False)
        if patch is None:
            return ((major, minor, 0, 1), True), ((major, minor + 1, 0, 0), False)
        ver = (major, minor, patch, rel)
        return (ver, True), (ver, True)
    if op == ">=":
        return ((major, m0, p0, rel), True), None
    if op == ">":
        if minor is None:
            return ((major + 1, 0, 0, 1), True), None
        if patch is None:
            return ((major, minor + 1, 0, 1), True), None
        return ((major, minor, patch, rel), False), None
    if op == "<":
        if minor is not None and patch is not None:
            return None, ((major, minor, patch, rel), False)
        return None, ((major, m0, p0, 0), False)
    if op == "<=":
        if minor is None:
            return None, ((major + 1, 0, 0, 0), False)
        if patch is None:
            return None, ((major, minor + 1, 0, 0), False)
        return None, ((major, minor, patch, rel), True)
    if op == "^":
        low = ((major, m0, p0, rel), True)
        if major > 0:
            high = ((major + 1, 0, 0, 0), False)
        elif minor is not None and minor > 0:
            high = ((0, minor + 1, 0, 0), False)
        elif patch is not None:
            high = ((0, 0, patch + 1, 0), False)
        elif minor is not None:
            high = ((0, 1, 0, 0), False)
        else:
            high = ((1, 0, 0, 0), False)
        return low, high
    # op == "~"
    low = ((major, m0, p0, rel), True)
    high = ((major + 1, 0, 0, 0), False) if minor is None else ((major, minor + 1, 0, 0), False)
    return low, high


def _intersect_bounds(low, high, c_low, c_high):
    if c_low is not None:
        if low is None or c_low[0] > low[0]:
            low = c_low
        elif c_low[0] == low[0]:
            low = (low[0], low[1] and c_low[1])
    if c_high is not None:
        if high is None or c_high[0] < high[0]:
            high = c_high
        elif c_high[0] == high[0]:
            high = (high[0], high[1] and c_high[1])
    return low, high


def _bounds_non_empty(low, high) -> bool:
    if low is None or high is None:
        return True
    if low[0] < high[0]:
        return True
    return low[0] == high[0] and low[1] and high[1]


def _branch_allows_web3(branch: str, target_major: int) -> bool:
    comparators = _branch_comparators(branch)
    if not comparators:
        return False
    parsed = []
    for op, raw_ver in comparators:
        ver = _parse_semver(raw_ver)
        if ver is None:
            return False
        parsed.append((op, ver))
    bounds = [_comparator_bounds(op, ver) for op, ver in parsed]
    if target_major >= 2 and not any(
        v[0] >= 2 or (c_low is not None and c_low[0][0] >= 2)
        for (_, v), (c_low, _) in zip(parsed, bounds)
    ):
        return False
    has_target_pre = any(v[0] == target_major and v[3] and op != "<" for op, v in parsed)
    low = ((target_major, 0, 0, 0 if has_target_pre else 1), True)
    high = None if target_major >= 2 else ((2, 0, 0, 0), False)
    for c_low, c_high in bounds:
        low, high = _intersect_bounds(low, high, c_low, c_high)
    return _bounds_non_empty(low, high)


def web3_allows_v2(version: str) -> bool:
    """Whether a @solana/web3.js semver range explicitly allows a 2.x or later release."""
    return "experimental" in version or any(
        _branch_allows_web3(branch, 2) for branch in version.split("||")
    )


def web3_allows_v1(version: str) -> bool:
    """Whether a @solana/web3.js semver range allows a 1.x release."""
    return version in ("*", "latest") or any(
        _branch_allows_web3(branch, 1) for branch in version.split("||")
    )


NON_CODE = re.compile(
    r"""//[^\n]*|/\*[\s\S]*?(?:\*/|\Z)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`"""
)
_RUST_CHAR = re.compile(
    r"""'(?:[^'\\\n\r\t]|\\(?:[nrt\\0'"]|x[0-9a-fA-F]{2}|u\{[0-9a-fA-F_]+\}))'"""
)
_NEGATIVE_CURVE = re.compile(
    r"!\s*(?:PublicKey\.)?isOnCurve\s*\(|"
    r"(?:PublicKey\.)?isOnCurve\s*\([^;{}]*\)\s*===?\s*false\b"
)
_REJECT_ACTION = re.compile(r"(?:\A|;)\s*(?:throw\b|return\s+false\b|(?:return\s+)?Err\s*\()")
_OPTIONAL_OWNER = re.compile(r"!\s*allowOwnerOffCurve\s*&&|&&\s*!\s*allowOwnerOffCurve\b")


def closing_delimiter(code, start, opening="(", closing=")"):
    """Starting after an opening delimiter, bound lookahead on malformed input."""
    depth = 1
    end = start
    while end < len(code) and depth and end - start < 2048:
        depth += (code[end] == opening) - (code[end] == closing)
        end += 1
    return end


def rejects_directly(body: str) -> bool:
    """Look for direct statements, skipping nested branches and callbacks."""
    if not body.startswith("{"):
        return bool(_REJECT_ACTION.match(body))
    start = 1
    for brace in re.compile(r"[{}]").finditer(body, 1):
        if brace.start() < start:
            continue
        if _REJECT_ACTION.search(body[start:brace.start()]):
            return True
        if brace[0] == "}":
            return False
        start = closing_delimiter(body, brace.end(), "{", "}")
    return False


_NON_CODE_START = re.compile(r"""//|/\*|["'`]""")
_STRING_BODY = {
    '"': re.compile(r'(?:\\.|[^"\\\n])*+'),
    "'": re.compile(r"(?:\\.|[^'\\\n])*+"),
    "`": re.compile(r"(?:\\.|[^`\\])*+"),
}


def non_code_spans(text: str, *, rust: bool = False):
    """Each comment and quoted text, as (start, end, opening mark).

    The same matches as NON_CODE (with single quotes restricted to Rust char literals
    when rust=True, so lifetimes like 'a and labels like 'outer: stay code).
    A quote that never closes is scanned once: the escaped quotes after it end at the
    same place, so trying each of them again would let one file stall the scan.
    """
    pos = 0
    unclosed = dict.fromkeys(_STRING_BODY, 0)
    while start := _NON_CODE_START.search(text, pos):
        at, mark = start.start(), start[0]
        pos = at + 1
        if mark == "//":
            stop = text.find("\n", at)
            stop = len(text) if stop < 0 else stop
        elif mark == "/*":
            stop = text.find("*/", at + 2) + 2
            stop = len(text) if stop < 2 else stop
        elif rust and mark == "'":
            match = _RUST_CHAR.match(text, at)
            if not match:
                continue
            stop = match.end()
        elif at < unclosed[mark]:
            continue
        else:
            stop = _STRING_BODY[mark].match(text, at + 1).end()
            if not text.startswith(mark, stop):
                unclosed[mark] = stop
                continue
            stop += 1
        yield at, stop, mark
        pos = stop


def mask_non_code(text: str, *, rust: bool = False) -> str:
    """Replace comments and quoted text with whitespace, keeping evidence line numbers."""
    result = []
    end = 0
    for at, stop, _ in non_code_spans(text, rust=rust):
        result += text[end:at], " " + "\n" * text.count("\n", at, stop)
        end = stop
    return "".join(result) + text[end:]


def without_comments(text: str, *, rust: bool = False) -> tuple[str, list[int]]:
    """The text with its comments cut out, and where each line of the original ends in it."""
    result, breaks = [], []
    end = size = 0

    def keep(part):
        nonlocal size
        result.append(part)
        breaks.extend(size + m.start() for m in re.finditer("\n", part))
        size += len(part)

    for at, stop, mark in non_code_spans(text, rust=rust):
        if mark not in ("//", "/*"):
            continue
        before = text[end:at].rstrip(" \t")
        # A comment on its own line takes the line with it.
        alone = before.endswith("\n") or not before and (not end or text[end - 1] == "\n")
        keep(before)
        end = stop
        if alone and (rest := re.compile(r"[ \t]*\n").match(text, stop)):
            end = rest.end()
        elif not text[stop : stop + 1].isspace():
            keep(" ")
        breaks.extend([size - 1] * text.count("\n", at, end))
    keep(text[end:])
    return "".join(result), breaks


_V1_CALL = re.compile(r"\b\w{0,40}PublicKey\.findProgramAddressSync\s*\(|\.\s*toBuffer\s*\(\s*\)")
_NON_KEY_RECEIVER = re.compile(
    r"(?:\bnew\s+BN\s*\([^()]*\)|\bsharp\s*\([^()]*\)(?:\s*\.\w+\s*\([^()]*\))*)\s*$"
)


# Kit also ships as separate packages, such as @solana/transactions. The packages listed here belong to web3.js v1 or to tooling.
_KIT_IMPORT = re.compile(
    r"""(?:\bfrom|\bimport|\b(?:require|import)\s*\()\s*['"](?:gill|@solana-program/[\w-]+|@solana/(?!web3\.js|spl-|wallet-|buffer-layout|pay\b|actions|eslint|prettier|tsconfig)[\w.-]+)(?:/[^'"\n]*)?['"]"""
)
_WEB3_IMPORT = re.compile(r"""(?:\bfrom|\bimport|\b(?:require|import)\s*\()\s*['"]@solana/web3\.js(?:/[^'"\n]*)?['"]""")


def imports_package(pattern, text):
    """Whether the code imports a package. A commented import does not count."""
    return bool(pattern.search(text) and pattern.search(without_comments(text)[0]))


def audit_literal_is_code(line, start, masked):
    """Only restore quoted import paths and algorithm names, never a trailing comment."""
    prefix = line[:start]
    if not re.search(r"\b(?:import|from|require|importKey|generateKey|sign|verify)\b", masked):
        return False
    return bool(re.search(r"""(?:\b(?:import|from)\s*|\brequire\s*\(\s*)['"](?:@noble/curves/)?$|(?:^|[.\s])$""", prefix)) and not any(
        m.start() <= start < m.end() and m[0].startswith(("//", "/*"))
        for m in NON_CODE.finditer(line)
    )


def has_legacy_sdk_call(code_lines, i, line=""):
    quoted = len(re.findall(r"\.\s*toBuffer\s*\(\s*['\"`]", line))
    for call in _V1_CALL.finditer(code_lines[i]):
        if "findProgramAddressSync" in call[0]:
            return True
        # Masking turns a quoted argument into a space. `tag.toBuffer('le')` is a big number, because a public key takes no argument.
        if call[0].endswith(" )") and quoted:
            quoted -= 1
            continue
        # Inspect the receiver of this call only. The same expression can
        # serialize a big number or an image as well as a public key.
        prefix = "\n".join([*code_lines[max(0, i - 6):i], code_lines[i][:call.start()]])
        if not _NON_KEY_RECEIVER.search(prefix[-1024:]):
            return True
    return False


def kit_config_lines(code):
    """Find Kit config writes in executable JS, including frozen V1 messages."""
    has_resource = "computeUnitLimit" in code or "priorityFeeLamports" in code
    if "setTransactionMessage" in code:
        # The dedicated lamport setter writes a V1 header directly. The
        # similarly named compute unit price setter also supports legacy/v0.
        for call in re.finditer(r"\bsetTransactionMessage(Config|PriorityFeeLamports)\s*\(", code):
            if call[1] == "Config" and not has_resource:
                continue
            if re.search(r"\bfunction\s+$", code[max(0, call.start() - 80):call.start()]):
                continue
            end = closing_delimiter(code, call.end())
            if code[end - 1] != ")" or re.match(r"\s*[:{]", code[end:end + 80]):
                continue
            args = count_top_level_args(code[call.start():end])
            if len(args) == 2 and not re.fullmatch(r"\{\s*\}|null|undefined", args[0]):
                yield code.count("\n", 0, call.start()) + 1
    if not has_resource or "feePayer" not in code or "instructions" not in code or "config" not in code:
        return
    # Older builders construct the V1 message directly. Require the fields
    # on that object, excluding nested instructions and adjacent options.
    for start in re.finditer(r"(?:\b(?:const|let)\s+\w+\s*=|\breturn\b|\bObject\.freeze\s*\()\s*\{", code):
        body = start.end()
        if not re.match(r"\s*version\s*:\s*1\s*,", code[body:body + 100]):
            continue
        end = closing_delimiter(code, body, "{", "}")
        if code[end - 1] != "}":
            continue
        fields = count_top_level_args("(" + code[body:end - 1] + ")")
        keys = {
            field.split(":", 1)[0].strip() for field in fields
            if not re.fullmatch(r"config\s*:\s*(?:\{\s*\}|null|undefined)", field)
        }
        if {"feePayer", "instructions", "config"} <= keys:
            yield code.count("\n", 0, start.start()) + 1


def off_curve_rejections(text: str, *, masked=False):
    """Require a negative curve test and a rejection in its own branch."""
    # Go pairing libraries name their point checks IsOnCurve too. Those have nothing to do with addresses.
    if "IsOnCurve" in text and ("PublicKey" in text or not _GO_PAIRING_CURVE.search(text)):  # Go
        code = text if masked else mask_non_code(text)
        yield from (code.count("\n", 0, m.start()) + 1 for m in _GO_OFF_CURVE.finditer(code))
    if "isOnCurve" not in text:
        return
    code = text if masked else mask_non_code(text)
    for branch in re.finditer(r"\bif\s*\(", code):
        end = closing_delimiter(code, branch.end())
        condition = code[branch.end():end - 1]
        if not _NEGATIVE_CURVE.search(condition):
            continue
        # A caller can explicitly opt in. Omitted or false arguments at
        # ATA call sites are checked separately, including SPL defaults.
        if _OPTIONAL_OWNER.search(condition) and "||" not in condition:
            continue
        body = code[end:end + 2048].lstrip()
        if rejects_directly(body):
            yield code.count("\n", 0, branch.start()) + 1


_RUST_TEST_BLOCK = re.compile(
    r"#\[\s*(?:cfg\s*\(\s*test\s*\)|test)\s*\]\s*(?:#\[[^\]]{1,300}\]\s*){0,9}"
    r"(?:pub(?:\([^)]{0,99}\))?\s+)?(?:mod\s+\w+|(?:async\s+)?fn\s+\w+[^;{}]{0,1000}|impl\b[^;{}]{0,1000})\s*\{"
)


# ML-DSA code that signs something other than transactions. We read each file at the commit named here.
OTHER_ML_DSA = {
    "tkhq/sdk": ("packages/api-key-stamper/", "packages/crypto/src/mldsa.ts"),  # API requests, f017cd6c
    "crossmint/crossmint-sdk": (  # Keys of device signers, 849a215a
        "packages/wallets/src/testing/device-signer-sandbox.ts",
        "packages/wallets/src/utils/device-signers/IframeDeviceSignerKeyStorage.ts",
        "packages/wallets/src/utils/device-signers/device-keys.ts",
        "packages/client/ui/react-native/android/src/main/java/com/crossmint/client/sdk/reactnativeui/DeviceSignerModule.kt",
    ),
}
# The Solana SDK crate for validator votes, also when another repository keeps a copy. Read at 939e8246.
_VOTE_CRATE = re.compile(r"(?:^|/)(?:solana-)?vote-interface(?:-\d[^/]*)?/")
_ML_DSA_NAME = re.compile(r"\b\w*(?:ml_?dsa|fips204|post_?quantum)\w*", re.I)
# SIMD-0772 names, in the spellings of Rust, web3.js and generated Kit clients.
_VOTE_KEY_NAME = re.compile(
    r"\b\w*(?:register_?ml_?dsa_?44_?pubkey|ml_?dsa_?44_?pubkey_?(?:address|registration)|ml_?dsa_?44_?pop(?-i:(?![a-z])))\w*", re.I
)
# A transaction signer needs these sizes too, so they are vote names only next to an import of that crate.
_VOTE_KEY_SIZE = re.compile(r"\bML_DSA_44_(?:PUBLIC_KEY|SIGNATURE)_SIZE\b")
_VOTE_IMPORT = re.compile(r"\bsolana_vote_interface\b")


def signs_other_data(repo, rel):
    """Whether we read this file and found that its ML-DSA code does not sign transactions."""
    return bool(_VOTE_CRATE.search(rel)) or rel.startswith(OTHER_ML_DSA.get(repo.lower(), ()))


def mask_other_ml_dsa(repo, rel, code):
    """Blank ML-DSA names that say nothing about signing transactions."""
    def blank(match):
        return "_" * len(match[0])

    if signs_other_data(repo, rel):
        return _ML_DSA_NAME.sub(blank, code)
    if _VOTE_IMPORT.search(code):
        code = _VOTE_KEY_SIZE.sub(blank, code)
    return _VOTE_KEY_NAME.sub(blank, code)


_BUDGET_ALIASES = [re.compile(p) for p in (
    r"\b(ComputeBudgetProgram|ComputeBudgetInstruction)\s+as\s+([A-Za-z$][\w$]*)",  # import { X as Y } or use X as Y
    r"\b(?:const|let|var)\s+(?=[^=;]{0,200}=\s*(?:\w+\s*\.\s*)?(ComputeBudgetProgram)[ \t]*(?:[;,]|\Z|\n(?!\s*[.?!(\[])))"
    r"([A-Za-z$][\w$]*)\s*(?::\s*typeof\s+[\w.]+\s*)?=",  # const Y = X
)]
_PARENTHESIZED_BUDGET = re.compile(r"(?<![\w$)\]])\([ \t]*((?:\w+\.)?ComputeBudgetProgram)[ \t]*\)(?=\s*[!?]?\.\s*set)")
_WRAPPED_BUDGET_CALL = re.compile(
    r"\b(ComputeBudgetProgram|ComputeBudgetInstruction)(\s*)[!?]?(\.|::)(\s*)(set\w+\s*\()"
)


_BUDGET_PROPERTY = re.compile(r"[{,]\s*ComputeBudgetProgram\s*:\s*([A-Za-z$][\w$]*)\s*(?=[,}=])")
_BRACKET = re.compile(r"[()\[\]{};]")
# { X: Y } = web3, { X: Y }: Web3 = web3, { X: Y }: { X: Api } = web3
_ASSIGNED = re.compile(r"\s*(?::[^=;(){}]*(?:\{(?:[^{}]|\{[^{}]{0,200}\}){0,400}\}[\s\[\]]*)?)?=(?![=>])|\s+of\b")
_FUNCTION_BODY = re.compile(r"\s*(?::\s*(?:\{(?:[^{}]|\{[^{}]{0,200}\}){0,400}\}|[^\s=;(){}])[^=;(){}]*)?(?:=>|\{)")  # ({ X: Y }) =>, f({ X: Y }: Web3) {


def is_destructured(code, at):
    """Whether { X: Y } around this position gives X a new name. An object with a property X looks the same inside."""
    depth = 0
    for m in _BRACKET.finditer(code, at, at + 4000):
        if m[0] in "([{":
            depth += 1
        elif depth and m[0] != ";":
            depth -= 1
        elif not depth:
            if m[0] == ";":
                return False
            if m[0] == ")":
                return bool(_FUNCTION_BODY.match(code, m.end()))
            if _ASSIGNED.match(code, m.end()):
                return True
            if not re.compile(r"\s*[,:)\]}]").match(code, m.end()):
                return False
    return False


# Other ways to build the same instructions: the Umi helpers from mpl-toolbox, the Rust helper from sanctum-solana-utils,
# and instruction data written by hand, where 2 sets the compute unit limit and 3 sets the price.
_UMI_BUDGET_CALL = re.compile(r"(?<![\w$.])(setComputeUnit(?:Price|Limit)\s*\()(?=\s*(?:(?:[\w$]{1,40}\.){0,4}umi\s*,|context\s*:\s*Pick\s*<))")
_RUST_BUDGET_HELPER = re.compile(r"\bComputeBudgetIxs::new\(|\bcompute_budget\((?=\s*[23]\s*,)")
_RUST_BUDGET_DATA = re.compile(r"\.push\((?=\s*SET_COMPUTE_UNIT_(?:LIMIT|PRICE)\b)")


def plain_budget_calls(code):
    """Write renamed and wrapped legacy compute budget calls in the usual form. Every line keeps its number."""
    code = _UMI_BUDGET_CALL.sub(r"ComputeBudgetProgram.\1", code)
    code = _RUST_BUDGET_HELPER.sub("ComputeBudgetInstruction::set_compute_unit_limit(", code)
    code = _RUST_BUDGET_DATA.sub(".push(ComputeBudgetInstruction::set_compute_unit_limit(), ", code)
    if "ComputeBudget" not in code:
        return code
    names = {m[2]: m[1] for pattern in _BUDGET_ALIASES for m in pattern.finditer(code)}
    names |= {m[1]: "ComputeBudgetProgram" for m in _BUDGET_PROPERTY.finditer(code) if is_destructured(code, m.end())}
    if names:
        code = re.sub(
            r"(?<![\w$.])([A-Za-z$][\w$]*)(?=\s*[!?]?(?:\.|::)\s*set)", lambda m: names.get(m[1], m[1]), code
        )
    code = _PARENTHESIZED_BUDGET.sub(r"\1", code)
    return _WRAPPED_BUDGET_CALL.sub(
        lambda m: m[1] + m[3] + m[5] + "\n" * (m[2] + m[4]).count("\n"), code
    )


# NewSetComputeUnitLimitInstruction(units), computebudget.SetComputeUnitLimit(units) or fees.SetComputeUnitLimit(tx, units).
# With one argument and another package it may only set an option.
_GO_BUDGET_CALL = re.compile(
    r"\b(?:\w+\.NewS(etComputeUnit(?:Limit|Price))Instruction(?:Builder)?|(?i:compute_?budget)\.S(etComputeUnit(?:Limit|Price)))\s*\("
    r"|\b\w+\.S(etComputeUnit(?:Limit|Price))\s*\((?=\s*&?[\w.]{1,80}\s*,)"
)
_GO_RPC_CALL = re.compile(
    r"\.(S(?:end(?:AndConfirm)?(?:Raw|Encoded)?Transaction|imulateBundle)|Get(?:Inflight)?BundleStatuses|GetSignatureStatuses"
    r"|IsBlockhashValid|ConfirmTransaction|EstimateComputeUnits?)(?:WithOpts)?\s*\("
)
_GO_FIELD = re.compile(r"\.(UnitsConsumed|LastValidBlockHeight)\b")
_GO_RETRY_OPTION = re.compile(r"\bMaxRetries\s*:\s*(?:&\s*|(nil)\b)?")
# A check on a mint says nothing about who may own a token account.
_GO_OFF_CURVE = re.compile(
    r"\bif\s+!\s*(?![^{}\n]{0,200}(?:[mM]int(?!\w*[aA]uthority)|[tT]oken(?!\w*[oO]wner)))[\w.]{1,200}\.IsOnCurve\s*\([^{}\n]{0,200}\{\s*"
    r"(?:return\s+false\b|return\b[^\n]{0,200}?[eE]rr|panic\s*\()"
)
_GO_PAIRING_CURVE = re.compile(r"bls12|bn254", re.I)
_GO_ED25519 = re.compile(
    r"\bed25519\.(?:Verify|Sign|GenerateKey|NewKeyFromSeed|PublicKey|PrivateKey|SignatureSize)\w*"
    r"|\bsolana\w*\.(?:SignatureLength|Ed25519ProgramID)\b"
    r"|(?:\bs|S)ig(?:nature)?s?(?:Array|Bytes)?\b[^\n]{0,30}\[64\]byte\b"
    r"|(?:\bs|S)ig(?:nature)?(?:Bytes)?\s*\)\s*(?:[!=]=|<|>)\s*64\b"
    r"|\b(?:\w*S|s)olana\w*SignatureLen(?:gth)?\s*=\s*64\b"
)
_GO_HEADER_CONFIG = re.compile(r"\bTransactionConfig\s*\.\s*With(?:ComputeUnitLimit|PriorityFee)\s*\(")
_GO_LEGACY_SIZE = re.compile(r"\b(\w{0,40}[lL]egacy\w{0,40})[ \t]*(?:[ \t]\w{1,20}[ \t]*)?=[ \t]*1232\b")
_GO_SIZE_SWITCH = re.compile(r"\b(\w{1,60})[ \t]*:=[ \t]*(\w{1,80})\s+if\s+(?!!)[^{};\n]{0,100}?V1[^{};\n]{0,100}\{\s*\1\s*=\s*[\w.]{0,80}?V1\w{0,80}\s*\}")
_GO_SIGNATURE_SIZE = re.compile(r"\b64\b|Signature(?:Length|Size)\b")


def go_size_switch(code, package):
    """The name and offset of a legacy limit that every use replaces for V1 transactions.

    Files in one folder share their constants, so none of the others may use it either. Any package can use an
    exported name, so those are never exempt.
    """
    limit = _GO_LEGACY_SIZE.search(_DIGIT_GROUPS.sub("", code))
    switches = [m for m in _GO_SIZE_SWITCH.finditer(code) if limit and m[2] == limit[1]]
    # The definition and each switch name the limit once. Any other use could be a cap for every version.
    if not switches or limit[1][0].isupper():
        return None
    name = re.compile(rf"\b{limit[1]}\b")
    if len(name.findall(code)) != 1 + len(switches):
        return None
    if any(name.search(mask_non_code(path.read_text(encoding="utf-8"))) for path in package):
        return None
    return limit[1], switches[0].start()


def go_calls(code):
    """Write Go calls the way the TypeScript SDK spells them, so that one set of rules covers both.

    Only calls through a package or value count. A definition has no dot before its name. Lines keep their number.
    """
    def lower(match):
        name = match[1][0].lower() + match[1][1:]
        return "." + name + "(" + "\n" * match[0].count("\n") if match[0].endswith("(") else "." + name

    # The matchers skip definitions that start with "function".
    code = re.sub(r"\bfunc\s+(?:\([^()\n]*\)\s*)?(?=[a-z])", lambda m: "\n" * m[0].count("\n") + "function ", code)
    code = _GO_BUDGET_CALL.sub(
        lambda m: f"ComputeBudgetProgram.s{m[1] or m[2] or m[3]}(" + "\n" * m[0].count("\n"), code
    )
    code = _GO_FIELD.sub(lower, _GO_RPC_CALL.sub(lower, code))
    return _GO_RETRY_OPTION.sub(lambda m: "maxRetries: " + ("null" if m[1] else "") + "\n" * m[0].count("\n"), code)


_CSHARP_BUDGET_CALL = re.compile(
    r"\bComputeBudgetProgram\.S(etComputeUnit(?:Limit|Price))\s*\("
)
_CSHARP_RPC_CALL = re.compile(
    r"\.(S(?:end(?:AndConfirm)?(?:Raw|Encoded|Versioned)?Transaction|imulateBundle)|Get(?:Inflight)?BundleStatuses|GetSignatureStatuses"
    r"|IsBlock[hH]ashValid|ConfirmTransaction|EstimateComputeUnits?)(?:Async)?\s*\("
)
_CSHARP_FIELD = re.compile(r"\.(UnitsConsumed|LastValidBlockHeight)\b")
_CSHARP_RETRY_OPTION = re.compile(r"\bMaxRetries\s*[:=]\s*(null\b)?")


def csharp_calls(code):
    """Write C# PascalCase calls the way the TypeScript SDK spells them, keeping line numbers."""
    def lower(match):
        name = match[1][0].lower() + match[1][1:]
        if name == "isBlockHashValid":
            name = "isBlockhashValid"
        return "." + name + "(" + "\n" * match[0].count("\n") if match[0].endswith("(") else "." + name

    code = _CSHARP_BUDGET_CALL.sub(
        lambda m: f"ComputeBudgetProgram.s{m[1]}(" + "\n" * m[0].count("\n"), code
    )
    code = _CSHARP_FIELD.sub(lower, _CSHARP_RPC_CALL.sub(lower, code))
    return _CSHARP_RETRY_OPTION.sub(lambda m: "maxRetries: " + ("null" if m[1] else "") + "\n" * m[0].count("\n"), code)


def prepare_code(repo, rel, code):
    """The last step before matching. The Lean scan reads the same result."""
    lower = rel.lower()
    if lower.endswith(".go"):
        code = go_calls(code)
    elif lower.endswith(".cs"):
        code = csharp_calls(code)
    return plain_budget_calls(mask_other_ml_dsa(repo, rel, code))


_V2_SETTER = re.compile(
    r"(?:\b([\w$]+)|[)\]!?])\s*\.\s*(set(?:PriorityFeeLamports|ComputeUnitLimit|LoadedAccountsDataSizeLimit|HeapSize))\s*(?:\?\.\s*)?\("
)


def web3_v2_config_lines(code):
    """Lines that set a limit on a web3.js TransactionV2. The legacy compute budget program shares some method names."""
    if not re.search(r"\bTransactionV2\b", code):
        return set()
    code = plain_budget_calls(code)
    return {code.count("\n", 0, m.start(2)) + 1 for m in _V2_SETTER.finditer(code) if m[1] != "ComputeBudgetProgram"}


def mask_rust_test_blocks(code):
    items = [item for item in _RUST_TEST_BLOCK.finditer(code)]
    if not items:
        return code
    closes, opened = {}, []
    for brace in re.finditer(r"[{}]", code):
        if brace[0] == "{":
            opened.append(brace.start())
        elif opened:
            closes[opened.pop()] = brace.end()
    result = []
    end = 0
    for item in items:
        close = closes.get(item.end() - 1)
        if item.start() < end or close is None:
            continue
        result += code[end : item.start()], "\n" * code.count("\n", item.start(), close)
        end = close
    return "".join(result) + code[end:]


# Only exempt a legacy declaration if the crate uses it exclusively as the
# fallback in a version switch. Other uses may still reject large transactions.
_RUST_LEGACY_LIMIT = re.compile(r"\bconst\s+MAX_TRANSACTION_SIZE\s*:\s*usize\s*=\s*1232\s*;")
_RUST_SIZE_SWITCH = re.compile(
    r"\bmatch\s+[^{};]+\{\s*(?P<version>VersionedMessage::V1)\s*\(\s*_\s*\)\s*=>\s*"
    r"(?:solana_message::)?v1::MAX_TRANSACTION_SIZE\s*,\s*"
    r"_\s*=>\s*MAX_TRANSACTION_SIZE\s*,?\s*\}"
)


def rust_source_root(rel):
    path = Path(rel)
    return next((p for p in path.parents if p.name == "src"), path.parent)


def has_other_size_use(code):
    """Treat unknown uses anywhere in the workspace as potential enforcement."""
    remaining = _RUST_SIZE_SWITCH.sub("", _RUST_LEGACY_LIMIT.sub("", code))
    # An aliased import can hide a use under a different name.
    if re.search(r"\bMAX_TRANSACTION_SIZE\s+as\s+\w+", remaining):
        return True
    remaining = re.sub(r"\buse\s+[^;]+;|\bv1::MAX_TRANSACTION_SIZE\b", "", remaining)
    return bool(re.search(r"\bMAX_TRANSACTION_SIZE\b", remaining))


_OFFCHAIN_LIMIT = re.compile(r"\bconst\s+MAX_HARDWARE_WALLET_SIGNABLE_MESSAGE_BYTES\s*=\s*1232\s*;")
_OTHER_CURVE = re.compile(
    r"secp256|\bp-?256\b|webauthn|recovery_?id|\brecid\b|ecrecover|(?<![a-z])evm|(?-i:Evm|(?<![A-Z])EVM)|ethereum", re.I
)
_OTHER_SCHEME = re.compile(r"(?<![a-z])bls|schnorr", re.I)
_GENERATED = re.compile(r"auto-?generated|@generated", re.I)
# A name for one signature or a list of them. `signer` and `signing_key` are something else.
_SIGNATURE_NAME = r"\b(?:\w{0,40}_)?(?:[sS]ig|\w{0,40}[sS]ignature)s?(?:_?[bB]ytes|_?[aA]rray)?\b"
_RUST_SIGNATURE = re.compile(
    # A 64-byte return value belongs to the function, not to its signature argument.
    rf"{_SIGNATURE_NAME}(?![^\n;,{{}}\[(]{{0,30}}\)\s*->)[^\n;,{{}}]{{0,30}}(?:\[u8;\s*64\]|\bArray<u8,\s*64>)"
    rf"|\[u8;\s*64\][^\n;,{{}}]{{0,30}}{_SIGNATURE_NAME}"
    rf"|{_SIGNATURE_NAME}\.len\(\)\s*(?:[!=]=|<|>)\s*64\b"
    r"|\bed25519::PROGRAM_ID\b"
)
# 1,232 bytes take 1,644 characters in base64.
_BASE64_CAP = re.compile(
    r"\b(?!\w{0,40}legacy)(?=\w{0,40}(?:max|size|limit|len|bytes|chars))"
    r"\w{0,40}(?:base64|b64|encoded|(?<!c)tx|transaction|packet)\w{0,40}\s*(?::\s*\w+\s*)?=\s*1644\b"
    r"|\b(?!\w{0,40}legacy)\w{0,40}(?:base64|b64|encoded|(?<!c)tx|transaction)\w{0,40}\.(?:length|len\(\))\s*[<>]=?\s*1644\b",
    re.I,
)
_RUST_V1_CONFIG = re.compile(r"\bv1::(?:\{[^{};]*?)?(?<!\w)(?P<config>TransactionConfig)\b")
_DIGIT_GROUPS = re.compile(r"(?<=\d)_(?=\d{3}\b)")
_RUST_OFFCHAIN_FN = re.compile(r"\bfn\s+\w*off_?chain\w*[^{};]*\{")


def offchain_function_lines(code: str) -> set[int]:
    """Lines of Rust functions about off-chain messages. Their 1,232-byte format limit is not a transaction cap."""
    found = set()
    for match in _RUST_OFFCHAIN_FN.finditer(code):
        end = closing_delimiter(code, match.end(), "{", "}")
        found.update(range(code.count("\n", 0, match.start()) + 1, code.count("\n", 0, end) + 2))
    return found


_JS_LEGACY_LIMIT = re.compile(r"\bexport\s+const\s+LEGACY_TRANSACTION_SIZE_LIMIT\s*=\s*1232\s*;")
_JS_VERSION_LIMIT = re.compile(r"\bexport\s+const\s+V1_TRANSACTION_SIZE_LIMIT\s*=\s*(4096|8192)\s*;")
_JS_SIZE_SWITCH = re.compile(
    r"function getTransactionSizeLimit\(transaction: Transaction\): number \{ "
    r"const VERSION_FLAG_MASK = 0b10000000; const VERSION_NUMBER_MASK = 0b01111111; "
    r"const firstByte = transaction\.messageBytes\[0\]; "
    r"(?:const isVersionOne = \(firstByte & VERSION_FLAG_MASK\) !== 0 && "
    r"\(firstByte & VERSION_NUMBER_MASK\) === 1; return isVersionOne"
    r"|const version = firstByte & VERSION_NUMBER_MASK; "
    r"const usesV1SizeLimit = \(firstByte & VERSION_FLAG_MASK\) !== 0 && "
    r"\(version === 1 \|\| (?P<v2>version === 2)\); return usesV1SizeLimit)"
    r" \? V1_TRANSACTION_SIZE_LIMIT : LEGACY_TRANSACTION_SIZE_LIMIT; \}"
)
_JS_MESSAGE_SWITCH = re.compile(
    r"return transactionMessage\.version === 1(?: \|\| (?P<v2>transactionMessage\.version === 2))? "
    r"\? V1_TRANSACTION_SIZE_LIMIT : LEGACY_TRANSACTION_SIZE_LIMIT;"
)

# The same choice as a switch. An unknown version must throw, so no default reaches the legacy cap.
_JS_VERSION_CASES = (
    r"switch \(version\) \{ case : case 0: return LEGACY_TRANSACTION_SIZE_LIMIT; "
    r"case 1: (?P<v2>case 2: )?return V1_TRANSACTION_SIZE_LIMIT; default: throw [^}]*\}\); \}"
)
_JS_SIZE_CASES = re.compile(
    r"function getTransactionSizeLimit\(transaction: Transaction\): number \{ "
    r"const version = getTransactionVersionDecoder\(\)\.decode\(transaction\.messageBytes\); "
    + _JS_VERSION_CASES + r" \}"
)
_JS_MESSAGE_CASES = re.compile(r"const \{ version \} = transactionMessage; " + _JS_VERSION_CASES)


def js_size_use(code):
    """Recognize the two version selectors, leaving aliases and unguarded uses visible."""
    compact = " ".join(code.split())
    remaining = _JS_LEGACY_LIMIT.sub("", compact)
    remaining = remaining.replace("import { LEGACY_TRANSACTION_SIZE_LIMIT, V1_TRANSACTION_SIZE_LIMIT } from ;", "")
    selector = _JS_SIZE_SWITCH.search(remaining) or _JS_SIZE_CASES.search(remaining)
    if selector and "getTransactionSizeLimit(transaction)" in remaining:
        remaining = remaining.replace(selector[0], "", 1)
    else:
        selector = None
    message = _JS_MESSAGE_SWITCH.search(remaining) or _JS_MESSAGE_CASES.search(remaining)
    if message:
        remaining = remaining.replace(message[0], "", 1)
    return selector, message, "LEGACY_TRANSACTION_SIZE_LIMIT" in remaining


_JS_CONST_1232 = re.compile(r"\bconst\s+(\w+)\s*=\s*1232\s*;")
_JS_CONST_NEW = re.compile(r"\bconst\s+(\w+)\s*=\s*(4096|8192)\s*;")
_JS_TERNARY = re.compile(r"\bversion\s*===\s*1\s*\?\s*(\w+)\s*:\s*(\w+)\b")


def js_version_selectors(src_files, full_name, sha):
    """Map each 1,232-byte constant used only as the fallback of a version switch to (evidence, 8,192-byte path)."""
    sources = {}
    for rel, path in src_files:
        if path.suffix.lower() in {".ts", ".tsx", ".js", ".mjs", ".cjs"}:
            text = path.read_text(encoding="utf-8", errors="ignore")
            if "version" in text or "1232" in text or "1_232" in text or "4096" in text or "4_096" in text:
                sources[rel] = (text.split("\n"), _DIGIT_GROUPS.sub("", mask_non_code(text)))
    legacy = {m[1] for _, code in sources.values() for m in _JS_CONST_1232.finditer(code)}
    newer = {m[1]: m[2] for _, code in sources.values() for m in _JS_CONST_NEW.finditer(code)}
    found = {}
    for rel, (lines, code) in sources.items():
        for m in _JS_TERNARY.finditer(code):
            if m[1] in newer and m[2] in legacy:
                lno = code.count("\n", 0, m.start(1)) + 1
                found[m[2]] = (make_evidence(full_name, sha, rel, lno, lines[lno - 1]), newer[m[1]] == "8192")
    for name in list(found):
        for rel, path in src_files:
            if path.suffix.lower() not in {".ts", ".tsx", ".js", ".mjs", ".cjs"}:
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            if name not in text:
                continue
            rest = _DIGIT_GROUPS.sub("", mask_non_code(text))
            rest = re.sub(r"\b(?:import|export)\s*(?:type\s*)?\{[^}]*\}", "", _JS_TERNARY.sub("", _JS_CONST_1232.sub("", rest)))
            if re.search(rf"\b{name}\b", rest):
                del found[name]
                break
    return found


# A limit written out as 4,096 bytes, or as the 5,464 characters they take in base64. V1 and V2 share one maximum,
# and SIMD-0742 raises it from 4,096 to 8,192. A limit imported from the SDK rises with the SDK, so only written-out
# numbers count.
_OLD_V1_SIZE = r"4_?096|5_?464|4 ?\* ?1024|0x1000|1 ?<< ?12"
_V2_SIZE = r"8_?192|10_?924|8 ?\* ?1024|0x2000|1 ?<< ?13"
_SIZE_CONST = re.compile(
    r"(?:#[ \t]*define[ \t]+(\w+)[ \t]+|\b(?!(?:const|let|var|static|mut|final|val|int|long|uint|ushort|short|byte|readonly)\b)([A-Za-z_]\w*)[ \t]*"
    r"(?:(?::\s*\w+\s*|[ \t]\w+[ \t]*)?:?=|:)\s*)"
    rf"\(?(?:({_OLD_V1_SIZE})|({_V2_SIZE}))(?:_?[ui](?:size|\d+)|n|[uU]?[lL]*)\b\)?+(?![ \t]*(?:[*/+.<-]|(?!as\b)\w))"
)
# The same numbers without a name: `tx.length > 4096`, or a table such as `V1_LIMITS = { bytes: 4096 }`.
_INLINE_SIZE = re.compile(
    rf"(?:\blen\(\s*(?P<go>\w{{1,80}})\s*\)|\b(?P<side>[A-Za-z_][\w.]{{0,80}})(?:\(\))?)(?P<gap>\s{{1,9}})?[<>]=?\s*(?:(?:{_OLD_V1_SIZE})|(?P<v2>{_V2_SIZE}))\b"
    r"(?![ \t]*[*/+.<-])(?(gap)|(?!\s*[,>]))"  # `Bytes<4096>` is a type argument.
)
_V1_TABLE = re.compile(
    r"\b\w{0,60}V1_(?:\w{1,40}_)?LIMITS?\w{0,40}\s*(?::\s*\w+\s*)?=\s*\{(?=[^{}]{0,300}\b(?:signatures|signers|instructions)\b)"
    rf"[^{{}}]{{0,300}}?\b(?:bytes|size|max_?bytes|max_?size)\s*:\s*(?:{_OLD_V1_SIZE})\b", re.I
)
# The V2 maximum from the SDK, in a table of transaction limits or in a choice by version.
_V2_LIMIT = re.compile(
    r"\bv2::(?:\{[^{}]{0,300}?)?\w{0,60}TRANSACTION_SIZE\b"
    rf"|\b(?i:\w{{0,60}}(?:tx|transaction)\w{{0,60}}\s*=\s*\{{[^{{}}]{{0,300}}?\bv2\s*:\s*(?:{_V2_SIZE}))\b"
)
_V2_NAME = re.compile(r"\b(?=\w*[vV]2)[A-Za-z_]\w*")
_NAME_WORDS = re.compile(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+")
_NOT_A_LIMIT = set(
    "chunk capacity unit window buffer queue instruction account accounts log logs return heap batch compress min page count channel map set ring mempool dedup broadcast".split()
)
_OTHER_SIZE = set("store read stream header headers estimate recv receive history cache pool hash hashes socket".split())
# Words in a name that says nothing beyond "the size of a transaction". `txHashes` and `tx_cache` say more.
_PLAIN_SIZE_WORDS = set(
    "v 1 2 max maximum limit size bytes byte len length mtu tx txn transaction packet data wire raw serialized signed"
    " unsigned encoded message payload quic base 64 self this".split()
)
_SOURCE_FAMILIES = (
    {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"}, {".c", ".h"}, {".rs"}, {".go"}, {".cs"}, {".java", ".kt"},
)


def words_of(name):
    return {word.lower() for word in _NAME_WORDS.findall(name)}


def names_transaction_size(name):
    words = words_of(name)
    return (
        not words & _NOT_A_LIMIT
        and bool(words & {"size", "bytes", "len", "length", "mtu"})
        and bool(
            words & {"tx", "txn", "transaction", "packet", "payload", "wire"}
            or {"base", "64"} <= words
            or {"v", "1", "message"} <= words
            or {"v", "1", "serialized"} <= words
        )
    )


def names_version(name, version):
    words = [word.lower() for word in _NAME_WORDS.findall(name)]
    return any(pair in (("v", version), ("txv", version)) for pair in zip(words, words[1:]))


def names_v2_size(name):
    return names_version(name, "2")


def names_only_transaction_size(name):
    return names_transaction_size(name) and words_of(name) <= _PLAIN_SIZE_WORDS


def size_constants(code):
    for m in _SIZE_CONST.finditer(code):
        # `big ? txBytes : 4096` is a choice, not a field called txBytes.
        if "=" in m[0] or m[1] or not code[max(0, m.start() - 20) : m.start()].rstrip().endswith("?"):
            yield m


def inline_sizes(code, rust=False):
    """Comparisons of a transaction's size with a bare number, as (offset, whether it is the V2 size)."""
    for m in _INLINE_SIZE.finditer(code):
        side = f"len_{m['go']}" if m["go"] else m["side"]
        if "payload" in side.lower() or not names_only_transaction_size(side):
            continue
        # In Rust, `tx` is often the sending half of a channel, whose length counts messages.
        if rust and not re.search(r"bytes|data|wire|raw|serialized|encoded|packet|size", side, re.I):
            continue
        yield m.start(), bool(m["v2"])


_VERSION_SWITCH = re.compile(r"\b(?:switch|match)\b([^{}]{1,120})\{")
_SWITCH_LABEL = re.compile(
    r"\bcase\b(?P<case>[^:{}\n]{1,120}):(?!:)|\b(?P<default>default)\s*:"
    r"|(?P<arm>(?:[^\n,{}=]|(?<=\|)\n|(?<!\|)\n(?=[ \t]{0,60}\|)|(?<=\w )\{[^{}\n;]{0,60}\}){1,120})=>"
)
_LARGER_VALUE = rf"(?:\w{{0,20}}\(\s*)?(?:{_V2_SIZE})(?:n|_?usize|_?u\d\d)?\b(?![ \t]*[*/+.<-])"
_SWITCH_VALUE = re.compile(rf"(?:\breturn\s+|\b(?P<name>[A-Za-z_]\w*)\s*:?=\s*){_LARGER_VALUE}")
_ARM_VALUE = re.compile(rf"\s*(?:\{{\s*)?{_LARGER_VALUE}")
# Every space belongs to one token here. Comments become long runs of spaces, which must not be tried in many ways.
_VERSION_CHECK = re.compile(
    r"(?<![\w.:])(?P<subject>[\w.:]{1,80}(?:\([\w.]{0,40}\))?)\s*(?:={2,3}|>=)\s*(?P<version>\w{1,60}(?:(?:\.|::)\w{1,60}){0,4})\s*"
    r"(?:\?\s*(?P<first>[\w.]{1,60}\s*:\s*)?|:\s*return\s+|(?:\)\s*)?(?:\{\s*)?(?:return\b\s*)?)" + _LARGER_VALUE
)
_VERSION_TABLE = re.compile(
    r"\b(?!(?:const|let|var|static|final|export)\b)(?P<name>\w{1,60})\b(?P<type>[ \t]*:[^={};\n]{0,60})?[ \t]*:?=\s*"
    rf"(?:(?:map\[\w+\]\w+)?\{{[^{{}}]{{0,300}}?(?<![\w.])2\s*:|new Map\b[^={{}};\n(]{{0,60}}\(\[[^{{}};]{{0,300}}?\[\s*2\s*,)\s*{_LARGER_VALUE}"
)
_ASSIGNED_TO = re.compile(r"\b(\w{1,60})[ \t]*(?::[^={};\n]{0,60})?:?=\s*$|\b(?:fn|func|function)\s+(\w{1,60})[^{};]{0,160}\{\s*(?:return\s*)?$")
_TRANSACTION_WORDS = {"tx", "txn", "txv", "vtx", "transaction", "message", "msg", "versioned"}
# Words that say nothing about what has the version.
_PLAIN_VERSION_WORDS = set("version ver number some ok self this get as usize parse int to string trunc decoded compiled parsed signed wire".split())
_SIZE_WORDS = set("max maximum size sizes limit limits byte bytes len length lengths by per for".split())
_STATEMENT_START = re.compile(r"[;}]|\n[ \t]*(?=(?:const|let|var|export|pub|fn|func|function|static|type|async)\b)")


def is_transaction_version(text, ignored=frozenset()):
    """Whether this can be the version of a transaction. A plain `version` can. `apiVersion` and `lookupTable.version` cannot."""
    words = words_of(text) - ignored
    return bool(words & _TRANSACTION_WORDS) or all(len(word) == 1 or word.isdigit() or word in _PLAIN_VERSION_WORDS for word in words)


def is_version(label, number):
    """Whether one of the values in a switch label is this version, as a number or as a name such as `TxVersion::V2`."""
    for value in re.split(r"[|,]", label.partition(" if ")[0]):
        value = value.strip()
        if re.fullmatch(rf"(?:[\w.:]+\()?{number}(?:n|_?[ui]\d+)?\)?", value):
            return True
        name = re.match(r"(?:\w+(?:::|\.))*(\w+)", value)
        if name and re.search(rf"(?:^|_|[a-z]|TX)(?:V|v|Version_?|VERSION_){number}$", name[1]):
            return True
    return False


def sets_a_limit(code, at, version):
    """Whether the size chosen here can be a limit. `heapSize` and `pageSize` are other sizes."""
    before = code[max(0, at - 260) : at]
    target = _ASSIGNED_TO.search(before)
    if target and not is_limit_target(target[1] or target[2]):
        return False
    if words_of(version) & _TRANSACTION_WORDS:
        return True
    # The name can also stand further ahead, as in `heapSize: Math.max(version === 2 ? 8192 : 4096, x)` or the head of a method.
    starts = [m.end() for m in _STATEMENT_START.finditer(before)]
    return all(is_limit_target(name) or not words_of(name) & _SIZE_WORDS for name in re.findall(r"[A-Za-z_]\w*", before[starts[-1] if starts else 0 :]))


def switches_to_larger_limit(code):
    """Whether the code picks a limit of 8,192 bytes for version 2 of a transaction."""
    # A real file has a few such switches. The limit keeps thousands of nested ones from stalling the scan.
    for switch in itertools.islice(_VERSION_SWITCH.finditer(code), 300):
        subject = switch[1]
        numbered = "version" in subject.lower()
        body = code[switch.end() : closing_delimiter(code, switch.end(), "{", "}")]
        if not re.search(_LARGER_VALUE, body):
            continue
        labels = list(_SWITCH_LABEL.finditer(body))
        texts = [label["case"] or label["arm"] or "" for label in labels]
        if not sets_a_limit(code, switch.start(), " ".join([subject, *texts])):
            continue
        # The default covers version 2 only when no label does.
        by_default = numbered and is_transaction_version(subject) and not any(is_version(text, 2) for text in texts)
        selected = False
        for label, text, following in itertools.zip_longest(labels, texts, labels[1:]):
            if label["default"] or text.strip() == "_":
                selected |= by_default
            elif is_version(text, 2) and is_transaction_version(f"{subject} {text}"):
                # A bare number is a version only when the code switches on one.
                selected |= numbered or not re.fullmatch(r"[\W\d]*(?:\w+\()?[\d\W]*", text) or "version" in text.lower()
            value = body[label.end() : following.start() if following else len(body)]
            if selected and (label["arm"] and _ARM_VALUE.match(value) or any(is_limit_target(m["name"]) for m in _SWITCH_VALUE.finditer(value))):
                return True
            # An empty case falls through to the next one.
            selected = selected and not value.strip()
    return any(
        "version" in m["subject"].lower()
        and is_transaction_version(f"{m['subject']} {m['version']}")
        # In `version === 1 ? 4096 : 8192` the larger size is for the versions after 1.
        and (is_version(m["version"], 1) and ">=" not in m[0] if m["first"] else is_version(m["version"], 2))
        and sets_a_limit(code, m.start(), f"{m['subject']} {m['version']}")
        for m in _VERSION_CHECK.finditer(code)
    ) or any(
        is_limit_target(m["name"])
        and (
            names_transaction_size(re.sub(r"_?map$", "", m["name"], flags=re.I))
            or "version" in m["name"].lower() and is_transaction_version(m["name"], _SIZE_WORDS)
            or "version" in (m["type"] or "").lower() and bool(words_of(m["type"]) & _TRANSACTION_WORDS)
        )
        for m in _VERSION_TABLE.finditer(code)
    )


def is_limit_target(name):
    return not name or not words_of(name) & ((_NOT_A_LIMIT | _OTHER_SIZE | {"page", "block", "pages"}) - {"map", "set"})


def has_v2_limit(code):
    """A size limit whose name says that it is for V2 transactions or for the raise in SIMD-0742."""
    return (
        bool(_V2_LIMIT.search(code))
        or bool(_LARGER_SIZE.search(code)) and switches_to_larger_limit(code)
        or any(names_v2_size(name) and names_only_transaction_size(name) and "payload" not in name.lower() for name in _V2_NAME.findall(code))
        or any(
            m[4] and is_v2_limit_name(name, "=" in m[0])
            for m in size_constants(code)
            for name in [m[1] or m[2]]
        )
    )


def is_v2_limit_name(name, assigned=True):
    if names_transaction_size(name) and not words_of(name) & _OTHER_SIZE:
        return names_v2_size(name) or "0742" in name
    return names_v2_size(name) and assigned and bool(re.search("max|limit", name, re.I))


def larger_limits(code, rust=False):
    """Names of the limits of 8,192 bytes that may not say which transactions they are for. A bare number has no name."""
    names = {name for m in size_constants(code) if m[4] and names_transaction_size(name := m[1] or m[2]) and not words_of(name) & _OTHER_SIZE}
    return names | {None} if any(is_v2 for _, is_v2 in inline_sizes(code, rust)) else names


# The default has to belong to the name: no comma, brace or second assignment may stand between them.
# A value goes on to the next line only around an operator, and `parseInt(x, 10)` may hold a comma.
_DEFAULT_MARK = r"(?P<op>\?\?|\|\||(?<!:):(?!:)|\bunwrap_or\s?\(|\b[fF]lags?(?:\(\))?\.\w{1,30}\([^\n]{0,80}?,|\b\w{0,30}[eE]nv\w{0,30}\(\s{0,40}[\"'][^\"'\n]{0,80}[\"'],)"
_DEFAULT_SIZE = rf"\s{{0,40}}[\"']?(?:(?:{_OLD_V1_SIZE})|(?P<v2>{_V2_SIZE}))\b"
_SIZE_DEFAULT = re.compile(rf"(?:(?:\?\?|\|\|)=|{_DEFAULT_MARK}){_DEFAULT_SIZE}")
_SETTING_NAME = re.compile(r"\b(?=\w{0,100}(?i:size|bytes|len|mtu))(?=\w{0,100}(?i:tx|transaction|packet|payload|wire|64|message))[A-Za-z_]\w{3,}")
_SETTING = re.compile(
    r"([A-Za-z_]\w{3,})\s{0,9}(?::\s{0,9}\w+(?:\s?\|\s?\w+){0,3}\s{0,9})?(?:(?P<assign>\?\?|\|\|)=|(?::?=|:)\s{0,40}"
    r"(?P<value>(?:[^;,{}=\n]|,\s{0,40}1[06]\s{0,40}\)|\n(?:(?<=[(.?|&:]\n)|(?<![(.?|&:]\n)(?=\s{0,80}[.?|&:)]))){0,300}?)"
    rf"{_DEFAULT_MARK}){_DEFAULT_SIZE}[\"']?(?![ \t]*[*/+.<-])"
)


def settings(text):
    """Matches of _SETTING. It is slow on long lists of fields, so it only runs on names shortly before a default."""
    defaults = [m.end() for m in _SIZE_DEFAULT.finditer(text)]
    end = 0
    for name in _SETTING_NAME.finditer(text) if defaults else ():
        following = bisect.bisect_right(defaults, name.end())
        if name.start() < end or following == len(defaults) or defaults[following] - name.end() > 900:
            continue
        if m := _SETTING.match(text, name.start()):
            end = m.end()
            yield m


_ARGUMENT_DEFAULT = re.compile(
    rf"#\[\w+\([^\]]{{0,400}}?\bdefault_value(?:_t)?\s*=\s*\"?(?:(?:{_OLD_V1_SIZE})|(?P<v2>{_V2_SIZE}))\b[^\]]{{0,400}}\]\s*"
    r"(?:#\[[^\]]{0,300}\]\s*){0,9}(?:pub(?:\(\w+\))?\s+)?(?P<name>\w+)\s*:"
)


def setting_defaults(text, code_lines, *, rust: bool = False):
    """Transaction size settings whose default is written in the code, as (name, line number, whether it is the V2 size).

    The default is often a string, which the mask blanks, so this reads the original text and checks that the name is code.
    """
    if not re.search(r"\?|\|\||unwrap_or|default_value|[fF]lags?|[eE]nv", text):
        return
    text, breaks = without_comments(_DIGIT_GROUPS.sub("", text), rust=rust)
    for m in itertools.chain(settings(text), _ARGUMENT_DEFAULT.finditer(text)):
        argument = m.re is _ARGUMENT_DEFAULT
        name = m["name"] if argument else m[1]
        if not names_transaction_size(name) or words_of(name) & _OTHER_SIZE or "payload" in name.lower():
            continue
        # `serialized_size(&tx).unwrap_or(4096)` is a measured size, not a limit.
        if not argument and re.search(r"seriali[sz]e|\blen\b|\blength\b", m["value"] or ""):
            continue
        is_v2 = bool(m["v2"])
        if not argument and m["op"] == ":":
            # Only the last branch of a ternary is a default. An earlier branch can hold the V2 size.
            if not re.search(r"(?<!\?)\?(?![?.])", m["value"]):
                continue
            is_v2 |= bool(re.search(rf"(?:{_V2_SIZE})\b", m["value"]))
        # In `big ? maxTxSize : chunk || 4096` the name is a branch, not what the default belongs to.
        if not argument and re.match(r"\s*:(?!=)", text[m.end(1) : m.end(1) + 12]) and re.search(r"(?<!\?)\?[\s\w.]*$", text[max(0, m.start() - 80) : m.start()]):
            continue
        lno = bisect.bisect_left(breaks, m.start("name") if argument else m.start()) + 1
        if not re.search(rf"\b{name}\b", code_lines[lno - 1]):
            continue
        # A fallback inside a string is not one.
        if not argument and m["op"]:
            operator = re.match(r"\W+|\w+", m["op"])[0]
            if operator not in code_lines[bisect.bisect_left(breaks, m.start("op"))]:
                continue
        yield name, lno, is_v2


@functools.lru_cache(maxsize=256)
def rust_imports(code):
    """Each name a file imports, as {local name: (first path segment, original name)}."""
    found = {}
    for m in re.finditer(r"\buse\s([^;]{1,2000});", code):
        bases, path, alias, renaming = [[]], [], None, False
        for token in [*re.findall(r"\w+|[{},]", m[1]), ","]:
            if token == "{":
                bases.append(bases[-1] + path)
                path = []
            elif token in ",}":
                full = bases[-1] + path
                if path and full[-1] == "self":
                    full.pop()
                if path and full:
                    found[alias or full[-1]] = (full[0], full[-1])
                path, alias = [], None
                if token == "}" and len(bases) > 1:
                    bases.pop()
            elif token == "as":
                renaming = True
            elif renaming:
                alias, renaming = token, False
            else:
                path.append(token)
    return found


@functools.lru_cache(maxsize=256)
def script_imports(text):
    """The import and require statements of a file, as (names, package)."""
    found = []
    for m in re.finditer(r"\b(?:from|require\s{0,9}\(|import)\s{0,9}['\"]([^'\"\n]{1,300})['\"]", text):
        before = text[max(0, m.start() - 2000) : m.start()]
        start = max(before.rfind(word) for word in (("import", "export") if m[0].startswith("from") else ("const ", "let ", "var ")))
        if start >= 0 and ";" not in before[start:]:
            found.append((before[start:], m[1]))
    return found


def imports_from_elsewhere(name, rel, text, code, here):
    """Whether this file takes the name from a package, so that a constant of the same name here is another one."""
    if rel.endswith(".rs"):
        imports = rust_imports(code)
        paths = set(re.findall(rf"\b(\w+)::(?:\w+::){{0,6}}{name}\b", code))
        # A capital letter starts a type, which belongs to this workspace unless it is imported from a crate.
        roots = {imports[path][0] if path in imports else path for path in paths if path in imports or not path[0].isupper()}
        # `use my_common::limits` can name a crate whose folder is called something else, so the module decides.
        roots -= {imports[path][0] for path in paths if path in imports and imports[path][1][0].islower() and imports[path][1] in here}
        roots |= {root for root, original in imports.values() if original == name}
        return bool(roots - here - {"crate", "super", "self", "use"})
    receivers = set(re.findall(rf"\b(\w+)\.{name}\b", code))
    if rel.lower().endswith(".go"):
        # `c.MaxTxSize` is a field unless the file imports a package called c. A version suffix is not a package name.
        for alias, path in re.findall(r'(?m)^[ \t]*(?:import[ \t]+)?(?:(\w+)[ \t]+)?"([^"\n]+)"', text):
            package = re.sub(r"/v\d+$", "", path).rpartition("/")[2].replace("-", "_")
            if (alias or package) in receivers and package not in here:
                return True
        return False
    for names, package in script_imports(text):
        words = set(re.findall(r"\w+", names))
        if (name in words or words & receivers) and not package.startswith((".", "@/", "~/", "#", "src/")):
            return package.rpartition("/")[2].replace("-", "_") not in here
    return False


def other_names(name, rel, code):
    """Names a file gives the limit: a renamed import or export, or another constant with the same value."""
    found = set(
        re.findall(
            rf"(?m)\b([A-Za-z_]\w*)[ \t]*(?::[ \t]*\w+[ \t]*)?:?=[ \t]*(?:\w+(?:::|\.)){{0,6}}{name}[ \t]*(?:as[ \t]+\w+[ \t]*)?(?:;|$)", code
        )
    )
    # A local variable called `max` can mean anything later in the file.
    found = {
        other for other in found
        if other.isupper() or names_transaction_size(other) or words_of(other) & {"cap", "limit", "max"} and words_of(other) & {"tx", "transaction"}
    }
    if rel.endswith(".rs"):
        found |= {local for local, (_, original) in rust_imports(code).items() if original == name}
    elif " as " in code:
        # Outside an import, `NAME as number` is a cast.
        lists = " ".join(re.findall(r"\b(?:import|export)\s[^;}]{0,1000}\}", code))
        found |= set(re.findall(rf"\b{name}\s+as\s+(\w+)", lists))
    if "require" in code:
        found |= set(re.findall(rf"\{{[^{{}}]{{0,300}}\b{name}\s*:\s*(\w+)[^{{}}]{{0,300}}\}}\s*=\s*require\b", code))
    return set(sorted(found - {name, "default"})[:8])


@functools.cache
def _size_uses(names, base64):
    # A cast may wrap the name. `Wire<NAME>` and `Wire<NAME, u8>` are type arguments.
    name = rf"(?:{'|'.join(names)})"
    # A Go flag is a pointer, so its value is `*NAME`.
    word = rf"\*?(?:\w+(?:::\w+){{0,4}}\()?\*?(?:\w+(?:::|\.)){{0,6}}\b{name}\b"
    # A comparison, a clamp, or a choice of limit by version.
    return re.compile(
        rf"\s[<>]=?\s*{word}|(?<=[\w)\]])[<>]=?\s*{word}(?!\s*[,>])|\b{name}\)?\s+[<>]=?(?=\s)"
        rf"|\?\s*{word}(?=\s*:)|\?\s*[\w.]+\s*:\s*{word}|\bV1\b[^\n]{{0,20}}=>\s*{word}"
        rf"|\b(?:min|require_\w+!)\s*\([^()\n]{{0,80}}?{word}"
        + (rf"|[(,]\s*{word}(?=\s*[,)])" if base64 else "")
    )


def size_uses(names, base64):
    return _size_uses(tuple(sorted(names)), base64)


def exported_names(code):
    """Names that a file offers to others."""
    parts = re.findall(r"\b(?:export|pub(?:\(\w+\))?)\s[^;{}]{0,200}(?:\{[^{}]{0,1000}\})?", code)
    return {word for part in parts for word in re.findall(r"\w+", part)}


def imported_text(rel, text, code):
    return " ".join(rust_imports(code)) if rel.endswith(".rs") else " ".join(names for names, _ in script_imports(text))


_LARGER_SIZE = re.compile(r"8_?192|10_?924|8 ?\* ?1_?024|0x2000|<< ?13")


def names_path_version(rel, version):
    """Whether a path such as `v2/limits.rs` or `message_v2.ts` names a transaction version, not one of an API or a program."""
    return bool(re.search(rf"(?:^|/|(?:tx|txn|transaction|message|wire|limits?|size)s?[_.-]?)v{version}(?=[/_.-])", rel, re.I)) and not re.search(
        r"(?:^|/)(?:apis?|routes?|routers?|endpoints?|handlers?|controllers?|rest|https?|pages|programs?)/", rel, re.I
    )


def newer_size_cap(src_files, full_name, sha, reviewed=frozenset()):
    """Evidence for a transaction limit that stops at 4,096 bytes, in source that has none for V2."""
    texts = {rel: path.read_text(encoding="utf-8", errors="ignore") for rel, path in src_files}

    @functools.cache
    def code_of(rel):
        is_rust = rel.lower().endswith(".rs")
        code = _DIGIT_GROUPS.sub("", mask_non_code(texts[rel], rust=is_rust))
        return mask_rust_test_blocks(code) if is_rust else code

    @functools.cache
    def lines_of(rel):
        return [m.start() for m in re.finditer("\n", code_of(rel))], texts[rel].split("\n")

    def line_of(rel, at):
        breaks, lines = lines_of(rel)
        lno = bisect.bisect_left(breaks, at) + 1
        return lno, lines[lno - 1]

    @functools.cache
    def exports_of(rel):
        return exported_names(code_of(rel))

    @functools.cache
    def folders_of(sources):
        return {os.path.dirname(source) for source in sources}

    def reaches(known, sources, rel):
        """Whether a name that these files give the limit is the one this file uses."""
        if rel.lower().endswith(".go"):
            return os.path.dirname(rel) in folders_of(sources) or known[0].isupper() and f".{known}" in code_of(rel)
        return bool(re.search(rf"\b{known}\b", imported_text(rel, texts[rel], code_of(rel)))) and any(known in exports_of(source) for source in sources)

    limits = {}
    inline = []
    larger = set()
    larger_names = set()
    for rel, text in texts.items():
        if not re.search(r"4_?096|5_?464|8_?192|10_?924|1_?024|0x[12]000|<< ?1[23]", text):
            continue
        code, rust = code_of(rel), rel.lower().endswith(".rs")
        defaults = list(setting_defaults(text, code.split("\n"), rust=rust))
        names = {name for name, _, is_v2 in defaults if is_v2} | (larger_limits(code, rust) if _LARGER_SIZE.search(text) else set())
        if names:
            larger.add(rel)
            larger_names |= names
            # `v2/limits.rs` says in its path which transactions the limit is for.
            if names_path_version(rel, "2") or any(is_v2 and is_v2_limit_name(name) for name, _, is_v2 in defaults):
                return []
        family = next((i for i, suffixes in enumerate(_SOURCE_FAMILIES) if Path(rel).suffix.lower() in suffixes), None)
        # A larger limit in the same file suggests that the code picks one by version.
        if rel not in larger and all(versioned for _, versioned in inline):
            bare = itertools.chain(
                (at for at, is_v2 in inline_sizes(code, rust) if not is_v2), (m.start() for m in _V1_TABLE.finditer(code))
            )
            for at in bare:
                lno, line = line_of(rel, at)
                if (rel, line.strip()) in reviewed:
                    continue
                near = code[max(0, at - 200) : at].rpartition("\n")[2] + code[at : at + 200].lstrip("\n").partition("\n")[0]
                versioned = names_path_version(rel, "1") or bool(re.search(r"\bv1\b|(?<![a-z])v1_", near, re.I))
                if not versioned or not inline:
                    inline.append((make_evidence(full_name, sha, rel, lno, line), versioned))
                if not versioned:
                    break
        for m in size_constants(code):
            name = m[1] or m[2]
            if m[4] or not names_transaction_size(name) or (rel, line_of(rel, m.end())[1].strip()) in reviewed:
                continue
            limits.setdefault((name, family), {})[rel] = line_of(rel, m.end())[0], m[3] in {"5464", "5_464"}
        for name, lno, is_v2 in defaults:
            if not is_v2 and (rel, lines_of(rel)[1][lno - 1].strip()) not in reviewed:
                limits.setdefault((name, family), {}).setdefault(rel, (lno, False))
    if not (limits or inline) or any((re.search("v2|0742", text, re.I) or _LARGER_SIZE.search(text)) and has_v2_limit(code_of(rel)) for rel, text in texts.items()):
        return []
    # A larger limit covers the limits next to it, and those that are only for V1. Any other one still stops at 4,096.
    limits = {
        (name, family): kept
        for (name, family), defined in limits.items()
        if (kept := {rel: at for rel, at in defined.items() if rel not in larger and not (larger and (names_version(name, "1") or names_path_version(rel, "1")))})
    }
    inline = next((evidence for evidence, versioned in inline if not (larger and versioned)), None)
    # Real projects have a few such limits. Following thousands would let one file stall the scan.
    for (name, family), defined in itertools.islice(limits.items(), 100):
        base64 = any(in_base64 for _, in_base64 in defined.values())
        in_family = {rel: text for rel, text in texts.items() if rel in defined or Path(rel).suffix.lower() in _SOURCE_FAMILIES[family]}
        here = {part.replace("-", "_") for path in defined for part in Path(path).with_suffix("").parts}
        here |= {m[1] for path in defined if path.endswith(".go") and (m := re.search(r"(?m)^package\s+(\w+)", code_of(path)))}

        def is_other(known, rel):
            """Elsewhere the same name can be another constant."""
            return rel not in defined and (
                imports_from_elsewhere(known, rel, texts[rel], code_of(rel), here)
                or bool(re.search(rf"\b{known}\s*(?::\s*\w+\s*)?=(?!=)", code_of(rel)))
            )

        # When a larger limit has the same name, other files could mean that one.
        if name in larger_names:
            in_family = {rel: texts[rel] for rel in defined}
        # A name that its file only defines has no use or alias there.
        unused = {rel for rel in defined if code_of(rel).count(name) == 1}
        # Another file can use the limit under a name that this repository exports.
        known_as = {name: set(defined)}
        for rel, text in in_family.items():
            if name in text and rel not in unused and not is_other(name, rel):
                for other in other_names(name, rel, code_of(rel)):
                    if len(known_as) < 9 or other in known_as:
                        known_as.setdefault(other, set()).add(rel)
        known_as = {known: frozenset(sources) for known, sources in known_as.items()}
        # The file that defines the limit explains it best, so read that one first.
        for rel, text in sorted(in_family.items(), key=lambda item: item[0] not in defined):
            code = None
            names = set()
            for known, sources in known_as.items():
                if known not in text or known == name and rel in unused:
                    continue
                code = code_of(rel)
                # Only an exported name reaches other files. The others stay where they were given.
                if rel in sources or (
                    not is_other(known, rel)
                    and (known == name or reaches(known, sources, rel))
                ):
                    names.add(known)
            if not names:
                continue
            for m in size_uses(names, base64).finditer(code):
                lno, line = line_of(rel, m.end())
                # "Payload" alone could be the body of any request.
                if (rel, line.strip()) in reviewed or ("payload" in name.lower() and not re.search(r"tx|transaction", line, re.I)):
                    continue
                source = rel if rel in defined else max(defined, key=lambda path: len(os.path.commonprefix([path, rel])))
                at = defined[source][0]
                return [
                    make_evidence(full_name, sha, rel, lno, line),
                    make_evidence(full_name, sha, source, at, lines_of(source)[1][at - 1]),
                ]
    return [inline] if inline else []


# Curve checks that a person read and found to test a key that must sign, not the owner of an account.
# Like the size limits above, an edited line counts again.
REVIEWED_SIGNER_CHECKS = {
    "anagrambuild/swig-ts": {
        ("packages/mcp-server/src/protocol.ts", "if (authority.length !== 32 || !PublicKey.isOnCurve(authority)) {"),
    },
    "solana-foundation/pay-kit": {
        ("go/protocols/mpp/server/session_open.go", "if !keys.authorizedSigner.IsOnCurve() {"),
    },
    "blueshift-gg/vector": {("sdk/ts/src/execute.ts", "if (!PublicKey.isOnCurve(pubkey.toBytes())) {")},
}


def score_checkout(item: tuple[str, str, str, str | None], repo_dir: Path) -> dict:
    meta = gh_meta(item[1], item[3])
    paths = SOLANA_PATHS.get(item[1])
    sha = clone_snapshot(meta["full_name"], meta["default_branch"], repo_dir, paths)
    result = analyze_checkout(item, repo_dir, meta, sha)
    if not result["files_scanned"]:
        raise ValueError(f"{meta['full_name']} has no source the scanner can read")
    if note := REVIEW_NOTES.get(item[1]):
        result["review_note"] = note
    if paths:
        result["scanned_paths"] = [p for p in paths if not p.endswith((".json", ".toml"))]
    return result


def analyze_checkout(item, repo_dir: Path, meta: dict, sha: str) -> dict:
    category, slug, display_name, branch_override = item
    full_name = meta["full_name"]
    is_validator_runtime = full_name in VALIDATOR_RUNTIME_REPOS
    vr_notes = VALIDATOR_RUNTIME_NOTES.get(full_name, {})
    src_files = walk_source_files(repo_dir)

    local_defaults = local_ata_defaults(src_files)
    ata_unsafe = []
    ata_safe = []
    on_curve_rejects = []

    wire_hardcaps = []
    size_switches = {}
    other_size_use = False
    js_limits = {}
    js_v1_only = set()
    js_switches = {}
    other_js_size_use = False
    wire_txv2_support = []
    selectors = js_version_selectors(src_files, full_name, sha)
    reviewed_reason, reviewed_limits = REVIEWED_LIMITS.get(full_name, ("", set()))
    for rel, line in REVIEWED_DEFINITIONS.get(full_name, ()):
        if not any(r == rel and line in map(str.strip, p.read_text(encoding="utf-8").split("\n")) for r, p in src_files):
            reviewed_limits = set()
    newer_cap = newer_size_cap(src_files, full_name, sha, reviewed_limits)
    reviewed_seen = False
    # Agave uses this name for its V1 maximum. Elsewhere it can hold the old one.
    small = re.compile(r"\bMAX_BASE64_SIZE\b[^\n=]{0,20}=\s*1_?644\b")
    small_base64 = any(
        small.search(text) and small.search(mask_non_code(text, rust=p.suffix.lower() == ".rs"))
        for _, p in src_files
        for text in (p.read_text(encoding="utf-8"),)
    )

    crypto_hard_ed25519 = []
    legacy_signatures = []
    fixed_signature = None
    crypto_abstracted = []
    crypto_pq_support = []

    cb_direct = []
    cb_optional = []
    txv2_header_cfg = []

    v1_breaking_calls = []
    has_web3_v1_dep = False
    has_kit_or_v2_dep = False
    web3_v2_folders = {}  # For each package that lists web3.js: whether it is v2 or later.
    generates_kit_client = False
    has_mldsa_dep = False
    has_rust_manifest = False
    has_go = any(rel.endswith(".go") for rel, _ in src_files)
    has_js_manifest = False
    manifest_v1_evidence = None
    cargo_manifest_evidence = None

    for root, dirs, files in os.walk(repo_dir):
        dirs[:] = sorted(d for d in dirs if d.lower() not in SKIP_DIRS and not d.startswith("."))
        rel_root = os.path.relpath(root, repo_dir)
        for fname in sorted(files):
            if fname not in {"package.json", "Cargo.toml"} or (Path(root) / fname).is_symlink():
                continue
            if fname == "package.json":
                has_js_manifest = True
                p = Path(root) / fname
                rel = fname if rel_root == "." else os.path.join(rel_root, fname)
                try:
                    raw = p.read_text(encoding="utf-8", errors="ignore")
                    pkg = json.loads(raw)
                    if pkg.get("name") == "@solana/web3.js" and str(pkg.get("version", "")).startswith("1."):
                        has_web3_v1_dep = True
                    if pkg.get("name") == "@solana/kit":
                        has_kit_or_v2_dep = True
                    deps = []
                    for k in ("dependencies", "peerDependencies", "devDependencies"):
                        if isinstance(pkg.get(k), dict):
                            deps.extend(pkg[k].items())
                    # Codama's JavaScript renderer writes Kit clients, which many repositories do not commit.
                    generates_kit_client |= {"@solana/kit", "@codama/renderers-js"} <= {dn for dn, _ in deps}
                    for dn, version in deps:
                        if dn == "@solana/kit":
                            has_kit_or_v2_dep = True
                        if dn == "@solana/web3.js" and isinstance(version, str):
                            if web3_allows_v2(version):
                                has_kit_or_v2_dep = True
                                web3_v2_folders[Path(rel).parent] = True
                            elif web3_allows_v1(version):
                                has_web3_v1_dep = True
                                web3_v2_folders.setdefault(Path(rel).parent, False)
                                if manifest_v1_evidence is None:
                                    for idx, l in enumerate(split_lines(raw), 1):
                                        if "@solana/web3.js" in l:
                                            manifest_v1_evidence = make_evidence(full_name, sha, rel, idx, l)
                                            break
                        if any(name in dn.lower() for name in ("mldsa", "ml-dsa", "fips204")) and not signs_other_data(full_name, rel):
                            has_mldsa_dep = True
                except (OSError, ValueError, AttributeError) as error:
                    raise ValueError(f"Cannot read manifest {rel}") from error
            elif fname == "Cargo.toml":
                has_rust_manifest = True
                p = Path(root) / fname
                rel = fname if rel_root == "." else os.path.join(rel_root, fname)
                try:
                    raw = p.read_text(encoding="utf-8", errors="ignore")
                    if cargo_manifest_evidence is None:
                        for idx, l in enumerate(split_lines(raw), 1):
                            if "solana-" in l or "[package]" in l or "[workspace]" in l:
                                cargo_manifest_evidence = make_evidence(full_name, sha, rel, idx, l)
                                break
                    if re.search(r"(ml[-_]?dsa|fips204|pqcrypto|pq[-_]?tx)", re.sub(r"#.*", "", raw), re.I) and not signs_other_data(full_name, rel):
                        has_mldsa_dep = True
                except OSError as error:
                    raise ValueError(f"Cannot read manifest {rel}") from error

    re_ata_call = re.compile(r"\bgetAssociatedTokenAddress(?:Sync)?\s*\(")
    re_wire_1232 = re.compile(
        r"\b(?:PACKET_DATA_SIZE|MAX_TRANSACTION_SIZE|MAX_TX_SIZE|maxTxSize|maxTransactionSize|TX_SIZE_LIMIT|TRANSACTION_SIZE_LIMIT|FD_TXN_MTU|MAX_RAW_TX)\b[^\n]{0,40}\b(?:1232|1280)\b"
        r"|(?:packet|tx|transaction|mtu|wire|serialized|message|size|length|bytes)[^\n]{0,40}\b1232\b"
        r"|\b1232\b[^\n]{0,40}(?:packet|tx|transaction|mtu|wire|serialized|message|size|length|bytes)"
        r"|\blimited_deserialize::<[^\n]{0,40}\b1232\b",
        re.I,
    )
    # The packet constant itself says nothing. Comparing a transaction with it, or budgeting from it, does.
    # Sizing the chunks of an upload is a choice and refuses nothing.
    re_packet_cap = re.compile(
        r"(?:[<>]=?\s|(?<![=!<>])=|(?<!\?)\?\s*\w+\s*:|\bunwrap_or\s*\()\s*(?:\w+::)*PACKET_DATA_SIZE\b|\bPACKET_DATA_SIZE\s+(?:-|[<>]=?)"
    )
    re_packet_definition = re.compile(r"(?:\bPACKET_DATA_SIZE\b\s*(?::\s*\w+\s*)?=(?!=)|\bconst_assert\w*!\s*\(\s*PACKET_DATA_SIZE\b)[^;]*")
    re_wire_txv2 = re.compile(
        r"(?:PACKET_DATA_SIZE|MAX_TRANSACTION_SIZE|TX_V2|TransactionV2|V2_TRANSACTION)[^\n]{0,40}\b8192\b"
        r"|\bTransactionV2\b|\bv2_transaction\b|\bMAX_V2_TRANSACTION_SIZE\b|\btransaction_v2\b"
        r"|(?:[<>]=?|===?\s*1\s*\?)\s*V1_(?:MAX_TRANSACTION_SIZE|TRANSACTION_SIZE_LIMIT)\b(?![^\n]*\bLEGACY_TRANSACTION_SIZE_LIMIT\b)"
        r"|\bFD_TXN_MTU_V0\b|\bMAX_V1_TRANSACTION_SIZE_SIMD_0742\b|\bMAX_BASE64_SIZE\b|\bsolana_message::v1::MAX_TRANSACTION_SIZE\b",
        re.I,
    )

    signer_word = r"(?-i:(?<![A-Za-z0-9])[sS]ign|(?<=[a-z0-9])Sign|(?<![A-Za-z0-9])SIGN)"
    re_crypto_hard = re.compile(
        r"\bEd25519Program\b|\bed25519_program\b|\btweetnacl\b|\bnacl\.sign\b|\bed25519_dalek\b|@noble/curves/ed25519|\bfd_ed25519_verify\b|\bCX_CURVE_Ed25519\b|\bFD_TXN_SIGNATURE_SZ\b|\bSIGNATURE_LENGTH\s+64\b"
        r"|\b(?:solana_ed25519|curve25519_dalek(?!::edwards::CompressedEdwardsY\b))\b|\bsolana_signature::[^\n;]*\bSIGNATURE_BYTES\b"
        r"|@noble/ed25519|\balgorithms::ed25519\b|\bED25519_SHA_512\b|\b(?:generateKey|importKey|sign|verify)\(\s*['\"]Ed25519\b"
        r"|\bnum_?(?:required_?)?sign\w*(?:\s+as\s+usize)?\s*\*\s*64\b|\b64\s*\*\s*num_?(?:required_?)?sign\w*"
        r"|\bSIGNATURE_LENGTH_IN_BYTES\b|\bSIGNATURE_BYTES\s*(?::\s*\w+\s*)?=\s*64\b"
        r"|(?:signature|sig)\w*\.(?:byteLength|length)\s*(?:!==|===|!=|==|<|>)\s*64\b"
        # `designers` is no list of signers, so the word has to start here.
        rf"|{signer_word}(?:er|ature)s?(?:\.(?:size|length|len\(\))|_?count)(?:\s+as\s+\w+)?\s*\*\s*64\b"
        rf"|\b64\s*\*\s*\w{{0,40}}{signer_word}(?:er|ature)s?(?:\.(?:size|length|len\(\))|_?count\b)",
        re.I,
    )
    re_crypto_abstract = re.compile(
        r"\b(?:TransactionSigner|KeypairSigner|MessageSigner|WalletAdapter|Signer)\b"
    )
    re_crypto_pq = re.compile(
        r"\b(?:\w*(?:ml_dsa|mldsa|ML_DSA|MLDSA|MlDsa|mlDsa)_?(?:44|65|87)\w*|ml_dsa|mldsa|ML_DSA|MLDSA|MlDsa|fips204|post_quantum|PostQuantum|SignatureScheme::MlDsa|pq_tx)\b"
    )

    re_cb_call = re.compile(
        r"\bComputeBudgetProgram\.(?:setComputeUnitPrice|setComputeUnitLimit)\s*\("
        r"|\bgetSetComputeUnit(?:Price|Limit)Instruction\s*\("
        r"|\bComputeBudgetInstruction::(?:set_compute_unit_price|set_compute_unit_limit)\s*\("
    )
    re_txv2_cfg = re.compile(
        r"\bTransactionV2\.setConfig\b"
        r"|\.estimateAndSetResourceLimits\b"
        r"|\b\w*V1TransactionConfig\w*\b|\bset_priority_fee_config\b|\bConfigMask\b|\bTransactionConfig\b[^\n]{0,30}(?:priority|compute)|\bcompute_unit_price\b[^\n]{0,30}\bv2\b"
        r"|\bTransactionConfigMask::from\(\s*&?\w+\.config\b"
        r"|\bv1_message\.config\.(?:priority_fee|compute_unit_limit)\b"
    )

    for rel, full_path in src_files:
        text = full_path.read_text(encoding="utf-8")
        lines = text.split("\n")
        is_js = full_path.suffix.lower() in {".ts", ".tsx", ".js", ".mjs", ".cjs"}
        is_go = full_path.suffix.lower() == ".go"
        is_rust = full_path.suffix.lower() == ".rs"
        code = mask_non_code(text, rust=is_rust)
        if is_rust:
            code = mask_rust_test_blocks(code)
        code_lines = prepare_code(full_name, rel, code).split("\n")
        kit_config = set()
        offchain_lines = set()
        go_selector = None
        if is_js:
            if "__typetests__" not in full_path.parts:
                kit_config = {*kit_config_lines(code), *web3_v2_config_lines(code)}
                if "LEGACY_TRANSACTION_SIZE_LIMIT" in code:
                    folder = Path(rel).parent
                    limit = _JS_VERSION_LIMIT.search(code)
                    if limit and _JS_LEGACY_LIMIT.search(code):
                        lno = code.count("\n", 0, limit.start(1)) + 1
                        js_limits[folder] = make_evidence(full_name, sha, rel, lno, lines[lno - 1])
                        if limit[1] != "8192":
                            js_v1_only.add(folder)
                    switch, message, unknown = js_size_use(code)
                    other_js_size_use |= unknown
                    if any(m and not m["v2"] for m in (switch, message)):
                        js_v1_only.add(folder)
                    if switch:
                        branch = re.search(r"(?:\?|\breturn)\s*(V1_TRANSACTION_SIZE_LIMIT)\b", code)
                        lno = code.count("\n", 0, branch.start(1)) + 1
                        js_switches[folder] = make_evidence(full_name, sha, rel, lno, lines[lno - 1])
        elif is_go:
            kit_config = {code.count("\n", 0, m.start()) + 1 for m in _GO_HEADER_CONFIG.finditer(code)}
            package = [p for r, p in src_files if r != rel and r.endswith(".go") and Path(r).parent == Path(rel).parent]
            if switch := go_size_switch(code, package):
                lno = code.count("\n", 0, switch[1]) + 1
                go_selector = f"{rel}:{switch[0]}"
                selectors[go_selector] = (make_evidence(full_name, sha, rel, lno, lines[lno - 1]), False)
        elif is_rust:
            offchain_lines = offchain_function_lines(code)
            kit_config = {code.count("\n", 0, m.start("config")) + 1 for m in _RUST_V1_CONFIG.finditer(code)}
            if "MAX_TRANSACTION_SIZE" in code:
                crate = rust_source_root(rel)
                switch = _RUST_SIZE_SWITCH.search(code)
                if switch:
                    lno = code.count("\n", 0, switch.start("version")) + 1
                    size_switches[crate] = make_evidence(full_name, sha, rel, lno, lines[lno - 1])
                other_size_use = other_size_use or has_other_size_use(code)
        is_bn = any(tok in rel.lower() for tok in ("alt_bn128", "bn254", "curve25519", "secp256"))

        if not is_bn and len(on_curve_rejects) < 5:
            for lno in off_curve_rejections(code, masked=True):
                if (rel, lines[lno - 1].strip()) in REVIEWED_SIGNER_CHECKS.get(full_name, ()):
                    continue
                on_curve_rejects.append(make_evidence(full_name, sha, rel, lno, lines[lno - 1]))
                if len(on_curve_rejects) == 5:
                    break

        for i, line in enumerate(lines):
            lno = i + 1
            stripped = line.strip()
            skip_line = not code_lines[i].strip()
            if skip_line and not is_js:
                continue

            wire_line = _DIGIT_GROUPS.sub("", code_lines[i])
            if lno in offchain_lines:
                wire_line = ""
            if is_js and "1232" in wire_line and "offchain-messages" in Path(rel).parts:
                wire_line = _OFFCHAIN_LIMIT.sub("", wire_line)
            wire_line = re_packet_definition.sub("", wire_line)
            base64_cap = _BASE64_CAP.search(wire_line)
            if small_base64:
                wire_line = re.sub(r"\bMAX_BASE64_SIZE\b", "", wire_line)
            packet_cap = (
                re_packet_cap.search(wire_line)
                and not re.search(r"chunk", wire_line, re.I)
                and not re.search(r"off_?-?chain", rel, re.I)
            )
            reviewed = (rel, stripped) in reviewed_limits
            reviewed_seen |= reviewed
            if not reviewed and (packet_cap or base64_cap or re_wire_1232.search(wire_line)):
                if not (is_validator_runtime and re.search(r"\bMAX_BASE64_LEGACY_SIZE\b", line)):
                    fallback = None
                    if rel.endswith(".rs") and _RUST_LEGACY_LIMIT.search(wire_line):
                        if not re_wire_1232.search(_RUST_LEGACY_LIMIT.sub("", wire_line)):
                            fallback = rust_source_root(rel)
                    elif is_js and _JS_LEGACY_LIMIT.search(wire_line):
                        if not re_wire_1232.search(_JS_LEGACY_LIMIT.sub("", wire_line)):
                            fallback = ("js", Path(rel).parent)
                    elif is_js and (name := _JS_CONST_1232.search(wire_line)):
                        fallback = ("selector", name[1])
                    elif go_selector and (name := _GO_LEGACY_SIZE.search(wire_line)) and go_selector == f"{rel}:{name[1]}":
                        fallback = ("selector", go_selector)
                    wire_hardcaps.append((fallback, make_evidence(full_name, sha, rel, lno, line)))
            if len(wire_txv2_support) < 3 and re_wire_txv2.search(wire_line):
                wire_txv2_support.append(make_evidence(full_name, sha, rel, lno, line))

            if skip_line:
                continue

            if re_ata_call.search(code_lines[i]):
                if not re.match(r"^(?:export\s+)?(?:async\s+)?function\s+getAssociatedTokenAddress", stripped):
                    chunk = " ".join(code_lines[i : min(len(lines), i + 6)])
                    idx_call = re_ata_call.search(chunk)
                    args = count_top_level_args(chunk[idx_call.start():]) if idx_call else []
                    local_default = (
                        rel in local_defaults and len(args) >= 2
                        and not (len(args) >= 3 and re.fullmatch(r"false|undefined", args[2]))
                        and idx_call and idx_call.group().startswith("getAssociatedTokenAddress(")
                        and not chunk[:idx_call.start()].rstrip().endswith(".")
                    )
                    # A keypair can sign, so its address is always on the curve.
                    if len(args) >= 2 and re.fullmatch(r"(?:\w+\.)*\w*[kK]eypair\.publicKey", args[1].strip()):
                        pass
                    elif local_default or (len(args) >= 3 and re.search(r"\btrue\b|\ballow\w*(?:OffCurve|PDA)\w*", args[2])):
                        if len(ata_safe) < 3:
                            ata_safe.append(make_evidence(full_name, sha, rel, lno, line))
                    else:
                        if len(ata_unsafe) < 5:
                            ata_unsafe.append(make_evidence(full_name, sha, rel, lno, line))
            if re_crypto_pq.search(code_lines[i]) and len(crypto_pq_support) < 3:
                crypto_pq_support.append(make_evidence(full_name, sha, rel, lno, line))
            match = re_crypto_hard.search(code_lines[i])
            legacy_signature = False
            if (
                not match
                and rel.endswith(".rs")
                and (rel, stripped) not in OTHER_SIGNATURES.get(full_name, ())
                # Generated decoders copy another program's fields without naming the signature scheme.
                and not _GENERATED.search(" ".join(lines[:5]))
            ):
                match = _RUST_SIGNATURE.search(code_lines[i])
                # A validator keeps 64-byte signatures for older transactions. That alone is no failure.
                legacy_signature = bool(match) and is_validator_runtime
            if not match and is_go:
                match = _GO_ED25519.search(code_lines[i])
            if not match and is_js and ("ed25519" in line.lower() or "tweetnacl" in line):
                # Keep quoted module imports and WebCrypto algorithm arguments.
                for literal in re_crypto_hard.finditer(line):
                    if literal[0].startswith(("@noble/", "tweetnacl", "importKey(", "generateKey(", "sign(", "verify(")):
                        if audit_literal_is_code(line, literal.start(), code_lines[i]):
                            match = literal
                            break
            # P-256 and secp256k1 signatures are 64 bytes too. Passkey checks say nothing about Solana signatures.
            if match and "64" in match[0]:
                nearby = rel + "\n" + "\n".join(lines[max(0, i - 12) : i + 13])
                if (_OTHER_CURVE.search(nearby) or _OTHER_SCHEME.search(code_lines[i])) and "ed25519" not in nearby.lower():
                    match = None
            # Base58 text of a 64-byte signature has 64 to 88 characters. A range check on it is not a byte length.
            if match and "64" in match[0] and re.search(r"length\s*>\s*88\b", "\n".join(code_lines[i : i + 5])):
                match = None
            if match:
                # Scoring must not depend on the first few displayed examples,
                # unrelated numbers in a line, or snippet truncation.
                if legacy_signature:
                    legacy_signatures.append(make_evidence(full_name, sha, rel, lno, line))
                elif fixed_signature is None and (
                    re.search(r"\b64\b|nacl", match[0], re.I) or (is_go and _GO_SIGNATURE_SIZE.search(match[0]))
                ):
                    fixed_signature = make_evidence(full_name, sha, rel, lno, line)
                elif len(crypto_hard_ed25519) < 3:
                    crypto_hard_ed25519.append(make_evidence(full_name, sha, rel, lno, line))
            if re_crypto_abstract.search(code_lines[i]) and len(crypto_abstracted) < 2:
                crypto_abstracted.append(make_evidence(full_name, sha, rel, lno, line))

            if (lno in kit_config or re_txv2_cfg.search(code_lines[i])) and len(txv2_header_cfg) < 3:
                txv2_header_cfg.append(make_evidence(full_name, sha, rel, lno, line))
            if re_cb_call.search(code_lines[i]):
                window_prev = " ".join(code_lines[max(0, i - 3) : i + 2])
                if re.search(r"\bif\s*\(|\bSome\(|priorityFee|computeUnitPrice|microLamports", window_prev):
                    if len(cb_optional) < 5:
                        cb_optional.append(make_evidence(full_name, sha, rel, lno, line))
                if len(cb_direct) < 5:
                    cb_direct.append(make_evidence(full_name, sha, rel, lno, line))

            if is_js and len(v1_breaking_calls) < 5 and has_legacy_sdk_call(code_lines, i, line):
                v1_breaking_calls.append(make_evidence(full_name, sha, rel, lno, line))

    if fixed_signature:
        crypto_hard_ed25519.insert(0, fixed_signature)
    only_legacy_signatures = bool(legacy_signatures) and not crypto_hard_ed25519
    crypto_hard_ed25519 += legacy_signatures[:3]
    checks = {}

    # Check 1: off_curve
    if on_curve_rejects or ata_unsafe:
        ev = (ata_unsafe + on_curve_rejects)[:3]
        if ata_safe and not on_curve_rejects:
            checks["off_curve"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": f"Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in {len(ata_unsafe)}+ call site(s).",
                "fix": "Review the affected paths for PDA owners. Preserve signer checks and derive the ATA with the appropriate token program.",
                "evidence": ev,
            }
        else:
            reason = (
                "Rejects off-curve owners after a negative isOnCurve check."
                if on_curve_rejects and not ata_unsafe
                else "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys)."
            )
            checks["off_curve"] = {
                "status": "FAIL",
                "points": 0,
                "summary": reason,
                "fix": "Check whether the owner can be a PDA. Allow off-curve derivation for supported owners and retain signer validation.",
                "evidence": ev,
            }
    else:
        checks["off_curve"] = {
            "status": "PASS",
            "points": 20,
            "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
            "fix": "",
            "evidence": ata_safe[:1],
        }

    # Check 2: wire_limit
    js_switches = {folder: ev for folder, ev in js_switches.items() if folder in js_limits}
    guarded = set() if other_size_use else set(size_switches)
    if not other_js_size_use:
        guarded.update(("js", folder) for folder in js_switches)
    selected = {name: value for name, value in selectors.items() if any(s == ("selector", name) for s, _ in wire_hardcaps)}
    guarded.update(("selector", name) for name in selected)
    wire_hardcaps = [evidence for scope, evidence in wire_hardcaps if scope not in guarded]
    # A base64 limit always applies to whole transactions, so show it first.
    wire_hardcaps.sort(key=lambda e: not _BASE64_CAP.search(_DIGIT_GROUPS.sub("", e["snippet"])))
    wire_txv2_support = list(size_switches.values()) + wire_txv2_support
    wire_txv2_support.extend(js_switches.values())
    incomplete = next((f for f in js_switches if f in js_v1_only), None)
    # A dependency that no source file imports is test tooling or a leftover.
    # An import of web3.js uses the version that the closest package.json lists.
    js_texts = [(r, p.read_text(encoding="utf-8")) for r, p in src_files if r.endswith((".ts", ".tsx", ".js", ".mjs", ".cjs"))]
    sdk_imported = generates_kit_client or any(
        imports_package(_KIT_IMPORT, text)
        or next((web3_v2_folders[d] for d in Path(r).parents if d in web3_v2_folders), False) and imports_package(_WEB3_IMPORT, text)
        for r, text in js_texts
    )
    uses_modern_sdk = has_kit_or_v2_dep and sdk_imported
    # Record facts before verdicts. Lean independently applies the decision rules.
    scanner_inputs = {
        "validator": is_validator_runtime,
        "reject": bool(on_curve_rejects),
        "unsafeAta": bool(ata_unsafe),
        "safeAta": bool(ata_safe),
        "sizeSupport": bool(wire_txv2_support),
        "hardCap": bool(wire_hardcaps),
        "v1Only": incomplete is not None,
        "partialSelector": any(not full for _, full in selected.values()),
        "newerCap": bool(newer_cap),
        "pqSource": bool(crypto_pq_support),
        "pqDependency": has_mldsa_dep,
        "legacyCrypto": bool(crypto_hard_ed25519),
        "fixedSignature": fixed_signature is not None,
        "abstractSigner": bool(crypto_abstracted),
        "header": bool(txv2_header_cfg),
        "directBudget": len(cb_direct),
        "optionalBudget": len(cb_optional),
        "modernSdk": has_kit_or_v2_dep,
        "sdkImported": sdk_imported,
        "legacyCall": bool(v1_breaking_calls),
        "legacySdk": has_web3_v1_dep,
        "jsManifest": has_js_manifest,
    }
    if is_validator_runtime and wire_txv2_support and wire_hardcaps:
        checks["wire_limit"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "The validator has size handling and a potential legacy cap. The scanner cannot establish which versions reach that cap.",
            "fix": "Check the version dispatch and run signed V2 transactions at 8,191, 8,192 and 8,193 bytes through RPC and TPU.",
            "evidence": [wire_hardcaps[0], wire_txv2_support[0]],
        }
    elif not wire_hardcaps and (incomplete is not None or scanner_inputs["partialSelector"]):
        checks["wire_limit"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "The size check distinguishes v1 from legacy transactions. The scanner could not confirm an 8,192-byte v2 path.",
            "fix": "Check the v2 version byte and apply the 8,192-byte limit to both transactions and transaction messages.",
            "evidence": (
                [js_switches[incomplete], js_limits[incomplete]]
                if incomplete is not None
                else [ev for ev, _ in selected.values()][:2]
            ),
        }
    elif newer_cap and not wire_hardcaps:
        checks["wire_limit"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "A transaction size limit stops at 4,096 bytes. SIMD-0742 raises the V1 and V2 maximum to 8,192.",
            "fix": "Allow 8,192 bytes for V1 and V2 where SIMD-0742 is active, as on Edgenet.",
            "evidence": newer_cap,
        }
    elif reviewed_seen and not wire_hardcaps:
        checks["wire_limit"] = {
            "status": "PASS",
            "points": 20,
            "summary": reviewed_reason,
            "fix": "",
            "evidence": wire_txv2_support[:1],
        }
    elif wire_txv2_support and not wire_hardcaps:
        checks["wire_limit"] = {
            "status": "PASS",
            "points": 20,
            "summary": "The scanner found transaction size handling and no unconditional legacy cap.",
            "fix": "",
            "evidence": wire_txv2_support[:1],
        }
    elif wire_hardcaps:
        if wire_txv2_support:
            checks["wire_limit"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": "Found a size limit for newer transactions next to a 1,232-byte limit. Check that each applies only to its own version.",
                "fix": "Route ML-DSA-44 transactions through the 8,192-byte TxV2 path and keep 1,232 B scoped strictly to legacy/v0.",
                "evidence": wire_hardcaps[:3],
            }
        elif all(re.search(r"\blimited_deserialize\b|\bMAX_INPUT_LEN\b", e["snippet"]) for e in wire_hardcaps):
            checks["wire_limit"] = {
                "status": "FAIL",
                "points": 0,
                "summary": "Refuses instruction data above 1,232 bytes, which larger transactions can carry.",
                "fix": "Raise the instruction data limit for v1 and v2 transactions.",
                "evidence": wire_hardcaps[:3],
            }
        else:
            checks["wire_limit"] = {
                "status": "FAIL",
                "points": 0,
                "summary": "Found a hardcoded 1,232-byte size cap. That path may reject larger TxV2 transactions.",
                "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
                "evidence": wire_hardcaps[:3],
            }
    else:
        checks["wire_limit"] = {
            "status": "PASS",
            "points": 20,
            "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
            "fix": "",
            "evidence": [],
        }

    # Check 3: crypto_assumptions
    if crypto_pq_support or has_mldsa_dep:
        if fixed_signature is not None:
            checks["crypto_assumptions"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": "Includes ML-DSA / post-quantum primitives, but hardcoded 64-byte signature sizes remain in source.",
                "fix": "Remove fixed 64-byte signature size assumptions so 2,420-byte ML-DSA-44 signatures fit across all paths.",
                "evidence": [fixed_signature, *crypto_pq_support[:1]],
            }
        else:
            checks["crypto_assumptions"] = {
                "status": "PASS",
                "points": 20,
                "summary": "Includes ML-DSA / post-quantum cryptographic primitives or scheme support.",
                "fix": "",
                "evidence": crypto_pq_support[:1],
            }
    elif crypto_hard_ed25519:
        if is_validator_runtime and fixed_signature is None:
            checks["crypto_assumptions"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": vr_notes.get(
                    "crypto_assumptions",
                    f"Validator runtime retains {'64-byte signatures' if only_legacy_signatures else 'Ed25519 program references'} for legacy/v0 backwards compatibility; PQ signature schemes not yet merged on default branch.",
                ),
                "fix": vr_notes.get(
                    "crypto_fix",
                    "Add ML-DSA-44 / post-quantum signature verification alongside legacy Ed25519 backwards compatibility.",
                ),
                "evidence": crypto_hard_ed25519[:3],
            }
        elif crypto_abstracted and fixed_signature is None:
            checks["crypto_assumptions"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
                "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
                "evidence": crypto_hard_ed25519[:3],
            }
        else:
            checks["crypto_assumptions"] = {
                "status": "FAIL",
                "points": 0,
                "summary": "Couples directly to Curve25519 code, 64-byte Ed25519 signatures or the Ed25519 program without PQ abstraction.",
                "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
                "evidence": crypto_hard_ed25519[:3],
            }
    else:
        checks["crypto_assumptions"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "No classical Ed25519 coupling found, but no post-quantum signature support detected in source.",
            "fix": "Add or verify ML-DSA / post-quantum signature support where transactions or keys are handled.",
            "evidence": [],
        }

    # Check 4: txv2_config
    if txv2_header_cfg:
        checks["txv2_config"] = {
            "status": "PASS",
            "points": 20,
            "summary": "Found transaction header configuration code for a config mask, priority fee or compute limit.",
            "fix": "",
            "evidence": txv2_header_cfg[:1],
        }
    elif cb_direct:
        if is_validator_runtime:
            checks["txv2_config"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": vr_notes.get(
                    "txv2_config",
                    "Validator runtime retains legacy ComputeBudgetInstruction handling for legacy/v0 backwards compatibility; TxV2 header config not yet merged on default branch.",
                ),
                "fix": vr_notes.get(
                    "txv2_fix",
                    "Add native TxV2 header priority-fee and compute-limit parsing while keeping legacy/v0 ComputeBudgetInstruction compatibility.",
                ),
                "evidence": cb_direct[:3],
            }
        elif len(cb_optional) == len(cb_direct) and len(cb_direct) <= 2:
            checks["txv2_config"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": "Found optional legacy compute budget instructions without a matching header configuration.",
                "fix": "Emit TxV2 header resource limits with setPriorityFeeLamports, setComputeUnitLimit, or estimateAndSetResourceLimits instead of ComputeBudgetProgram.",
                "evidence": cb_direct[:3],
            }
        else:
            checks["txv2_config"] = {
                "status": "FAIL",
                "points": 0,
                "summary": "Found legacy compute budget instructions. The scanner found no direct transaction header configuration.",
                "fix": "Migrate priority fee and CU limits to TxV2 header setters (setPriorityFeeLamports, setComputeUnitLimit, estimateAndSetResourceLimits) for post-quantum transactions.",
                "evidence": cb_direct[:3],
            }
    else:
        checks["txv2_config"] = {
            "status": "PASS",
            "points": 20,
            "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
            "fix": "",
            "evidence": [],
        }

    # Check 5: sdk_readiness
    if (uses_modern_sdk and not v1_breaking_calls) or ((has_mldsa_dep or crypto_pq_support) and not v1_breaking_calls):
        checks["sdk_readiness"] = {
            "status": "PASS",
            "points": 20,
            "summary": "Uses @solana/kit, web3.js v2 or later, or an ML-DSA crate. The scanner found no web3.js v1 calls that later versions removed.",
            "fix": "",
            "evidence": [],
        }
    elif not v1_breaking_calls and not has_js_manifest and not has_web3_v1_dep:
        checks["sdk_readiness"] = {
            "status": "PASS",
            "points": 20,
            "summary": "No legacy web3.js v1 surface (non-JS repository).",
            "fix": "",
            "evidence": [cargo_manifest_evidence] if cargo_manifest_evidence else [],
        }
    elif v1_breaking_calls and (has_web3_v1_dep or has_js_manifest):
        if uses_modern_sdk:
            checks["sdk_readiness"] = {
                "status": "PARTIAL",
                "points": 10,
                "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
                "fix": "Replace the remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls. web3.js 3.x no longer has them.",
                "evidence": v1_breaking_calls[:3],
            }
        else:
            checks["sdk_readiness"] = {
                "status": "FAIL",
                "points": 0,
                "summary": "Calls @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that web3.js 3.x no longer has.",
                "fix": "Migrate to @solana/kit or web3.js 3.x using Uint8Array (.toBytes()) and async PDA derivation.",
                "evidence": v1_breaking_calls[:3],
            }
    elif v1_breaking_calls:
        checks["sdk_readiness"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "Calls legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) without a JS manifest.",
            "fix": "Replace the remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls. web3.js 3.x no longer has them.",
            "evidence": v1_breaking_calls[:3],
        }
    elif has_kit_or_v2_dep and not v1_breaking_calls:
        checks["sdk_readiness"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "Lists @solana/kit or web3.js v2+ as a dependency, but no scanned source file imports it.",
            "fix": "Build transactions with @solana/kit or web3.js 3.x. Only their experimental builds handle V2 so far.",
            "evidence": [],
        }
    elif has_web3_v1_dep:
        checks["sdk_readiness"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
            "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js 3.x. Only their experimental builds handle V2 so far.",
            "evidence": [manifest_v1_evidence] if manifest_v1_evidence else [],
        }
    else:
        checks["sdk_readiness"] = {
            "status": "PARTIAL",
            "points": 10,
            "summary": "No @solana/kit or ML-DSA dependency detected yet.",
            "fix": "Adopt @solana/kit or web3.js 3.x. Only their experimental builds handle V2 so far.",
            "evidence": [],
        }

    return {
        "name": sanitize_dashes(display_name),
        "repo": full_name,
        "url": meta["html_url"],
        "category": category,
        "stars": meta["stars"],
        "language": meta["language"],
        "default_branch": meta["default_branch"],
        "head_sha": sha,
        "short_sha": sha[:8],
        "pushed_at": meta["pushed_at"],
        "files_scanned": len(src_files),
        **score_fields(full_name, checks, sha),
        "checks": checks,
        "scanner_inputs": scanner_inputs,
    }

def reusable(row: dict | None, item: tuple[str, str, str, str | None]) -> bool:
    """A saved scan still counts unless the index now follows another branch."""
    return row is not None and item[3] in (None, row["default_branch"])


def keep_row(row: dict, item: tuple[str, str, str, str | None]) -> dict:
    """Reuse a verified scan with the current name, category, review note and runtime results."""
    row["category"], row["name"] = item[0], item[2]
    row.pop("review_note", None)
    if note := REVIEW_NOTES.get(item[1]):
        row["review_note"] = note
    for field in ("runtime_evidence", "v2_failure", "no_reader", "tx_lifecycle", "source_only", "untested_reason", "library_test"):
        row.pop(field, None)
    row.update(score_fields(row["repo"], row["checks"], row["head_sha"]))
    return row


def main(only_missing: bool = False):
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    snapshot = DATA_DIR / "scoreboard.json"
    last = {r["repo"].lower(): r for r in json.loads(snapshot.read_text())["repos"]} if snapshot.exists() else {}
    known = {item[1]: last[item[1].lower()] for item in REPOS if only_missing and reusable(last.get(item[1].lower()), item)}
    results = [keep_row(known[item[1]], item) for item in REPOS if item[1] in known]
    errors = []
    extractor()  # Compile once before starting workers or cloning any repository.
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        fut_map = {ex.submit(audit_repo, item): item for item in REPOS if item[1] not in known}
        for fut in concurrent.futures.as_completed(fut_map):
            item = fut_map[fut]
            try:
                res = fut.result()
                results.append(res)
                print(f"[OK] {res['repo']:40s} score={res['score']:3d} ({res['grade']:7s}) files={res['files_scanned']}", flush=True)
            except Exception as e:
                kept = last.get(item[1].lower())
                if kept and "HTTP 404" in (getattr(e, "stderr", None) or ""):
                    # A deleted or private repo keeps its last verified result, and the site says so.
                    kept.setdefault("source_note", f"GitHub returned 404 during this scan. This result uses the last verified commit, {kept['short_sha']}.")
                    results.append(keep_row(kept, item))
                    print(f"[404] {item[1]} keeps {kept['short_sha']}", flush=True)
                    continue
                errors.append((item[1], str(e)))
                print(f"[ERR] {item[1]}: {e}", file=sys.stderr, flush=True)

    if errors or not results:
        raise SystemExit(f"Audit incomplete ({len(errors)} errors). Previous snapshot retained.")
    write_reports(results, datetime.now(timezone.utc))

def retain_pr_history(snapshot: dict, previous: dict) -> None:
    """Keep the independent GitHub history. Invalidate estimates on a new baseline."""
    def baselines(data):
        return {r["repo"]: (r["head_sha"], r["score"], r["default_branch"])
                for r in data.get("repos", [])}

    old, new = baselines(previous), baselines(snapshot)
    for group in ("open_prs", "closed_prs"):
        snapshot[group] = previous.get(group, [])
        for pr in snapshot[group]:
            repo = pr["repo"]
            if old.get(repo) != new.get(repo):
                pr.pop("impact", None)
                pr.pop("impact_reason", None)
    snapshot["open_prs_updated_at"] = previous.get("open_prs_updated_at", "")


def write_reports(results: list[dict], generated_at: datetime) -> None:
    audit_date = f"{generated_at:%b} {generated_at.day}, {generated_at.year}"
    results.sort(key=lambda r: (bool(r.get("source_only")), -r["score"], -r["stars"], r["repo"].lower()))

    total = len(results)
    avg_score = average(results) if total else 0.0
    star_weighted_avg = star_weighted_average(results) if total else 0.0
    source_only_totals = source_only_summary(results)

    check_keys = ["off_curve", "wire_limit", "crypto_assumptions", "txv2_config", "sdk_readiness"]
    check_stats = {}
    for k in check_keys:
        fails = sum(1 for r in results if r["checks"][k]["status"] == "FAIL")
        partials = sum(1 for r in results if r["checks"][k]["status"] == "PARTIAL")
        passes = sum(1 for r in results if r["checks"][k]["status"] == "PASS")
        check_stats[k] = {
            "fail_count": fails,
            "partial_count": partials,
            "pass_count": passes,
            "fail_pct": round(100.0 * fails / total, 1) if total else 0.0,
            "non_pass_pct": round(100.0 * (fails + partials) / total, 1) if total else 0.0,
        }

    grade_counts = {
        g: sum(1 for r in results if r["grade"] == g)
        for g in ("BROAD", "MODERATE", "LIMITED", "MINIMAL", "SOURCE")
    }

    runtime_counts = {
        status: sum(r["runtime_status"] == status for r in results)
        for status in ("PASSED", "PARTIAL", "FAILED", "UNTESTED")
    }
    snapshot = DATA_DIR / "scoreboard.json"
    previous = json.loads(snapshot.read_text(encoding="utf-8")) if snapshot.exists() else {}

    payload = {
        "generated_at": generated_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "audit_date": audit_date,
        "edgenet_version": "5.0.0-alpha.2",
        "total_repos": total,
        "avg_score": avg_score,
        "star_weighted_avg_score": star_weighted_avg,
        "source_only_summary": source_only_totals,
        "grade_counts": grade_counts,
        "runtime_counts": runtime_counts,
        "check_stats": check_stats,
        "repos": results,
    }
    # PRs are curated separately. A repository refresh does not reverify them.
    retain_pr_history(payload, previous)

    json_text = sanitize_dashes(json.dumps(payload, indent=2))
    assert "\u2014" not in json_text and "\u2013" not in json_text, "Em/en dash found in JSON!"
    lines = [
        "# Solana Post-Quantum Readiness Audit Summary",
        "",
        f"- **Audit Date:** {audit_date} (Solana Edgenet {BT}5.0.0-alpha.2{BT} baseline)",
        f"- **Repositories Audited:** {total}",
        f"- **Transaction-Handling Average:** {avg_score} / 100 (star-weighted {star_weighted_avg} / 100) over {total - grade_counts['SOURCE']} tested reader repositories",
        f"- **Programs & Tools (Source-Only Track):** {source_only_totals['total']} repositories, {source_only_totals['avg_score']} / 100 avg, {source_only_totals['clean_count']} source-clean, {source_only_totals['pq_native_count']} PQ-native at 100/100",
        f"- **Readiness:** BROAD ({grade_counts['BROAD']}), MODERATE ({grade_counts['MODERATE']}), LIMITED ({grade_counts['LIMITED']}), MINIMAL ({grade_counts['MINIMAL']}), SOURCE CHECKS ONLY ({grade_counts['SOURCE']})",
        "",
        "## Failure Rates Across the 5 Checks",
        "",
        "| Check | FAIL | PARTIAL | PASS | Fail % | Non-Pass % |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    labels = {
        "off_curve": "Off-Curve ML-DSA-44 ATA/PDA",
        "wire_limit": "Transaction size limits (1,232 B and 4,096 B)",
        "crypto_assumptions": "Ed25519 vs PQ Crypto Coupling",
        "txv2_config": "ComputeBudget vs TxV2 Header Config",
        "sdk_readiness": "Web3.js v2+ / Kit / ML-DSA Readiness",
    }
    for k in check_keys:
        st = check_stats[k]
        lines.append(
            f"| {labels[k]} | {st['fail_count']} | {st['partial_count']} | {st['pass_count']} | {st['fail_pct']}% | {st['non_pass_pct']}% |"
        )

    lines += [
        "",
        "## V2 parser results",
        "",
        "Track 1 (transaction-handling repositories: validators, wallets, SDKs, explorers, indexers, and tx-lifecycle repos) scores 50 points from static source checks (10/5/0), 20 points for passing every valid V2 8 KiB fixture on the newest stable build, 10 points for passing 12 KiB wire probes without an 8 KiB cap (requires a V2 pass), and 20 points for verified end-to-end post-quantum signing and verification tests. A build that reads no V2 fixtures scores at most 30 overall, and so does a project whose transaction library reads none. Track 2 (on-chain programs, IDLs, and frameworks with no wire reader) scores its five applicable source checks out of 100 (20/10/0), caps at 60/100 on any breakage FAIL (off_curve, wire_limit, or crypto_assumptions), receives grade SOURCE, and is excluded from the transaction-handling average.",
        "",
        f"{runtime_counts['PASSED']} passed, {runtime_counts['PARTIAL']} partial, {runtime_counts['FAILED']} failed and {runtime_counts['UNTESTED']} without a comparable test.",
        "",
        *[f"- {r['name']} ({e['package']} {e['version']}) passed {e['passed']}/{e['fixtures']} fixtures." for r in results if (e := r.get("runtime_evidence"))],
        "",
        "## Full Scoreboard",
        "",
        "| Protocol | Repo | Category | Track | Stars | Score | Grade | Source | V2 /20 | 12 KiB /10 | PQ RT /20 | Runtime | Off-Curve | Wire Cap | Crypto | TxV2 Cfg | SDK |",
        "|---|---|---|---|---:|---:|---|---:|---:|---:|---:|---|---|---|---|---|---|",
    ]
    for r in results:
        c = r["checks"]
        track = "Source-only" if r.get("source_only") else "Tx-handling"
        src_denom = 100 if r.get("source_only") else 50
        lines.append(
            f"| {r['name']} | {BT}{r['repo']}{BT} ({BT}{r['short_sha']}{BT}) | {r['category']} | {track} | {r['stars']:,} | **{r['score']}/{r['max_score']}** | {r['grade']} | "
            f"{r['source_points']}/{src_denom} | {r['runtime_points']} | {r['kib12_points']} | {r['pq_runtime_points']} | {r['runtime_status']} | "
            f"{c['off_curve']['status']} | {c['wire_limit']['status']} | {c['crypto_assumptions']['status']} | "
            f"{c['txv2_config']['status']} | {c['sdk_readiness']['status']} |"
        )

    md_text = sanitize_dashes("\n".join(lines) + "\n")
    # Finish both writes before publishing either report. The temporary
    # directories keep each replacement on its destination filesystem.
    with tempfile.TemporaryDirectory(dir=DATA_DIR) as data, tempfile.TemporaryDirectory(dir=BASE_DIR) as docs:
        staged_snapshot = Path(data) / snapshot.name
        staged_summary = Path(docs) / "AUDIT_SUMMARY.md"
        staged_snapshot.write_text(json_text + "\n", encoding="utf-8")
        staged_summary.write_text(md_text, encoding="utf-8")
        verify_snapshot("scoreboard", json.loads(staged_snapshot.read_text()))
        staged_snapshot.replace(snapshot)
        staged_summary.replace(BASE_DIR / staged_summary.name)

    print("\n=== SUMMARY ===")
    print(f"Audited: {total} repos | Errors: 0 | Avg score: {avg_score}/100")
    print("Grades:", grade_counts)
    for k in check_keys:
        print(f"  {k:20s}: FAIL={check_stats[k]['fail_count']:2d} ({check_stats[k]['fail_pct']:5.1f}%) | PARTIAL={check_stats[k]['partial_count']:2d} | PASS={check_stats[k]['pass_count']:2d}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Refresh the post-quantum index.")
    parser.add_argument(
        "--missing", action="store_true",
        help="Scan only repositories that the snapshot lacks. Existing rows keep their commits and source results.",
    )
    options = parser.parse_args()
    # A full publication must reproduce its runtime inputs before cloning repos.
    subprocess.run([sys.executable, BASE_DIR / "compat/run.py", "--check"], check=True)
    subprocess.run([sys.executable, BASE_DIR / "compat/matrix.py"], check=True)
    main(options.missing)
