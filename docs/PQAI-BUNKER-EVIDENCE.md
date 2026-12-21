# Proposed index entries: PQai and Bunker Mode

This is a review packet, not a change to the index score, site, or methodology. The two repositories are research components with different trust boundaries. Evaluate each pinned scope separately. Where a criterion is not evidenced or a component does not implement it, do not infer a pass from another component.

| Candidate | Pinned evidence | Scope to review |
|---|---|---|
| PQai | [Components and limits](https://github.com/Solizardking/pqai/blob/815985ffee2e2a7b0d6eb5e4a686e5e5977e95f1/README.md#L45-L58) | Registry stores PQ key commitments; authority mutations use classical signatures. Host signature wrappers are separate. The experimental official-v1-compatible implementation is not evidence of deployment. |
| Bunker Mode | [Vault and wallet boundaries](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/README.md#L3-L26) | Unaudited vault prototype, separate from wallet signing integration. The vault uses Ed25519 attesters and may check FN-DSA when configured. Not evidence of ML-DSA or SLH-DSA enforcement on-chain. |
| Bunker Mode EdgeNet demo | [Co-signing demo](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/README.md#L32-L36) · [Run notes](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/docs/EDGENET-COSIGN.md) | Separate two-party ML-DSA-44 TxV2 demo. Reported 4,145-byte partial and 7,814-byte co-signed payload; the cited result is simulation evidence only. Not a confirmed transaction or vault execution. |

## CLAWD PQ Registry: mainnet deployment

The PQai registry program is deployed on Solana mainnet. Each fact below was checked independently against mainnet RPC on 2026-12-21, not only taken from the [deployment runbook](https://github.com/Solizardking/solana-os-pq/blob/fb6b3890565866d15d7ec649f08aca5197b1b697/docs/MAINNET-RUNBOOK.md#L148-L159).

| Fact | Value | How it was checked |
|---|---|---|
| Program ID | `4Qsunqiug2kSojoMWPPtnfShe7U3M3KiWmnBWPBrDkig` | `getAccountInfo`: executable, owned by the upgradeable BPF loader |
| Deploy transaction | [`5DthR7…5x4rgg`](https://solscan.io/tx/5DthR7BViRv4xuowUHmWNF2eck1cmBXs9HfV8hiFaBdwG9USS2C8MW5fk7P2eFnw2qYr7gqs55E39L1VFg5x4rgg) | `getTransaction` (finalized): slot 483,099,821, no error; the logs include `Deployed program 4Qsun…Dkig` |
| On-chain ELF SHA-256 | `b0808be9a05a93c75ba270f90b47245cacabec06a1d10edfdf101de00fe7855d` | ProgramData `7zU5Gt88…dMhg`, bytes after the 45-byte header. Matches the runbook's build of [`9eeb6f0`](https://github.com/Solizardking/solana-os-pq/tree/9eeb6f0072579c4712e239ecdea031d6d6240d60/registry/clawd-pq-key-registry-program) |
| Upgrade authority | `7Kzv9sd4nPDQuRYV9LohTCbrV2ecyJvsn51Cf13nbexg` | Recomputed as Squads v4 vault #0 of multisig `6CudCkJU…TQiB`, an account owned by the Squads v4 program |

Boundary:
- This proves that a program storing **PQ key commitments** is live on mainnet. It is not evidence of on-chain PQ signature verification. Registry mutations are authorized by classical signatures.
- The program is upgradeable through the Squads multisig, so pin the ELF hash above when scoring.
- The recorded build is host-dependent: the runbook gives separate macOS and Linux hashes. A `solana-verify` reproducible build has not been published yet.
- The program has not been audited.

## Supporting public artifacts (not additional ranked entries)

| Artifact | Evidence it adds | Boundary |
|---|---|---|
| [pQ-verifier at 08485b23](https://github.com/Solizardking/pQ-verifier/blob/08485b230877802ffb9aeb24fe2c9c500627ac24/README.md) | Standalone RustCrypto-backed ML-DSA-44 intent verification and a documented synthetic test suite. | Off-chain, experimental and unaudited. The caller authenticates registry state and supplies replay context. Does not implement native TxV2 or establish on-chain verification. |
| [PqRegistry Lean package at 52837688](https://github.com/Solizardking/PqRegistry-Lean-package/blob/52837688b05a93330b0faf17d1b4c1293e816e9b/README.md) | Dependency-free Lean 4 model of registry transitions and encodings. | Model only. No executable equivalence, PQ signature verification, custody, or deployment claim. |

These are companions to the proposed entries, not separate proofs of readiness. This packet uses only public evidence and does not quote private source, test logs, or deployment notes.

## What the five checks can say

- **Off-curve ATA/PDA:** no app-wide compatibility claim from the registry or the co-signing demo. Require evidence for the exact account-derivation or token-account path being scored.
- **TxV2 wire cap:** the cited demo reports one co-signed payload below 8,192 bytes. Do not transfer that result to arbitrary instructions, signer counts, either registry, or the vault.
- **PQ crypto coupling:** record host verification, classical registry mutation, attestations, and configured on-chain checks as distinct evidence. Commitment storage is not PQ verification.
- **TxV2 priority-fee configuration:** verify the actual header configuration in the demo before scoring; a byte-size receipt alone does not establish priority-fee behavior.
- **SDK and Kit:** pin the exact dependencies and call sites in the demo if this criterion applies. An isolated browser demo does not establish project-wide migration.

## Maintainer decision

Would these be more useful as an unscored research/evidence entry beside the protocol index, or as two candidates for the standard scanner? We would start with the separate EdgeNet demo evidence, then add static source references only for the criteria that apply to the registry and vault.
