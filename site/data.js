window.SCOREBOARD_DATA = {
  "generated_at": "2026-12-19T22:33:33Z",
  "audit_date": "Dec 19, 2026",
  "edgenet_version": "5.0.0-alpha.2",
  "total_repos": 50,
  "avg_score": 68.2,
  "grade_counts": {
    "READY": 20,
    "PARTIAL": 22,
    "AT RISK": 6,
    "BROKEN": 2
  },
  "check_stats": {
    "off_curve": {
      "fail_count": 6,
      "partial_count": 7,
      "pass_count": 37,
      "fail_pct": 12.0,
      "non_pass_pct": 26.0
    },
    "wire_limit": {
      "fail_count": 14,
      "partial_count": 0,
      "pass_count": 36,
      "fail_pct": 28.0,
      "non_pass_pct": 28.0
    },
    "crypto_assumptions": {
      "fail_count": 10,
      "partial_count": 10,
      "pass_count": 30,
      "fail_pct": 20.0,
      "non_pass_pct": 40.0
    },
    "txv2_config": {
      "fail_count": 15,
      "partial_count": 2,
      "pass_count": 33,
      "fail_pct": 30.0,
      "non_pass_pct": 34.0
    },
    "sdk_readiness": {
      "fail_count": 11,
      "partial_count": 28,
      "pass_count": 11,
      "fail_pct": 22.0,
      "non_pass_pct": 78.0
    }
  },
  "repos": [
    {
      "name": "LiteSVM",
      "repo": "LiteSVM/litesvm",
      "url": "https://github.com/LiteSVM/litesvm",
      "category": "Core SDKs & Frameworks",
      "stars": 653,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "3caa7675334442278c79137a4479576ef1ab5b83",
      "short_sha": "3caa7675",
      "pushed_at": "2026-12-14",
      "files_scanned": 72,
      "score": 100,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Helius SDK",
      "repo": "helius-labs/helius-sdk",
      "url": "https://github.com/helius-labs/helius-sdk",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 302,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "14f2b37dfc47336517618cd9641698b968aea97a",
      "short_sha": "14f2b37d",
      "pushed_at": "2026-12-15",
      "files_scanned": 175,
      "score": 100,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "SPL Token",
      "repo": "solana-program/token",
      "url": "https://github.com/solana-program/token",
      "category": "Core SDKs & Frameworks",
      "stars": 219,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "a33cf713bb4372a7fdfd530deb43d72db6c5b939",
      "short_sha": "a33cf713",
      "pushed_at": "2026-12-15",
      "files_scanned": 126,
      "score": 100,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Solana Pay",
      "repo": "solana-foundation/pay",
      "url": "https://github.com/solana-foundation/pay",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 1815,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "e5782b1c25fc3007f0d81d84d655a24a56a4b90e",
      "short_sha": "e5782b1c",
      "pushed_at": "2026-12-18",
      "files_scanned": 399,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "rust/bench/src/seeded_session.rs",
              "line": 12,
              "url": "https://github.com/solana-foundation/pay/blob/e5782b1c25fc3007f0d81d84d655a24a56a4b90e/rust/bench/src/seeded_session.rs#L12",
              "snippet": "use ed25519_dalek::SigningKey;"
            },
            {
              "file": "rust/bench/src/wallet.rs",
              "line": 12,
              "url": "https://github.com/solana-foundation/pay/blob/e5782b1c25fc3007f0d81d84d655a24a56a4b90e/rust/bench/src/wallet.rs#L12",
              "snippet": "use ed25519_dalek::SigningKey;"
            },
            {
              "file": "rust/bench/src/session_recovery.rs",
              "line": 587,
              "url": "https://github.com/solana-foundation/pay/blob/e5782b1c25fc3007f0d81d84d655a24a56a4b90e/rust/bench/src/session_recovery.rs#L587",
              "snippet": "let voucher_key = ed25519_dalek::SigningKey::from_bytes(&session_key.seed());"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Yellowstone gRPC",
      "repo": "rpcpool/yellowstone-grpc",
      "url": "https://github.com/rpcpool/yellowstone-grpc",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 1031,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "1d86633e03c6af6bc19d5d4fd8159e8bd3a6f900",
      "short_sha": "1d86633e",
      "pushed_at": "2026-12-15",
      "files_scanned": 105,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/rpcpool/yellowstone-grpc/blob/1d86633e03c6af6bc19d5d4fd8159e8bd3a6f900/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Pinocchio",
      "repo": "anza-xyz/pinocchio",
      "url": "https://github.com/anza-xyz/pinocchio",
      "category": "Core SDKs & Frameworks",
      "stars": 982,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "826e59ed2653001c95c27fa2aa1affca660b494d",
      "short_sha": "826e59ed",
      "pushed_at": "2026-12-18",
      "files_scanned": 162,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/anza-xyz/pinocchio/blob/826e59ed2653001c95c27fa2aa1affca660b494d/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "LayerZero v2",
      "repo": "LayerZero-Labs/LayerZero-v2",
      "url": "https://github.com/LayerZero-Labs/LayerZero-v2",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 808,
      "language": "Move",
      "default_branch": "main",
      "head_sha": "9c741e7f9790639537b1710a203bcdfd73b0b9ac",
      "short_sha": "9c741e7f",
      "pushed_at": "2026-06-29",
      "files_scanned": 255,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "packages/layerzero-v2/solana/anchor-latest/Cargo.toml",
              "line": 1,
              "url": "https://github.com/LayerZero-Labs/LayerZero-v2/blob/9c741e7f9790639537b1710a203bcdfd73b0b9ac/packages/layerzero-v2/solana/anchor-latest/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Carbon Indexer",
      "repo": "sevenlabs-hq/carbon",
      "url": "https://github.com/sevenlabs-hq/carbon",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 652,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "b16c0331bc9eb16345f4646bdd4feef9d528e46c",
      "short_sha": "b16c0331",
      "pushed_at": "2026-12-02",
      "files_scanned": 12058,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/sevenlabs-hq/carbon/blob/b16c0331bc9eb16345f4646bdd4feef9d528e46c/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Jupiter Quote API SDK",
      "repo": "jup-ag/jupiter-quote-api-node",
      "url": "https://github.com/jup-ag/jupiter-quote-api-node",
      "category": "DEXs & Aggregators",
      "stars": 249,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "6dbd33abfaa1f495f28ad122b3c06edf4ce28360",
      "short_sha": "6dbd33ab",
      "pushed_at": "2026-12-15",
      "files_scanned": 23,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "package.json",
              "line": 28,
              "url": "https://github.com/jup-ag/jupiter-quote-api-node/blob/6dbd33abfaa1f495f28ad122b3c06edf4ce28360/package.json#L28",
              "snippet": "\"@solana/web3.js\": \"^1.87.6\","
            }
          ]
        }
      }
    },
    {
      "name": "Jito TS SDK",
      "repo": "jito-labs/jito-ts",
      "url": "https://github.com/jito-labs/jito-ts",
      "category": "Perps, Lending & Staking",
      "stars": 200,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "77e94053c4293de71e100b8b42b592ad7d2e567d",
      "short_sha": "77e94053",
      "pushed_at": "2025-11-01",
      "files_scanned": 30,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "package.json",
              "line": 12,
              "url": "https://github.com/jito-labs/jito-ts/blob/77e94053c4293de71e100b8b42b592ad7d2e567d/package.json#L12",
              "snippet": "\"@solana/web3.js\": \"~1.77.3\","
            }
          ]
        }
      }
    },
    {
      "name": "Metaplex Core",
      "repo": "metaplex-foundation/mpl-core",
      "url": "https://github.com/metaplex-foundation/mpl-core",
      "category": "Core SDKs & Frameworks",
      "stars": 119,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "c85a8f2749db92dba69111b79916df1cf523fded",
      "short_sha": "c85a8f27",
      "pushed_at": "2026-12-16",
      "files_scanned": 443,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "clients/js/package.json",
              "line": 38,
              "url": "https://github.com/metaplex-foundation/mpl-core/blob/c85a8f2749db92dba69111b79916df1cf523fded/clients/js/package.json#L38",
              "snippet": "\"@solana/web3.js\": \"^1.98.2\","
            }
          ]
        }
      }
    },
    {
      "name": "Circle CCTP Solana",
      "repo": "circlefin/solana-cctp-contracts",
      "url": "https://github.com/circlefin/solana-cctp-contracts",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 54,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "ec16e95d28ee47f7832df4203ae07b5981d146fc",
      "short_sha": "ec16e95d",
      "pushed_at": "2026-06-18",
      "files_scanned": 115,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/circlefin/solana-cctp-contracts/blob/ec16e95d28ee47f7832df4203ae07b5981d146fc/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Sanctum Infinity (S)",
      "repo": "igneous-labs/S",
      "url": "https://github.com/igneous-labs/S",
      "category": "Perps, Lending & Staking",
      "stars": 50,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "66de438b9e049aacc193b5795d26ac055d86d770",
      "short_sha": "66de438b",
      "pushed_at": "2025-11-19",
      "files_scanned": 341,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/igneous-labs/S/blob/66de438b9e049aacc193b5795d26ac055d86d770/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Tensor Marketplace",
      "repo": "tensor-foundation/marketplace",
      "url": "https://github.com/tensor-foundation/marketplace",
      "category": "DEXs & Aggregators",
      "stars": 28,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "8be7f2c3d60c18871e0913b5f837408eeb69047d",
      "short_sha": "8be7f2c3",
      "pushed_at": "2025-08-07",
      "files_scanned": 202,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": [
            {
              "file": "clients/anchor/src/shared.ts",
              "line": 41,
              "url": "https://github.com/tensor-foundation/marketplace/blob/8be7f2c3d60c18871e0913b5f837408eeb69047d/clients/anchor/src/shared.ts#L41",
              "snippet": "return getAssociatedTokenAddressSync(mint, owner, true, programId);"
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "clients/anchor/src/token2022.ts",
              "line": 68,
              "url": "https://github.com/tensor-foundation/marketplace/blob/8be7f2c3d60c18871e0913b5f837408eeb69047d/clients/anchor/src/token2022.ts#L68",
              "snippet": "const [approvalAccount] = PublicKey.findProgramAddressSync("
            },
            {
              "file": "clients/anchor/src/token2022.ts",
              "line": 69,
              "url": "https://github.com/tensor-foundation/marketplace/blob/8be7f2c3d60c18871e0913b5f837408eeb69047d/clients/anchor/src/token2022.ts#L69",
              "snippet": "[Buffer.from(\"approve-account\"), mint.toBuffer()],"
            },
            {
              "file": "clients/anchor/src/token2022.ts",
              "line": 80,
              "url": "https://github.com/tensor-foundation/marketplace/blob/8be7f2c3d60c18871e0913b5f837408eeb69047d/clients/anchor/src/token2022.ts#L80",
              "snippet": "const [distributionAccount] = PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "deBridge Solana SDK",
      "repo": "debridge-finance/debridge-solana-sdk",
      "url": "https://github.com/debridge-finance/debridge-solana-sdk",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 8,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "e442dd77f2cab1082a7140be3602314567e4b4b6",
      "short_sha": "e442dd77",
      "pushed_at": "2026-11-03",
      "files_scanned": 13,
      "score": 90,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "example-program/ts-examples/package.json",
              "line": 30,
              "url": "https://github.com/debridge-finance/debridge-solana-sdk/blob/e442dd77f2cab1082a7140be3602314567e4b4b6/example-program/ts-examples/package.json#L30",
              "snippet": "\"@solana/web3.js\": \"1.73.2\","
            }
          ]
        }
      }
    },
    {
      "name": "Solana Wallet Adapter",
      "repo": "anza-xyz/wallet-adapter",
      "url": "https://github.com/anza-xyz/wallet-adapter",
      "category": "Core SDKs & Frameworks",
      "stars": 2036,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "3663416165b9a1af734c451e588b40cacd7091c1",
      "short_sha": "36634161",
      "pushed_at": "2026-10-06",
      "files_scanned": 127,
      "score": 80,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/wallets/unsafe-burner/src/adapter.ts",
              "line": 1,
              "url": "https://github.com/anza-xyz/wallet-adapter/blob/3663416165b9a1af734c451e588b40cacd7091c1/packages/wallets/unsafe-burner/src/adapter.ts#L1",
              "snippet": "import { ed25519 } from '@noble/curves/ed25519';"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "packages/ui/base-ui/package.json",
              "line": 35,
              "url": "https://github.com/anza-xyz/wallet-adapter/blob/3663416165b9a1af734c451e588b40cacd7091c1/packages/ui/base-ui/package.json#L35",
              "snippet": "\"@solana/web3.js\": \"^1.99.0\","
            }
          ]
        }
      }
    },
    {
      "name": "Surfpool",
      "repo": "solana-foundation/surfpool",
      "url": "https://github.com/solana-foundation/surfpool",
      "category": "Core SDKs & Frameworks",
      "stars": 632,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "5064a403991ae1b4ab70ba9755c711c60e15262d",
      "short_sha": "5064a403",
      "pushed_at": "2026-12-18",
      "files_scanned": 156,
      "score": 80,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "crates/core/src/rpc/utils.rs",
              "line": 432,
              "url": "https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/rpc/utils.rs#L432",
              "snippet": "assert!(legacy_error.message.contains(\"max: 1232 bytes\"));"
            },
            {
              "file": "crates/core/src/rpc/utils.rs",
              "line": 442,
              "url": "https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/rpc/utils.rs#L442",
              "snippet": "assert!(v0_error.message.contains(\"max: 1232 bytes\"));"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Supports TxV2 header configuration for priority fees and compute limits.",
          "fix": "",
          "evidence": [
            {
              "file": "crates/core/src/rpc/full.rs",
              "line": 3517,
              "url": "https://github.com/solana-foundation/surfpool/blob/5064a403991ae1b4ab70ba9755c711c60e15262d/crates/core/src/rpc/full.rs#L3517",
              "snippet": "build(TransactionConfig::empty().with_compute_unit_limit(20_000));"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Solana Mobile Wallet Adapter",
      "repo": "solana-mobile/mobile-wallet-adapter",
      "url": "https://github.com/solana-mobile/mobile-wallet-adapter",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 328,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "6dd6f876ca97b6a7b0c56f064c0c3b85ced9c3fd",
      "short_sha": "6dd6f876",
      "pushed_at": "2026-12-18",
      "files_scanned": 83,
      "score": 80,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "js/packages/wallet-standard-mobile/src/wallet.ts",
              "line": 84,
              "url": "https://github.com/solana-mobile/mobile-wallet-adapter/blob/6dd6f876ca97b6a7b0c56f064c0c3b85ced9c3fd/js/packages/wallet-standard-mobile/src/wallet.ts#L84",
              "snippet": "const SIGNATURE_LENGTH_IN_BYTES = 64;"
            },
            {
              "file": "js/packages/wallet-standard-mobile/src/wallet.ts",
              "line": 695,
              "url": "https://github.com/solana-mobile/mobile-wallet-adapter/blob/6dd6f876ca97b6a7b0c56f064c0c3b85ced9c3fd/js/packages/wallet-standard-mobile/src/wallet.ts#L695",
              "snippet": "return { signedMessage: signedMessage, signature: signedMessage.slice(-SIGNATURE_LENGTH_IN_BY..."
            },
            {
              "file": "js/packages/wallet-standard-mobile/src/wallet.ts",
              "line": 1302,
              "url": "https://github.com/solana-mobile/mobile-wallet-adapter/blob/6dd6f876ca97b6a7b0c56f064c0c3b85ced9c3fd/js/packages/wallet-standard-mobile/src/wallet.ts#L1302",
              "snippet": "return { signedMessage: signedMessage, signature: signedMessage.slice(-SIGNATURE_LENGTH_IN_BY..."
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Turnkey SDK",
      "repo": "tkhq/sdk",
      "url": "https://github.com/tkhq/sdk",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 104,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "2b124645504b506d349432277d2c6f2a9dcb49d4",
      "short_sha": "2b124645",
      "pushed_at": "2026-12-18",
      "files_scanned": 374,
      "score": 80,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/spark/src/utils.ts",
              "line": 57,
              "url": "https://github.com/tkhq/sdk/blob/2b124645504b506d349432277d2c6f2a9dcb49d4/packages/spark/src/utils.ts#L57",
              "snippet": "if (signature.length === 64) {"
            },
            {
              "file": "packages/crypto/src/turnkey.ts",
              "line": 28,
              "url": "https://github.com/tkhq/sdk/blob/2b124645504b506d349432277d2c6f2a9dcb49d4/packages/crypto/src/turnkey.ts#L28",
              "snippet": "import { ed25519 } from \"@noble/curves/ed25519\";"
            },
            {
              "file": "packages/crypto/src/webhooks.ts",
              "line": 1,
              "url": "https://github.com/tkhq/sdk/blob/2b124645504b506d349432277d2c6f2a9dcb49d4/packages/crypto/src/webhooks.ts#L1",
              "snippet": "import { ed25519 } from \"@noble/curves/ed25519\";"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Marinade TS SDK",
      "repo": "marinade-finance/marinade-ts-sdk",
      "url": "https://github.com/marinade-finance/marinade-ts-sdk",
      "category": "Perps, Lending & Staking",
      "stars": 24,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "2efdde6bc558789d73844eedd43ed8755cb786c9",
      "short_sha": "2efdde6b",
      "pushed_at": "2026-12-04",
      "files_scanned": 35,
      "score": 80,
      "grade": "READY",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "src/marinade-state/marinade-state.ts",
              "line": 100,
              "url": "https://github.com/marinade-finance/marinade-ts-sdk/blob/2efdde6bc558789d73844eedd43ed8755cb786c9/src/marinade-state/marinade-state.ts#L100",
              "snippet": "validatorVoteAddress.toBuffer(),"
            },
            {
              "file": "src/marinade-state/marinade-state.ts",
              "line": 122,
              "url": "https://github.com/marinade-finance/marinade-ts-sdk/blob/2efdde6bc558789d73844eedd43ed8755cb786c9/src/marinade-state/marinade-state.ts#L122",
              "snippet": "const [result] = web3.PublicKey.findProgramAddressSync("
            },
            {
              "file": "src/marinade-state/marinade-state.ts",
              "line": 124,
              "url": "https://github.com/marinade-finance/marinade-ts-sdk/blob/2efdde6bc558789d73844eedd43ed8755cb786c9/src/marinade-state/marinade-state.ts#L124",
              "snippet": "marinadeStateAddress.toBuffer(),"
            }
          ]
        }
      }
    },
    {
      "name": "Raydium SDK V2",
      "repo": "raydium-io/raydium-sdk-V2",
      "url": "https://github.com/raydium-io/raydium-sdk-V2",
      "category": "DEXs & Aggregators",
      "stars": 356,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "e7e5cabe9e3befbb80f96bb36f0a54f445dba029",
      "short_sha": "e7e5cabe",
      "pushed_at": "2026-12-04",
      "files_scanned": 131,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Optionally injects legacy ComputeBudgetProgram instructions (which silently pay 0 priority fee inside TxV2).",
          "fix": "Emit TxV2 header priority-fee config (TransactionV2.setConfig) when building TxV2 transactions instead of ComputeBudgetProgram.",
          "evidence": [
            {
              "file": "src/common/txTool/txUtils.ts",
              "line": 40,
              "url": "https://github.com/raydium-io/raydium-sdk-V2/blob/e7e5cabe9e3befbb80f96bb36f0a54f445dba029/src/common/txTool/txUtils.ts#L40",
              "snippet": "ins.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: config.microLamports }));"
            },
            {
              "file": "src/common/txTool/txUtils.ts",
              "line": 44,
              "url": "https://github.com/raydium-io/raydium-sdk-V2/blob/e7e5cabe9e3befbb80f96bb36f0a54f445dba029/src/common/txTool/txUtils.ts#L44",
              "snippet": "ins.push(ComputeBudgetProgram.setComputeUnitLimit({ units: config.units }));"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "src/marshmallow/index.ts",
              "line": 140,
              "url": "https://github.com/raydium-io/raydium-sdk-V2/blob/e7e5cabe9e3befbb80f96bb36f0a54f445dba029/src/marshmallow/index.ts#L140",
              "snippet": "(key: PublicKey) => key.toBuffer(),"
            },
            {
              "file": "src/common/pda.ts",
              "line": 15,
              "url": "https://github.com/raydium-io/raydium-sdk-V2/blob/e7e5cabe9e3befbb80f96bb36f0a54f445dba029/src/common/pda.ts#L15",
              "snippet": "[owner.toBuffer(), (programId ?? TOKEN_PROGRAM_ID).toBuffer(), mint.toBuffer()],"
            },
            {
              "file": "src/common/txTool/txUtils.ts",
              "line": 207,
              "url": "https://github.com/raydium-io/raydium-sdk-V2/blob/e7e5cabe9e3befbb80f96bb36f0a54f445dba029/src/common/txTool/txUtils.ts#L207",
              "snippet": "const [publicKey, nonce] = PublicKey.findProgramAddressSync(seeds, programId);"
            }
          ]
        }
      }
    },
    {
      "name": "Mollusk SVM",
      "repo": "anza-xyz/mollusk",
      "url": "https://github.com/anza-xyz/mollusk",
      "category": "Core SDKs & Frameworks",
      "stars": 313,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "46ba00e2e805925d90a60d3eedaadf631d5b79c4",
      "short_sha": "46ba00e2",
      "pushed_at": "2026-12-16",
      "files_scanned": 53,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "harness/src/program.rs",
              "line": 41,
              "url": "https://github.com/anza-xyz/mollusk/blob/46ba00e2e805925d90a60d3eedaadf631d5b79c4/harness/src/program.rs#L41",
              "snippet": "ed25519_program::ID as ED25519_PROGRAM, secp256k1_program::ID as SECP256K1_PROGRAM,"
            },
            {
              "file": "harness/src/program.rs",
              "line": 48,
              "url": "https://github.com/anza-xyz/mollusk/blob/46ba00e2e805925d90a60d3eedaadf631d5b79c4/harness/src/program.rs#L48",
              "snippet": "ED25519_PROGRAM | SECP256K1_PROGRAM | SECP256R1_PROGRAM"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/anza-xyz/mollusk/blob/46ba00e2e805925d90a60d3eedaadf631d5b79c4/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Yellowstone Vixen (Shipstern)",
      "repo": "solana-rpc/shipstern",
      "url": "https://github.com/solana-rpc/shipstern",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 270,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "24032a84dfc4a86476490715e50c5f53bf3a8a09",
      "short_sha": "24032a84",
      "pushed_at": "2026-12-17",
      "files_scanned": 114,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "crates/jetstreamer-source/src/lib.rs",
              "line": 2472,
              "url": "https://github.com/solana-rpc/shipstern/blob/24032a84dfc4a86476490715e50c5f53bf3a8a09/crates/jetstreamer-source/src/lib.rs#L2472",
              "snippet": "\"corpus must keep transactions above the old 1232-byte cap\""
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Supports TxV2 header configuration for priority fees and compute limits.",
          "fix": "",
          "evidence": [
            {
              "file": "crates/jetstreamer-source/src/lib.rs",
              "line": 2272,
              "url": "https://github.com/solana-rpc/shipstern/blob/24032a84dfc4a86476490715e50c5f53bf3a8a09/crates/jetstreamer-source/src/lib.rs#L2272",
              "snippet": "TransactionConfig::empty().with_priority_fee(9_000),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/solana-rpc/shipstern/blob/24032a84dfc4a86476490715e50c5f53bf3a8a09/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Metaplex Umi",
      "repo": "metaplex-foundation/umi",
      "url": "https://github.com/metaplex-foundation/umi",
      "category": "Core SDKs & Frameworks",
      "stars": 243,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "f442dabbe69d5e43cdb0e61e9703268b6ec227fe",
      "short_sha": "f442dabb",
      "pushed_at": "2026-12-18",
      "files_scanned": 243,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "packages/umi/src/Transaction.ts",
              "line": 10,
              "url": "https://github.com/metaplex-foundation/umi/blob/f442dabbe69d5e43cdb0e61e9703268b6ec227fe/packages/umi/src/Transaction.ts#L10",
              "snippet": "export const TRANSACTION_SIZE_LIMIT = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/umi-web3js-adapters/src/Transaction.ts",
              "line": 8,
              "url": "https://github.com/metaplex-foundation/umi/blob/f442dabbe69d5e43cdb0e61e9703268b6ec227fe/packages/umi-web3js-adapters/src/Transaction.ts#L8",
              "snippet": "SIGNATURE_LENGTH_IN_BYTES,"
            },
            {
              "file": "packages/umi-web3js-adapters/src/Transaction.ts",
              "line": 71,
              "url": "https://github.com/metaplex-foundation/umi/blob/f442dabbe69d5e43cdb0e61e9703268b6ec227fe/packages/umi-web3js-adapters/src/Transaction.ts#L71",
              "snippet": "signatures.push(signature ?? new Uint8Array(SIGNATURE_LENGTH_IN_BYTES));"
            },
            {
              "file": "packages/umi-eddsa-web3js/rollup.config.js",
              "line": 6,
              "url": "https://github.com/metaplex-foundation/umi/blob/f442dabbe69d5e43cdb0e61e9703268b6ec227fe/packages/umi-eddsa-web3js/rollup.config.js#L6",
              "snippet": "additionalExternals: ['@noble/curves/ed25519'],"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Solana Wallet Standard",
      "repo": "anza-xyz/wallet-standard",
      "url": "https://github.com/anza-xyz/wallet-standard",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 138,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "c4d06f9f2668ebec3f2747c9fcf5e2382a2fc36f",
      "short_sha": "c4d06f9f",
      "pushed_at": "2026-10-05",
      "files_scanned": 36,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/core/util/src/signMessage.ts",
              "line": 1,
              "url": "https://github.com/anza-xyz/wallet-standard/blob/c4d06f9f2668ebec3f2747c9fcf5e2382a2fc36f/packages/core/util/src/signMessage.ts#L1",
              "snippet": "import { ed25519 } from '@noble/curves/ed25519';"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Depends on legacy @solana/web3.js v1, though no direct .toBuffer() or findProgramAddressSync() calls were found.",
          "fix": "Upgrade dependency from @solana/web3.js v1 to @solana/kit or web3.js v4 for native TxV2 and ML-DSA support.",
          "evidence": [
            {
              "file": "packages/wallets/ghost/package.json",
              "line": 30,
              "url": "https://github.com/anza-xyz/wallet-standard/blob/c4d06f9f2668ebec3f2747c9fcf5e2382a2fc36f/packages/wallets/ghost/package.json#L30",
              "snippet": "\"@solana/web3.js\": \"^1.98.0\","
            }
          ]
        }
      }
    },
    {
      "name": "Save / Solend Program",
      "repo": "solendprotocol/solana-program-library",
      "url": "https://github.com/solendprotocol/solana-program-library",
      "category": "Perps, Lending & Staking",
      "stars": 115,
      "language": "Rust",
      "default_branch": "mainnet",
      "head_sha": "d04ce00bbf4356c4fd32b3be38eb9760b696bb3e",
      "short_sha": "d04ce00b",
      "pushed_at": "2026-02-04",
      "files_scanned": 24,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "token-lending/cli/src/main.rs",
              "line": 1656,
              "url": "https://github.com/solendprotocol/solana-program-library/blob/d04ce00bbf4356c4fd32b3be38eb9760b696bb3e/token-lending/cli/src/main.rs#L1656",
              "snippet": "let mut instructions = vec![ComputeBudgetInstruction::set_compute_unit_price(30101)];"
            },
            {
              "file": "token-lending/cli/src/main.rs",
              "line": 2374,
              "url": "https://github.com/solendprotocol/solana-program-library/blob/d04ce00bbf4356c4fd32b3be38eb9760b696bb3e/token-lending/cli/src/main.rs#L2374",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(30101),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/solendprotocol/solana-program-library/blob/d04ce00bbf4356c4fd32b3be38eb9760b696bb3e/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Phoenix SDK",
      "repo": "Ellipsis-Labs/phoenix-sdk",
      "url": "https://github.com/Ellipsis-Labs/phoenix-sdk",
      "category": "DEXs & Aggregators",
      "stars": 99,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "d722fc16c33feadec99f7d7b01c3ac4e12e44e75",
      "short_sha": "d722fc16",
      "pushed_at": "2026-02-04",
      "files_scanned": 92,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 2+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "typescript/phoenix-sdk/src/utils/genericTokenMint.ts",
              "line": 52,
              "url": "https://github.com/Ellipsis-Labs/phoenix-sdk/blob/d722fc16c33feadec99f7d7b01c3ac4e12e44e75/typescript/phoenix-sdk/src/utils/genericTokenMint.ts#L52",
              "snippet": "const tokenAccount = splToken.getAssociatedTokenAddressSync("
            },
            {
              "file": "typescript/phoenix-sdk/src/utils/token.ts",
              "line": 14,
              "url": "https://github.com/Ellipsis-Labs/phoenix-sdk/blob/d722fc16c33feadec99f7d7b01c3ac4e12e44e75/typescript/phoenix-sdk/src/utils/token.ts#L14",
              "snippet": "const associatedTokenAccountAddress = await getAssociatedTokenAddress("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "typescript/phoenix-sdk/src/index.ts",
              "line": 33,
              "url": "https://github.com/Ellipsis-Labs/phoenix-sdk/blob/d722fc16c33feadec99f7d7b01c3ac4e12e44e75/typescript/phoenix-sdk/src/index.ts#L33",
              "snippet": "return PublicKey.findProgramAddressSync([Buffer.from(\"log\")], PROGRAM_ID)[0];"
            },
            {
              "file": "typescript/phoenix-sdk/src/utils/seatManager.ts",
              "line": 57,
              "url": "https://github.com/Ellipsis-Labs/phoenix-sdk/blob/d722fc16c33feadec99f7d7b01c3ac4e12e44e75/typescript/phoenix-sdk/src/utils/seatManager.ts#L57",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "typescript/phoenix-sdk/src/utils/seatManager.ts",
              "line": 58,
              "url": "https://github.com/Ellipsis-Labs/phoenix-sdk/blob/d722fc16c33feadec99f7d7b01c3ac4e12e44e75/typescript/phoenix-sdk/src/utils/seatManager.ts#L58",
              "snippet": "[market.toBuffer()],"
            }
          ]
        }
      }
    },
    {
      "name": "Kamino Lend SDK",
      "repo": "Kamino-Finance/klend-sdk",
      "url": "https://github.com/Kamino-Finance/klend-sdk",
      "category": "Perps, Lending & Staking",
      "stars": 60,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6",
      "short_sha": "6a26d6f1",
      "pushed_at": "2026-10-20",
      "files_scanned": 619,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "src/classes/action.ts",
              "line": 357,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/action.ts#L357",
              "snippet": "getAssociatedTokenAddress("
            },
            {
              "file": "src/classes/action.ts",
              "line": 363,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/action.ts#L363",
              "snippet": "getAssociatedTokenAddress("
            },
            {
              "file": "src/classes/action.ts",
              "line": 1713,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/action.ts#L1713",
              "snippet": "const userSourceCollateralTa = await getAssociatedTokenAddress(reserve.getCTokenMint(), owner..."
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "src/classes/market.ts",
              "line": 1114,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/market.ts#L1114",
              "snippet": "bytes: base58Decoder.decode(new BN(tag).toBuffer()) as Base58EncodedBytes,"
            },
            {
              "file": "src/classes/market.ts",
              "line": 1189,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/market.ts#L1189",
              "snippet": "bytes: base58Decoder.decode(new BN(tag).toBuffer()) as Base58EncodedBytes,"
            },
            {
              "file": "src/classes/market.ts",
              "line": 1251,
              "url": "https://github.com/Kamino-Finance/klend-sdk/blob/6a26d6f1b5afb29953ffd139ee8c0c4ca5f26ce6/src/classes/market.ts#L1251",
              "snippet": "bytes: base58Decoder.decode(new BN(tag).toBuffer()) as Base58EncodedBytes,"
            }
          ]
        }
      }
    },
    {
      "name": "Ledger Solana App",
      "repo": "LedgerHQ/app-solana",
      "url": "https://github.com/LedgerHQ/app-solana",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 47,
      "language": "C",
      "default_branch": "master",
      "head_sha": "b53591062dca08c5440f59d978da44f69291a982",
      "short_sha": "b5359106",
      "pushed_at": "2026-12-07",
      "files_scanned": 195,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "src/ed25519_helpers.c",
              "line": 13,
              "url": "https://github.com/LedgerHQ/app-solana/blob/b53591062dca08c5440f59d978da44f69291a982/src/ed25519_helpers.c#L13",
              "snippet": "result = cx_ecpoint_alloc(&point, CX_CURVE_Ed25519);"
            },
            {
              "file": "src/utils.c",
              "line": 20,
              "url": "https://github.com/LedgerHQ/app-solana/blob/b53591062dca08c5440f59d978da44f69291a982/src/utils.c#L20",
              "snippet": "CX_CURVE_Ed25519,"
            },
            {
              "file": "src/utils.c",
              "line": 146,
              "url": "https://github.com/LedgerHQ/app-solana/blob/b53591062dca08c5440f59d978da44f69291a982/src/utils.c#L146",
              "snippet": "CX_CURVE_Ed25519,"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "tools/apdu_generator/Cargo.toml",
              "line": 1,
              "url": "https://github.com/LedgerHQ/app-solana/blob/b53591062dca08c5440f59d978da44f69291a982/tools/apdu_generator/Cargo.toml#L1",
              "snippet": "[package]"
            }
          ]
        }
      }
    },
    {
      "name": "Kamino Liquidity SDK",
      "repo": "Kamino-Finance/kliquidity-sdk",
      "url": "https://github.com/Kamino-Finance/kliquidity-sdk",
      "category": "Perps, Lending & Staking",
      "stars": 8,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "f1ad21b4dea987dc3b5e17b615550d195d3d2934",
      "short_sha": "f1ad21b4",
      "pushed_at": "2026-12-15",
      "files_scanned": 387,
      "score": 70,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "src/Kamino.ts",
              "line": 3089,
              "url": "https://github.com/Kamino-Finance/kliquidity-sdk/blob/f1ad21b4dea987dc3b5e17b615550d195d3d2934/src/Kamino.ts#L3089",
              "snippet": "getAssociatedTokenAddress(strategyState.strategy.sharesMint, owner.address),"
            },
            {
              "file": "src/Kamino.ts",
              "line": 3090,
              "url": "https://github.com/Kamino-Finance/kliquidity-sdk/blob/f1ad21b4dea987dc3b5e17b615550d195d3d2934/src/Kamino.ts#L3090",
              "snippet": "getAssociatedTokenAddress("
            },
            {
              "file": "src/Kamino.ts",
              "line": 3095,
              "url": "https://github.com/Kamino-Finance/kliquidity-sdk/blob/f1ad21b4dea987dc3b5e17b615550d195d3d2934/src/Kamino.ts#L3095",
              "snippet": "getAssociatedTokenAddress("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "src/utils/raydiumSdkCompat.ts",
              "line": 36,
              "url": "https://github.com/Kamino-Finance/kliquidity-sdk/blob/f1ad21b4dea987dc3b5e17b615550d195d3d2934/src/utils/raydiumSdkCompat.ts#L36",
              "snippet": "const [publicKey, nonce] = PublicKey.findProgramAddressSync("
            },
            {
              "file": "src/utils/raydiumSdkCompat.ts",
              "line": 39,
              "url": "https://github.com/Kamino-Finance/kliquidity-sdk/blob/f1ad21b4dea987dc3b5e17b615550d195d3d2934/src/utils/raydiumSdkCompat.ts#L39",
              "snippet": "poolId.toBuffer(),"
            }
          ]
        }
      }
    },
    {
      "name": "Anchor Framework",
      "repo": "otter-sec/anchor",
      "url": "https://github.com/otter-sec/anchor",
      "category": "Core SDKs & Frameworks",
      "stars": 5175,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "bcc23b3d53cddae86db1a5aebe1d4ff758199cfc",
      "short_sha": "bcc23b3d",
      "pushed_at": "2026-12-10",
      "files_scanned": 405,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "cli/src/lib.rs",
              "line": 1244,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/cli/src/lib.rs#L1244",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(priority_fee),"
            },
            {
              "file": "cli/src/program.rs",
              "line": 291,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/cli/src/program.rs#L291",
              "snippet": "ixs.push(ComputeBudgetInstruction::set_compute_unit_price(price));"
            },
            {
              "file": "cli/src/program.rs",
              "line": 2869,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/cli/src/program.rs#L2869",
              "snippet": "initial_instructions.push(ComputeBudgetInstruction::set_compute_unit_price(price));"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "ts/packages/anchor/src/idl.ts",
              "line": 364,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/ts/packages/anchor/src/idl.ts#L364",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "ts/packages/anchor/src/idl.ts",
              "line": 366,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/ts/packages/anchor/src/idl.ts#L366",
              "snippet": "programId.toBuffer(),"
            },
            {
              "file": "ts/packages/anchor/src/coder/system/instruction.ts",
              "line": 115,
              "url": "https://github.com/otter-sec/anchor/blob/bcc23b3d53cddae86db1a5aebe1d4ff758199cfc/ts/packages/anchor/src/coder/system/instruction.ts#L115",
              "snippet": "createAccount: { lamports, space, owner: owner.toBuffer() },"
            }
          ]
        }
      }
    },
    {
      "name": "Solana Web3.js",
      "repo": "solana-foundation/solana-web3.js",
      "url": "https://github.com/solana-foundation/solana-web3.js",
      "category": "Core SDKs & Frameworks",
      "stars": 2780,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "17a6f87a6a1b6aa19b6d6cf3418c5fc17c5b4ee7",
      "short_sha": "17a6f87a",
      "pushed_at": "2026-12-19",
      "files_scanned": 98,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "packages/web3.js/src/transaction/constants.ts",
              "line": 8,
              "url": "https://github.com/solana-foundation/solana-web3.js/blob/17a6f87a6a1b6aa19b6d6cf3418c5fc17c5b4ee7/packages/web3.js/src/transaction/constants.ts#L8",
              "snippet": "export const PACKET_DATA_SIZE = 1280 - 40 - 8;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/web3.js/src/connection.ts",
              "line": 3970,
              "url": "https://github.com/solana-foundation/solana-web3.js/blob/17a6f87a6a1b6aa19b6d6cf3418c5fc17c5b4ee7/packages/web3.js/src/connection.ts#L3970",
              "snippet": "assert(decodedSignature.length === 64, 'signature has invalid length');"
            },
            {
              "file": "packages/web3.js/src/kit-adapters/signing.ts",
              "line": 13,
              "url": "https://github.com/solana-foundation/solana-web3.js/blob/17a6f87a6a1b6aa19b6d6cf3418c5fc17c5b4ee7/packages/web3.js/src/kit-adapters/signing.ts#L13",
              "snippet": "import {SIGNATURE_LENGTH_IN_BYTES} from '../transaction/constants';"
            },
            {
              "file": "packages/web3.js/src/kit-adapters/signing.ts",
              "line": 92,
              "url": "https://github.com/solana-foundation/solana-web3.js/blob/17a6f87a6a1b6aa19b6d6cf3418c5fc17c5b4ee7/packages/web3.js/src/kit-adapters/signing.ts#L92",
              "snippet": "signature.byteLength === SIGNATURE_LENGTH_IN_BYTES,"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Firedancer Validator",
      "repo": "firedancer-io/firedancer",
      "url": "https://github.com/firedancer-io/firedancer",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 1584,
      "language": "C",
      "default_branch": "main",
      "head_sha": "c1c84d9128907024a4fa3554debe7f1c72121029",
      "short_sha": "c1c84d91",
      "pushed_at": "2026-12-18",
      "files_scanned": 1558,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "src/disco/repair/fd_rserve_tile.c",
              "line": 33,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/disco/repair/fd_rserve_tile.c#L33",
              "snippet": "#define FD_RSERVE_MAX_PACKET_SIZE 1232"
            },
            {
              "file": "src/disco/events/generated/fd_event_gen.h",
              "line": 21,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/disco/events/generated/fd_event_gen.h#L21",
              "snippet": "ulong signed_txn_len; /* Length of signed_txn (<= 1232) */"
            },
            {
              "file": "src/ballet/txn/fd_txn.h",
              "line": 43,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/ballet/txn/fd_txn.h#L43",
              "snippet": "only transaction format that supports an MTU greater than 1232"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "src/choreo/votor/fd_vote_history_serde.c",
              "line": 64,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/choreo/votor/fd_vote_history_serde.c#L64",
              "snippet": "if( FD_UNLIKELY( FD_ED25519_SUCCESS!=fd_ed25519_verify( buf+FD_VOTE_HISTORY_SERDE_DATA_OFF, d..."
            },
            {
              "file": "src/waltz/tls/fd_tls.c",
              "line": 975,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/waltz/tls/fd_tls.c#L975",
              "snippet": "int sig_err = fd_ed25519_verify( sign_msg, FD_TLS_CV_SIGN_SZ, vfy->signature, pubkey, sha512 );"
            },
            {
              "file": "src/disco/repair/fd_rserve_tile.c",
              "line": 237,
              "url": "https://github.com/firedancer-io/firedancer/blob/c1c84d9128907024a4fa3554debe7f1c72121029/src/disco/repair/fd_rserve_tile.c#L237",
              "snippet": "if( FD_UNLIKELY( FD_ED25519_SUCCESS!=fd_ed25519_verify( pong.hash.uc, 32UL, signature, from.u..."
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "No @solana/kit or ML-DSA dependency detected yet.",
          "fix": "Adopt @solana/kit or web3.js v4 with TxV2 support.",
          "evidence": []
        }
      }
    },
    {
      "name": "Anza Kit (@solana/kit)",
      "repo": "anza-xyz/kit",
      "url": "https://github.com/anza-xyz/kit",
      "category": "Core SDKs & Frameworks",
      "stars": 707,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "a2b4711f293156f3acd5099095d2d44b6d0b372f",
      "short_sha": "a2b4711f",
      "pushed_at": "2026-12-18",
      "files_scanned": 904,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "packages/offchain-messages/src/message-v0.ts",
              "line": 16,
              "url": "https://github.com/anza-xyz/kit/blob/a2b4711f293156f3acd5099095d2d44b6d0b372f/packages/offchain-messages/src/message-v0.ts#L16",
              "snippet": "const MAX_HARDWARE_WALLET_SIGNABLE_MESSAGE_BYTES = 1232;"
            },
            {
              "file": "packages/transactions/src/transaction-size-limits.ts",
              "line": 14,
              "url": "https://github.com/anza-xyz/kit/blob/a2b4711f293156f3acd5099095d2d44b6d0b372f/packages/transactions/src/transaction-size-limits.ts#L14",
              "snippet": "export const LEGACY_TRANSACTION_SIZE_LIMIT = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/keys/src/signatures.ts",
              "line": 67,
              "url": "https://github.com/anza-xyz/kit/blob/a2b4711f293156f3acd5099095d2d44b6d0b372f/packages/keys/src/signatures.ts#L67",
              "snippet": "putativeSignature.length < 64 ||"
            },
            {
              "file": "packages/keys/src/signatures.ts",
              "line": 145,
              "url": "https://github.com/anza-xyz/kit/blob/a2b4711f293156f3acd5099095d2d44b6d0b372f/packages/keys/src/signatures.ts#L145",
              "snippet": "putativeSignature.length < 64 ||"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Anza Solana SDK",
      "repo": "anza-xyz/solana-sdk",
      "url": "https://github.com/anza-xyz/solana-sdk",
      "category": "Core SDKs & Frameworks",
      "stars": 269,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "c64de3982894f2f52d21ce84d89b7eae54fb2424",
      "short_sha": "c64de398",
      "pushed_at": "2026-12-18",
      "files_scanned": 309,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "packet/src/lib.rs",
              "line": 39,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/packet/src/lib.rs#L39",
              "snippet": "static_assertions::const_assert_eq!(PACKET_DATA_SIZE, 1232);"
            },
            {
              "file": "packet/src/lib.rs",
              "line": 44,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/packet/src/lib.rs#L44",
              "snippet": "pub const PACKET_DATA_SIZE: usize = 1280 - 40 - 8;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "sdk/src/lib.rs",
              "line": 46,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/sdk/src/lib.rs#L46",
              "snippet": "declare_sysvar_id, ed25519_program, epoch_rewards, epoch_schedule, fee_calculator,"
            },
            {
              "file": "ed25519-program/src/lib.rs",
              "line": 54,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/ed25519-program/src/lib.rs#L54",
              "snippet": "program_id: solana_sdk_ids::ed25519_program::id(),"
            },
            {
              "file": "ed25519-program/src/lib.rs",
              "line": 105,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/ed25519-program/src/lib.rs#L105",
              "snippet": "program_id: solana_sdk_ids::ed25519_program::id(),"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Supports TxV2 header configuration for priority fees and compute limits.",
          "fix": "",
          "evidence": [
            {
              "file": "message/src/versions/v1/message.rs",
              "line": 1176,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/message/src/versions/v1/message.rs#L1176",
              "snippet": "expected.extend_from_slice(&0u32.to_le_bytes()); // ConfigMask = 0"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/anza-xyz/solana-sdk/blob/c64de3982894f2f52d21ce84d89b7eae54fb2424/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Switchboard Solana SDK",
      "repo": "switchboard-xyz/solana-sdk",
      "url": "https://github.com/switchboard-xyz/solana-sdk",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 114,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "2121341f9b4ac6afb2be9132a1db7a04d440fa22",
      "short_sha": "2121341f",
      "pushed_at": "2026-08-26",
      "files_scanned": 70,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "src/solana_compat.rs",
              "line": 76,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/solana_compat.rs#L76",
              "snippet": "pub use solana_program_v2::{ed25519_program, hash};"
            },
            {
              "file": "src/solana_compat.rs",
              "line": 80,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/solana_compat.rs#L80",
              "snippet": "pub use solana_program::{ed25519_program, hash};"
            },
            {
              "file": "src/sysvar/ix_sysvar.rs",
              "line": 3,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/sysvar/ix_sysvar.rs#L3",
              "snippet": "use crate::solana_compat::ed25519_program::ID as ED25519_PROGRAM_ID;"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "src/client/transaction_builder.rs",
              "line": 400,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/client/transaction_builder.rs#L400",
              "snippet": "pre_ixs.push(ComputeBudgetInstruction::set_compute_unit_limit("
            },
            {
              "file": "src/client/transaction_builder.rs",
              "line": 406,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/client/transaction_builder.rs#L406",
              "snippet": "pre_ixs.push(ComputeBudgetInstruction::set_compute_unit_price("
            },
            {
              "file": "src/client/utils.rs",
              "line": 40,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/src/client/utils.rs#L40",
              "snippet": "let compute_budget_ix = ComputeBudgetInstruction::set_compute_unit_limit(cus);"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/switchboard-xyz/solana-sdk/blob/2121341f9b4ac6afb2be9132a1db7a04d440fa22/Cargo.toml#L1",
              "snippet": "[package]"
            }
          ]
        }
      }
    },
    {
      "name": "Jito StakeNet",
      "repo": "jito-foundation/stakenet",
      "url": "https://github.com/jito-foundation/stakenet",
      "category": "Perps, Lending & Staking",
      "stars": 93,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "cad5228658cd5530a6039c5b3534175613ecb7a8",
      "short_sha": "cad52286",
      "pushed_at": "2026-12-02",
      "files_scanned": 229,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "keepers/stakenet-keeper/src/entries/gossip_entry.rs",
              "line": 155,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/keepers/stakenet-keeper/src/entries/gossip_entry.rs#L155",
              "snippet": "program_id: solana_program::ed25519_program::id(),"
            },
            {
              "file": "keepers/stakenet-keeper/src/operations/gossip_upload.rs",
              "line": 506,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/keepers/stakenet-keeper/src/operations/gossip_upload.rs#L506",
              "snippet": "program_id: solana_program::ed25519_program::id(),"
            },
            {
              "file": "programs/validator-history/src/instructions/copy_gossip_contact_info.rs",
              "line": 66,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/programs/validator-history/src/instructions/copy_gossip_contact_info.rs#L66",
              "snippet": "if verify_instruction.program_id != solana_program::ed25519_program::ID {"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "sdk/src/utils/transactions.rs",
              "line": 90,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/sdk/src/utils/transactions.rs#L90",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_limit(max_cu_per_tx),"
            },
            {
              "file": "sdk/src/utils/transactions.rs",
              "line": 91,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/sdk/src/utils/transactions.rs#L91",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(priority_fee_in_microlamports),"
            },
            {
              "file": "sdk/src/utils/transactions.rs",
              "line": 747,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/sdk/src/utils/transactions.rs#L747",
              "snippet": "tx.push(ComputeBudgetInstruction::set_compute_unit_limit("
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/jito-foundation/stakenet/blob/cad5228658cd5530a6039c5b3534175613ecb7a8/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Agave Edgenet (PQ Baseline)",
      "repo": "apfitzge/agave",
      "url": "https://github.com/apfitzge/agave",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 4,
      "language": "Rust",
      "default_branch": "pq_tx_sdk_integration",
      "head_sha": "6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7",
      "short_sha": "6f54b247",
      "pushed_at": "2026-12-18",
      "files_scanned": 1134,
      "score": 60,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "runtime-transaction/src/transaction_limits.rs",
              "line": 19,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/runtime-transaction/src/transaction_limits.rs#L19",
              "snippet": "const MAX_LEGACY_AND_V0_TRANSACTION_SIZE: usize = 1232;"
            },
            {
              "file": "rpc/src/rpc.rs",
              "line": 3866,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/rpc/src/rpc.rs#L3866",
              "snippet": "const MAX_BASE64_LEGACY_SIZE: usize = 1644; // ceil(1232 / 3) * 4"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "Includes ML-DSA / post-quantum cryptographic primitives or scheme support.",
          "fix": "",
          "evidence": [
            {
              "file": "perf/src/sigverify.rs",
              "line": 157,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/perf/src/sigverify.rs#L157",
              "snippet": "let ml_dsa = MlDsa44Keypair::from_seed(&[7; 32]);"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "runtime/src/prioritization_fee_cache.rs",
              "line": 480,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/runtime/src/prioritization_fee_cache.rs#L480",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(compute_unit_price),"
            },
            {
              "file": "svm/src/transaction_processor.rs",
              "line": 2553,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/svm/src/transaction_processor.rs#L2553",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_limit(2000u32),"
            },
            {
              "file": "svm/src/transaction_processor.rs",
              "line": 2554,
              "url": "https://github.com/apfitzge/agave/blob/6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7/svm/src/transaction_processor.rs#L2554",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(1_000_000_000),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PASS",
          "points": 20,
          "summary": "Uses @solana/kit, web3.js v2+/v4, or ML-DSA crates with no legacy web3.js v1 breaking calls.",
          "fix": "",
          "evidence": []
        }
      }
    },
    {
      "name": "Meteora DLMM SDK",
      "repo": "MeteoraAg/dlmm-sdk",
      "url": "https://github.com/MeteoraAg/dlmm-sdk",
      "category": "DEXs & Aggregators",
      "stars": 315,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "d495a3238c740ad40cee668d126efde19a769b8c",
      "short_sha": "d495a323",
      "pushed_at": "2026-12-18",
      "files_scanned": 130,
      "score": 50,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 3+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "ts-client/src/dlmm/index.ts",
              "line": 6658,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/index.ts#L6658",
              "snippet": "const seederTokenX = getAssociatedTokenAddressSync("
            },
            {
              "file": "ts-client/src/dlmm/index.ts",
              "line": 6665,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/index.ts#L6665",
              "snippet": "const seederTokenY = getAssociatedTokenAddressSync("
            },
            {
              "file": "ts-client/src/dlmm/index.ts",
              "line": 6672,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/index.ts#L6672",
              "snippet": "const ownerTokenX = getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "market_making/src/core.rs",
              "line": 238,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/market_making/src/core.rs#L238",
              "snippet": "vec![ComputeBudgetInstruction::set_compute_unit_limit(1_400_000)];"
            },
            {
              "file": "market_making/src/core.rs",
              "line": 480,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/market_making/src/core.rs#L480",
              "snippet": "let compute_budget_ix = ComputeBudgetInstruction::set_compute_unit_limit(1_400_000);"
            },
            {
              "file": "market_making/src/core.rs",
              "line": 528,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/market_making/src/core.rs#L528",
              "snippet": "let mut instructions = vec![ComputeBudgetInstruction::set_compute_unit_limit(1_400_000)];"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "ts-client/src/dlmm/helpers/accountFilters.ts",
              "line": 66,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/helpers/accountFilters.ts#L66",
              "snippet": "bytes: bs58.encode(lbPair.toBuffer()),"
            },
            {
              "file": "ts-client/src/dlmm/helpers/binArray.ts",
              "line": 156,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/helpers/binArray.ts#L156",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "ts-client/src/dlmm/helpers/derive.ts",
              "line": 9,
              "url": "https://github.com/MeteoraAg/dlmm-sdk/blob/d495a3238c740ad40cee668d126efde19a769b8c/ts-client/src/dlmm/helpers/derive.ts#L9",
              "snippet": "tokenX.toBuffer().compare(tokenY.toBuffer()) == 1"
            }
          ]
        }
      }
    },
    {
      "name": "OpenBook v2",
      "repo": "openbook-dex/openbook-v2",
      "url": "https://github.com/openbook-dex/openbook-v2",
      "category": "DEXs & Aggregators",
      "stars": 264,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "f3e17421e675b083b584867594bf3cf4f675d156",
      "short_sha": "f3e17421",
      "pushed_at": "2026-11-02",
      "files_scanned": 97,
      "score": 50,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "ts/client/src/accounts/openOrders.ts",
              "line": 188,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/accounts/openOrders.ts#L188",
              "snippet": "const userTokenAccount = await getAssociatedTokenAddress("
            },
            {
              "file": "ts/client/src/accounts/openOrders.ts",
              "line": 250,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/accounts/openOrders.ts#L250",
              "snippet": "const baseATA = await getAssociatedTokenAddress(baseMint, owner);"
            },
            {
              "file": "ts/client/src/accounts/openOrders.ts",
              "line": 260,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/accounts/openOrders.ts#L260",
              "snippet": "const quoteATA = await getAssociatedTokenAddress(quoteMint, owner);"
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Optionally injects legacy ComputeBudgetProgram instructions (which silently pay 0 priority fee inside TxV2).",
          "fix": "Emit TxV2 header priority-fee config (TransactionV2.setConfig) when building TxV2 transactions instead of ComputeBudgetProgram.",
          "evidence": [
            {
              "file": "ts/client/src/utils/rpc.ts",
              "line": 131,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/utils/rpc.ts#L131",
              "snippet": "const computeBudgetIx = ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "lib/client/src/client.rs",
              "line": 767,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/lib/client/src/client.rs#L767",
              "snippet": "solana_sdk::compute_budget::ComputeBudgetInstruction::set_compute_unit_price("
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "ts/client/src/client.ts",
              "line": 246,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/client.ts#L246",
              "snippet": "const [marketAuthority] = PublicKey.findProgramAddressSync("
            },
            {
              "file": "ts/client/src/client.ts",
              "line": 247,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/client.ts#L247",
              "snippet": "[Buffer.from('Market'), market.publicKey.toBuffer()],"
            },
            {
              "file": "ts/client/src/client.ts",
              "line": 263,
              "url": "https://github.com/openbook-dex/openbook-v2/blob/f3e17421e675b083b584867594bf3cf4f675d156/ts/client/src/client.ts#L263",
              "snippet": "const [eventAuthority] = PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "SPL Token-2022",
      "repo": "solana-program/token-2022",
      "url": "https://github.com/solana-program/token-2022",
      "category": "Core SDKs & Frameworks",
      "stars": 230,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "23050008d15d60009e59f751df398b20ee801fa8",
      "short_sha": "23050008",
      "pushed_at": "2026-12-16",
      "files_scanned": 451,
      "score": 50,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "clients/js-legacy/src/actions/recoverNested.ts",
              "line": 31,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/actions/recoverNested.ts#L31",
              "snippet": "const ownerAssociatedToken = getAssociatedTokenAddressSync("
            },
            {
              "file": "clients/js-legacy/src/actions/recoverNested.ts",
              "line": 39,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/actions/recoverNested.ts#L39",
              "snippet": "const destinationAssociatedToken = getAssociatedTokenAddressSync("
            },
            {
              "file": "clients/js-legacy/src/actions/createWrappedNativeAccount.ts",
              "line": 39,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/actions/createWrappedNativeAccount.ts#L39",
              "snippet": "const associatedToken = getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "clients/rust-legacy/src/token.rs",
              "line": 646,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/rust-legacy/src/token.rs#L646",
              "snippet": "instructions.push(ComputeBudgetInstruction::set_compute_unit_price("
            },
            {
              "file": "clients/rust-legacy/src/token.rs",
              "line": 655,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/rust-legacy/src/token.rs#L655",
              "snippet": "instructions.push(ComputeBudgetInstruction::set_compute_unit_limit(1_400_000));"
            },
            {
              "file": "clients/rust-legacy/src/token.rs",
              "line": 658,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/rust-legacy/src/token.rs#L658",
              "snippet": "instructions.push(ComputeBudgetInstruction::set_compute_unit_limit("
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "clients/js-legacy/src/extensions/transferHook/state.ts",
              "line": 66,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/extensions/transferHook/state.ts#L66",
              "snippet": "const seeds = [Buffer.from('extra-account-metas'), mint.toBuffer()];"
            },
            {
              "file": "clients/js-legacy/src/extensions/transferHook/state.ts",
              "line": 67,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/extensions/transferHook/state.ts#L67",
              "snippet": "return PublicKey.findProgramAddressSync(seeds, programId)[0];"
            },
            {
              "file": "clients/js-legacy/src/extensions/transferHook/state.ts",
              "line": 153,
              "url": "https://github.com/solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/clients/js-legacy/src/extensions/transferHook/state.ts#L153",
              "snippet": "const pubkey = PublicKey.findProgramAddressSync(seeds, programId)[0];"
            }
          ]
        }
      }
    },
    {
      "name": "MagicBlock Ephemeral Rollups",
      "repo": "magicblock-labs/ephemeral-rollups-sdk",
      "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 24,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "228b5998b9a6b5c4ea7efe81ba3b2165c40557cc",
      "short_sha": "228b5998",
      "pushed_at": "2026-12-17",
      "files_scanned": 251,
      "score": 50,
      "grade": "PARTIAL",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts",
              "line": 1346,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts#L1346",
              "snippet": "const userDestAta = getAssociatedTokenAddressSync("
            },
            {
              "file": "ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts",
              "line": 1379,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts#L1379",
              "snippet": "const userAta = getAssociatedTokenAddressSync(mint, owner);"
            },
            {
              "file": "ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts",
              "line": 1641,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/instructions/ephemeral-spl-token-program/ephemeralAta.ts#L1641",
              "snippet": "const ownerAta = getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "ts/kit/src/instructions/ephemeral-spl-token-program/crypto.ts",
              "line": 3,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/kit/src/instructions/ephemeral-spl-token-program/crypto.ts#L3",
              "snippet": "import { edwardsToMontgomeryPub } from \"@noble/curves/ed25519\";"
            },
            {
              "file": "ts/kit/src/instructions/ephemeral-spl-token-program/crypto.ts",
              "line": 4,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/kit/src/instructions/ephemeral-spl-token-program/crypto.ts#L4",
              "snippet": "import * as nacl from \"tweetnacl\";"
            },
            {
              "file": "ts/kit/src/access-control/verify.ts",
              "line": 3,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/kit/src/access-control/verify.ts#L3",
              "snippet": "import * as nacl from \"tweetnacl\";"
            }
          ]
        },
        "txv2_config": {
          "status": "PASS",
          "points": 20,
          "summary": "Does not hardcode legacy ComputeBudgetProgram instructions in source.",
          "fix": "",
          "evidence": []
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "ts/web3js/src/pda.ts",
              "line": 17,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/pda.ts#L17",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "ts/web3js/src/pda.ts",
              "line": 31,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/pda.ts#L31",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "ts/web3js/src/pda.ts",
              "line": 47,
              "url": "https://github.com/magicblock-labs/ephemeral-rollups-sdk/blob/228b5998b9a6b5c4ea7efe81ba3b2165c40557cc/ts/web3js/src/pda.ts#L47",
              "snippet": "return PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "Agave Validator (Mainnet)",
      "repo": "anza-xyz/agave",
      "url": "https://github.com/anza-xyz/agave",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 2024,
      "language": "Rust",
      "default_branch": "master",
      "head_sha": "a2d903634284021235b00e57da3e26633c6046ad",
      "short_sha": "a2d90363",
      "pushed_at": "2026-12-19",
      "files_scanned": 1134,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": []
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "runtime-transaction/src/transaction_limits.rs",
              "line": 23,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/runtime-transaction/src/transaction_limits.rs#L23",
              "snippet": "const MAX_LEGACY_AND_V0_TRANSACTION_SIZE: usize = 1232;"
            },
            {
              "file": "rpc/src/rpc.rs",
              "line": 3857,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/rpc/src/rpc.rs#L3857",
              "snippet": "const MAX_BASE64_LEGACY_SIZE: usize = 1644; // ceil(1232 / 3) * 4"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "program-runtime/src/invoke_context.rs",
              "line": 1162,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/program-runtime/src/invoke_context.rs#L1162",
              "snippet": "solana_sdk_ids::{ed25519_program, secp256k1_program, system_program},"
            },
            {
              "file": "program-runtime/src/invoke_context.rs",
              "line": 2625,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/program-runtime/src/invoke_context.rs#L2625",
              "snippet": "(ed25519_program::id(), ed25519_account),"
            },
            {
              "file": "program-runtime/src/invoke_context.rs",
              "line": 2658,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/program-runtime/src/invoke_context.rs#L2658",
              "snippet": "|| program_id == &ed25519_program::id()"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "runtime/src/prioritization_fee_cache.rs",
              "line": 470,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/runtime/src/prioritization_fee_cache.rs#L470",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(compute_unit_price),"
            },
            {
              "file": "svm/src/transaction_processor.rs",
              "line": 2496,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/svm/src/transaction_processor.rs#L2496",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_limit(2000u32),"
            },
            {
              "file": "svm/src/transaction_processor.rs",
              "line": 2497,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/svm/src/transaction_processor.rs#L2497",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price(1_000_000_000),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Rust codebase without legacy JS web3.js v1 crash surface, but no ML-DSA / PQ crate integration yet.",
          "fix": "Add ML-DSA-44 / TxV2 support when targeting Solana Edgenet (5.0.0-alpha.2+).",
          "evidence": [
            {
              "file": "Cargo.toml",
              "line": 1,
              "url": "https://github.com/anza-xyz/agave/blob/a2d903634284021235b00e57da3e26633c6046ad/Cargo.toml#L1",
              "snippet": "[workspace]"
            }
          ]
        }
      }
    },
    {
      "name": "Orca Whirlpools",
      "repo": "orca-so/whirlpools",
      "url": "https://github.com/orca-so/whirlpools",
      "category": "DEXs & Aggregators",
      "stars": 576,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "044d08286c12eff1948b78f8cb692bb9e05ebdcd",
      "short_sha": "044d0828",
      "pushed_at": "2026-12-15",
      "files_scanned": 725,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 5+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "legacy-sdk/common/src/web3/token-util.ts",
              "line": 147,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/token-util.ts#L147",
              "snippet": "const sourceTokenAccount = getAssociatedTokenAddressSync("
            },
            {
              "file": "legacy-sdk/common/src/web3/token-util.ts",
              "line": 193,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/token-util.ts#L193",
              "snippet": "const tempAccount = getAssociatedTokenAddressSync(NATIVE_MINT, owner);"
            },
            {
              "file": "legacy-sdk/common/src/web3/ata-util.ts",
              "line": 120,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/ata-util.ts#L120",
              "snippet": "getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "legacy-sdk/common/src/web3/transactions/constants.ts",
              "line": 4,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/transactions/constants.ts#L4",
              "snippet": "export const TX_SIZE_LIMIT = PACKET_DATA_SIZE; // 1232"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "legacy-sdk/common/src/web3/transactions/transactions-builder.ts",
              "line": 274,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/transactions/transactions-builder.ts#L274",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({"
            },
            {
              "file": "legacy-sdk/common/src/web3/transactions/transactions-builder.ts",
              "line": 280,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/transactions/transactions-builder.ts#L280",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "legacy-sdk/common/src/web3/transactions/transactions-builder.ts",
              "line": 311,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/transactions/transactions-builder.ts#L311",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "legacy-sdk/common/src/web3/address-util.ts",
              "line": 37,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/address-util.ts#L37",
              "snippet": "const [publicKey, bump] = PublicKey.findProgramAddressSync("
            },
            {
              "file": "legacy-sdk/common/src/web3/token-util.ts",
              "line": 286,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/token-util.ts#L286",
              "snippet": "fromPublicKey.toBuffer(),"
            },
            {
              "file": "legacy-sdk/common/src/web3/token-util.ts",
              "line": 288,
              "url": "https://github.com/orca-so/whirlpools/blob/044d08286c12eff1948b78f8cb692bb9e05ebdcd/legacy-sdk/common/src/web3/token-util.ts#L288",
              "snippet": "programId.toBuffer(),"
            }
          ]
        }
      }
    },
    {
      "name": "Light Protocol",
      "repo": "Lightprotocol/light-protocol",
      "url": "https://github.com/Lightprotocol/light-protocol",
      "category": "Wallets, Infra & Core Baseline",
      "stars": 341,
      "language": "Rust",
      "default_branch": "main",
      "head_sha": "bec7b830250126e1f6a2993872599f45af6e0aa0",
      "short_sha": "bec7b830",
      "pushed_at": "2026-12-18",
      "files_scanned": 1621,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 5+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "js/compressed-token/src/v3/get-account-interface.ts",
              "line": 615,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/compressed-token/src/v3/get-account-interface.ts#L615",
              "snippet": "getAssociatedTokenAddressSync("
            },
            {
              "file": "js/compressed-token/src/v3/get-account-interface.ts",
              "line": 646,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/compressed-token/src/v3/get-account-interface.ts#L646",
              "snippet": "const splTokenAta = getAssociatedTokenAddressSync("
            },
            {
              "file": "js/compressed-token/src/v3/get-account-interface.ts",
              "line": 653,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/compressed-token/src/v3/get-account-interface.ts#L653",
              "snippet": "const token2022Ata = getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "sdk-libs/client/src/interface/tx_size.rs",
              "line": 7,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/sdk-libs/client/src/interface/tx_size.rs#L7",
              "snippet": "pub const PACKET_DATA_SIZE: usize = 1232;"
            },
            {
              "file": "js/compressed-token/src/v3/utils/estimate-tx-size.ts",
              "line": 4,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/compressed-token/src/v3/utils/estimate-tx-size.ts#L4",
              "snippet": "export const MAX_TRANSACTION_SIZE = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "sdk-libs/client/src/rpc/client.rs",
              "line": 238,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/sdk-libs/client/src/rpc/client.rs#L238",
              "snippet": "solana_compute_budget_interface::ComputeBudgetInstruction::set_compute_unit_limit("
            },
            {
              "file": "sdk-libs/client/src/rpc/client.rs",
              "line": 368,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/sdk-libs/client/src/rpc/client.rs#L368",
              "snippet": "solana_compute_budget_interface::ComputeBudgetInstruction::set_compute_unit_limit("
            },
            {
              "file": "sdk-libs/program-test/src/accounts/address_tree.rs",
              "line": 123,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/sdk-libs/program-test/src/accounts/address_tree.rs#L123",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_limit(500_000),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Partially adopts @solana/kit or web3.js v2+, but still calls legacy .toBuffer() / findProgramAddressSync() APIs.",
          "fix": "Remove remaining PublicKey.prototype.toBuffer() and findProgramAddressSync() calls to avoid web3.js v4 runtime crashes.",
          "evidence": [
            {
              "file": "js/stateless.js/src/constants.ts",
              "line": 105,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/stateless.js/src/constants.ts#L105",
              "snippet": "PublicKey.findProgramAddressSync("
            },
            {
              "file": "js/stateless.js/src/programs/system/program.ts",
              "line": 191,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/stateless.js/src/programs/system/program.ts#L191",
              "snippet": "const [address, _] = PublicKey.findProgramAddressSync("
            },
            {
              "file": "js/stateless.js/src/utils/instruction.ts",
              "line": 172,
              "url": "https://github.com/Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/js/stateless.js/src/utils/instruction.ts#L172",
              "snippet": "const cpiSigner = PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "Pyth Crosschain",
      "repo": "pyth-network/pyth-crosschain",
      "url": "https://github.com/pyth-network/pyth-crosschain",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 253,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "75aa0e3f04511bdea5b77aacb4d76d03a10d4c21",
      "short_sha": "75aa0e3f",
      "pushed_at": "2026-12-16",
      "files_scanned": 1041,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 1+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "governance/xc_admin/packages/xc_admin_cli/src/index.ts",
              "line": 807,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/governance/xc_admin/packages/xc_admin_cli/src/index.ts#L807",
              "snippet": "const destinationTokenAccount = await getAssociatedTokenAddress("
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "apps/pyth-lazer-pusher/bulk-trade-pusher/src/signing.rs",
              "line": 300,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/apps/pyth-lazer-pusher/bulk-trade-pusher/src/signing.rs#L300",
              "snippet": "use bulk_keychain::ed25519_dalek::{Signature, Verifier, VerifyingKey};"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "target_chains/solana/sdk/js/solana_utils/src/transaction.ts",
              "line": 200,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/solana_utils/src/transaction.ts#L200",
              "snippet": ": ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "target_chains/solana/sdk/js/solana_utils/src/transaction.ts",
              "line": 203,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/solana_utils/src/transaction.ts#L203",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({ units: 1 }),"
            },
            {
              "file": "target_chains/solana/sdk/js/solana_utils/src/transaction.ts",
              "line": 249,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/solana_utils/src/transaction.ts#L249",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits }),"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "target_chains/solana/sdk/js/pyth_solana_receiver/src/PythSolanaReceiver.ts",
              "line": 768,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/pyth_solana_receiver/src/PythSolanaReceiver.ts#L768",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "target_chains/solana/sdk/js/pyth_solana_receiver/src/vaa.ts",
              "line": 292,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/pyth_solana_receiver/src/vaa.ts#L292",
              "snippet": "bytes: bs58.encode(writeAuthority.toBuffer()),"
            },
            {
              "file": "target_chains/solana/sdk/js/pyth_solana_receiver/src/address.ts",
              "line": 46,
              "url": "https://github.com/pyth-network/pyth-crosschain/blob/75aa0e3f04511bdea5b77aacb4d76d03a10d4c21/target_chains/solana/sdk/js/pyth_solana_receiver/src/address.ts#L46",
              "snippet": "return PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "Squads v4",
      "repo": "Squads-Protocol/v4",
      "url": "https://github.com/Squads-Protocol/v4",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 208,
      "language": "HTML",
      "default_branch": "main",
      "head_sha": "8c41b259aea113d2160f2581498262e32c440dba",
      "short_sha": "8c41b259",
      "pushed_at": "2026-12-14",
      "files_scanned": 243,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PASS",
          "points": 20,
          "summary": "No on-curve owner rejection or unsafe default ATA derivation detected in source.",
          "fix": "",
          "evidence": [
            {
              "file": "sdk/multisig/src/instructions/spendingLimitUse.ts",
              "line": 44,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/sdk/multisig/src/instructions/spendingLimitUse.ts#L44",
              "snippet": "getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "sdk/multisig/src/utils.ts",
              "line": 43,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/sdk/multisig/src/utils.ts#L43",
              "snippet": "const MAX_TX_SIZE_BYTES = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 64-byte Ed25519 signature checks or direct Ed25519 curve coupling found.",
          "fix": "",
          "evidence": []
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "cli/src/command/program_config_init.rs",
              "line": 131,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/cli/src/command/program_config_init.rs#L131",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price("
            },
            {
              "file": "cli/src/command/claim_rent.rs",
              "line": 362,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/cli/src/command/claim_rent.rs#L362",
              "snippet": "let mut instructions = vec![ComputeBudgetInstruction::set_compute_unit_price(priority)];"
            },
            {
              "file": "cli/src/command/config_transaction_execute.rs",
              "line": 123,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/cli/src/command/config_transaction_execute.rs#L123",
              "snippet": "ComputeBudgetInstruction::set_compute_unit_price("
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "sdk/multisig/src/pda.ts",
              "line": 21,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/sdk/multisig/src/pda.ts#L21",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "sdk/multisig/src/pda.ts",
              "line": 34,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/sdk/multisig/src/pda.ts#L34",
              "snippet": "return PublicKey.findProgramAddressSync("
            },
            {
              "file": "sdk/multisig/src/pda.ts",
              "line": 52,
              "url": "https://github.com/Squads-Protocol/v4/blob/8c41b259aea113d2160f2581498262e32c440dba/sdk/multisig/src/pda.ts#L52",
              "snippet": "return PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "Wormhole TS SDK",
      "repo": "wormhole-foundation/wormhole-sdk-ts",
      "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts",
      "category": "Multisigs, Oracles & Bridges",
      "stars": 85,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "74fd69af7ced3d6a43770ee60a3e60c6c078117a",
      "short_sha": "74fd69af",
      "pushed_at": "2026-12-15",
      "files_scanned": 433,
      "score": 40,
      "grade": "AT RISK",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 5+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "platforms/solana/src/chain.ts",
              "line": 28,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/chain.ts#L28",
              "snippet": "const ata = await getAssociatedTokenAddress("
            },
            {
              "file": "platforms/solana/protocols/tbtc/src/bridge.ts",
              "line": 177,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/protocols/tbtc/src/bridge.ts#L177",
              "snippet": "const ata = await getAssociatedTokenAddress(tbtcMint, senderPk);"
            },
            {
              "file": "platforms/solana/protocols/tbtc/src/bridge.ts",
              "line": 258,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/protocols/tbtc/src/bridge.ts#L258",
              "snippet": "const ata = await getAssociatedTokenAddress(tbtcMint, recipientPk);"
            }
          ]
        },
        "wire_limit": {
          "status": "PASS",
          "points": 20,
          "summary": "No hardcoded 1,232-byte transaction size limit found in source.",
          "fix": "",
          "evidence": []
        },
        "crypto_assumptions": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Uses signer interfaces in parts of the codebase but still couples to Ed25519Program or Ed25519 primitives.",
          "fix": "Abstract signature verification and signing behind a scheme-agnostic interface supporting 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "core/definitions/src/utils.ts",
              "line": 6,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/core/definitions/src/utils.ts#L6",
              "snippet": "import { ed25519 } from \"@noble/curves/ed25519\";"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "platforms/solana/src/signer.ts",
              "line": 340,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/signer.ts#L340",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({"
            },
            {
              "file": "platforms/solana/src/signer.ts",
              "line": 343,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/signer.ts#L343",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "platforms/solana/src/utils/utils/bpfLoaderUpgradeable.ts",
              "line": 13,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/utils/utils/bpfLoaderUpgradeable.ts#L13",
              "snippet": "[new PublicKey(programId).toBuffer()],"
            },
            {
              "file": "platforms/solana/src/utils/utils/bpfLoaderUpgradeable.ts",
              "line": 22,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/utils/utils/bpfLoaderUpgradeable.ts#L22",
              "snippet": "return PublicKey.findProgramAddressSync([new PublicKey(programId).toBytes()], BPF_LOADER_UPGR..."
            },
            {
              "file": "platforms/solana/src/utils/utils/account.ts",
              "line": 22,
              "url": "https://github.com/wormhole-foundation/wormhole-sdk-ts/blob/74fd69af7ced3d6a43770ee60a3e60c6c078117a/platforms/solana/src/utils/utils/account.ts#L22",
              "snippet": "return PublicKey.findProgramAddressSync("
            }
          ]
        }
      }
    },
    {
      "name": "Drift Protocol v2",
      "repo": "velocity-exchange/protocol-v2",
      "url": "https://github.com/velocity-exchange/protocol-v2",
      "category": "Perps, Lending & Staking",
      "stars": 410,
      "language": "TypeScript",
      "default_branch": "master",
      "head_sha": "13e8e9b8d614f3b62e3a65a8c372c819e6529aeb",
      "short_sha": "13e8e9b8",
      "pushed_at": "2026-07-08",
      "files_scanned": 357,
      "score": 10,
      "grade": "BROKEN",
      "checks": {
        "off_curve": {
          "status": "PARTIAL",
          "points": 10,
          "summary": "Mixed ATA calls: passes allowOwnerOffCurve in some paths but omits it in 5+ call site(s).",
          "fix": "Pass allowOwnerOffCurve = true on every getAssociatedTokenAddress / Sync call so off-curve ML-DSA-44 PDAs do not throw.",
          "evidence": [
            {
              "file": "sdk/src/tokenFaucet.ts",
              "line": 231,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tokenFaucet.ts#L231",
              "snippet": "return getAssociatedTokenAddress(state.mint, props.userPubKey);"
            },
            {
              "file": "sdk/src/adminClient.ts",
              "line": 6586,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/adminClient.ts#L6586",
              "snippet": "const associatedTokenAccount = getAssociatedTokenAddressSync("
            },
            {
              "file": "sdk/src/driftClient.ts",
              "line": 1690,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/driftClient.ts#L1690",
              "snippet": "const associatedTokenPublicKey = await getAssociatedTokenAddress("
            }
          ]
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "sdk/src/tx/utils.ts",
              "line": 8,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tx/utils.ts#L8",
              "snippet": "export const MAX_TX_BYTE_SIZE = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "sdk/src/driftClient.ts",
              "line": 204,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/driftClient.ts#L204",
              "snippet": "import nacl from 'tweetnacl';"
            },
            {
              "file": "sdk/src/driftClient.ts",
              "line": 7966,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/driftClient.ts#L7966",
              "snippet": "return Buffer.from(nacl.sign.detached(message, keypair.secretKey));"
            },
            {
              "file": "sdk/src/wallet.ts",
              "line": 8,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/wallet.ts#L8",
              "snippet": "import nacl from 'tweetnacl';"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "sdk/src/tx/txHandler.ts",
              "line": 558,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tx/txHandler.ts#L558",
              "snippet": "ComputeBudgetProgram.setComputeUnitLimit({"
            },
            {
              "file": "sdk/src/tx/txHandler.ts",
              "line": 568,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tx/txHandler.ts#L568",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "sdk/src/tx/txHandler.ts",
              "line": 574,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tx/txHandler.ts#L574",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "sdk/src/tokenFaucet.ts",
              "line": 64,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tokenFaucet.ts#L64",
              "snippet": "this.mint.toBuffer(),"
            },
            {
              "file": "sdk/src/tokenFaucet.ts",
              "line": 75,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/tokenFaucet.ts#L75",
              "snippet": "this.mint.toBuffer(),"
            },
            {
              "file": "sdk/src/driftClient.ts",
              "line": 2133,
              "url": "https://github.com/velocity-exchange/protocol-v2/blob/13e8e9b8d614f3b62e3a65a8c372c819e6529aeb/sdk/src/driftClient.ts#L2133",
              "snippet": "bytes: bs58.encode(delegate.toBuffer()),"
            }
          ]
        }
      }
    },
    {
      "name": "marginfi TS SDK",
      "repo": "mrgnlabs/mrgn-ts",
      "url": "https://github.com/mrgnlabs/mrgn-ts",
      "category": "Perps, Lending & Staking",
      "stars": 100,
      "language": "TypeScript",
      "default_branch": "main",
      "head_sha": "adcfdae468b784ed264976d4fe44722fb0b60903",
      "short_sha": "adcfdae4",
      "pushed_at": "2026-11-27",
      "files_scanned": 1612,
      "score": 0,
      "grade": "BROKEN",
      "checks": {
        "off_curve": {
          "status": "FAIL",
          "points": 0,
          "summary": "Calls getAssociatedTokenAddress without allowOwnerOffCurve = true (or rejects off-curve pubkeys).",
          "fix": "Remove on-curve owner gates and pass allowOwnerOffCurve = true on all ATA derivations to support ML-DSA-44 PDAs.",
          "evidence": [
            {
              "file": "apps/marginfi-v2-ui/src/pages/api/user/wallet.ts",
              "line": 54,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/apps/marginfi-v2-ui/src/pages/api/user/wallet.ts#L54",
              "snippet": "const ata = getAssociatedTokenAddressSync(mint, owner);"
            },
            {
              "file": "packages/mrgn-ui/src/components/action-box-v2/actions/stake-box/utils/stake-simulation.utils.ts",
              "line": 69,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-ui/src/components/action-box-v2/actions/stake-box/utils/stake-simulation.utils.ts#L69",
              "snippet": "const ataLst = getAssociatedTokenAddressSync(LST_MINT, marginfiClient.wallet.publicKey);"
            },
            {
              "file": "packages/mrgn-ui/src/components/action-box-v2/actions/lend-box/utils/lend-actions.utils.ts",
              "line": 69,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-ui/src/components/action-box-v2/actions/lend-box/utils/lend-actions.utils.ts#L69",
              "snippet": "const solAta = getAssociatedTokenAddressSync("
            }
          ]
        },
        "wire_limit": {
          "status": "FAIL",
          "points": 0,
          "summary": "Hardcodes legacy 1,232-byte packet/transaction size cap (blocks 3,962+ B ML-DSA-44 TxV2 transactions).",
          "fix": "Make max transaction size version-aware (1,232 B for legacy/v0, 8,192 B for TxV2) instead of hardcoding 1,232 B.",
          "evidence": [
            {
              "file": "packages/mrgn-common/src/constants/transaction.consts.ts",
              "line": 15,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-common/src/constants/transaction.consts.ts#L15",
              "snippet": "export const MAX_TX_SIZE = 1232;"
            },
            {
              "file": "packages/marginfi-client-v2/src/models/account/wrapper.ts",
              "line": 91,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/marginfi-client-v2/src/models/account/wrapper.ts#L91",
              "snippet": "export const MAX_TX_SIZE = 1232;"
            },
            {
              "file": "packages/marginfi-client-v2/src/services/transaction/helpers/tx-formatting.ts",
              "line": 29,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/marginfi-client-v2/src/services/transaction/helpers/tx-formatting.ts#L29",
              "snippet": "export const MAX_TX_SIZE = 1232;"
            }
          ]
        },
        "crypto_assumptions": {
          "status": "FAIL",
          "points": 0,
          "summary": "Couples directly to 64-byte Ed25519 signatures, Ed25519Program, or tweetnacl/ed25519_dalek without PQ abstraction.",
          "fix": "Replace fixed 64-byte Ed25519 checks and direct Ed25519 calls with scheme-aware signers that accept 2,420-byte ML-DSA-44 signatures.",
          "evidence": [
            {
              "file": "packages/mrgn-utils/src/auth/utils/auth-crypto.utils.ts",
              "line": 3,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-utils/src/auth/utils/auth-crypto.utils.ts#L3",
              "snippet": "import * as nacl from \"tweetnacl\";"
            },
            {
              "file": "packages/mrgn-utils/src/auth/utils/auth-crypto.utils.ts",
              "line": 43,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-utils/src/auth/utils/auth-crypto.utils.ts#L43",
              "snippet": "return nacl.sign.detached.verify(messageBytes, signature, publicKey.toBytes());"
            }
          ]
        },
        "txv2_config": {
          "status": "FAIL",
          "points": 0,
          "summary": "Relies on legacy ComputeBudgetProgram instructions without TxV2 header config (pays 0 priority fee on Edgenet TxV2).",
          "fix": "Migrate priority fee and CU limits to TxV2 header config (TransactionV2.setConfig) for post-quantum transactions.",
          "evidence": [
            {
              "file": "packages/mrgn-utils/src/lstUtils.ts",
              "line": 254,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/mrgn-utils/src/lstUtils.ts#L254",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "packages/marginfi-client-v2/src/utils.ts",
              "line": 123,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/marginfi-client-v2/src/utils.ts#L123",
              "snippet": "return ComputeBudgetProgram.setComputeUnitPrice({"
            },
            {
              "file": "packages/marginfi-client-v2/src/utils.ts",
              "line": 148,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/packages/marginfi-client-v2/src/utils.ts#L148",
              "snippet": "ComputeBudgetProgram.setComputeUnitPrice({"
            }
          ]
        },
        "sdk_readiness": {
          "status": "FAIL",
          "points": 0,
          "summary": "Locked to legacy @solana/web3.js v1 APIs (.toBuffer() / findProgramAddressSync()) that crash on web3.js v4.",
          "fix": "Migrate to @solana/kit or web3.js v4 using Uint8Array (.toBytes()) and async PDA derivation.",
          "evidence": [
            {
              "file": "apps/marginfi-v2-trading/src/components/common/Pool/create-pool-dialog/components/create-pool-review.tsx",
              "line": 50,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/apps/marginfi-v2-trading/src/components/common/Pool/create-pool-dialog/components/create-pool-review.tsx#L50",
              "snippet": "const [feeStateKey] = PublicKey.findProgramAddressSync([Buffer.from(\"feestate\", \"utf-8\")], pr..."
            },
            {
              "file": "apps/marginfi-v2-trading/src/utils/tradingActions.ts",
              "line": 85,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/apps/marginfi-v2-trading/src/utils/tradingActions.ts#L85",
              "snippet": "const liquidityVaultSeed = [Buffer.from(\"liquidity_vault\"), bankPubkey.toBuffer()];"
            },
            {
              "file": "apps/marginfi-v2-trading/src/utils/tradingActions.ts",
              "line": 86,
              "url": "https://github.com/mrgnlabs/mrgn-ts/blob/adcfdae468b784ed264976d4fe44722fb0b60903/apps/marginfi-v2-trading/src/utils/tradingActions.ts#L86",
              "snippet": "const liquidityVaultAuthoritySeed = [Buffer.from(\"liquidity_vault_auth\"), bankPubkey.toBuffer..."
            }
          ]
        }
      }
    }
  ]
};
