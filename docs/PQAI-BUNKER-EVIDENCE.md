# Proposed index entries: PQai and Bunker Mode

This is a review packet, not a change to the index score, site, or methodology. The two repositories are research components with different trust boundaries. Evaluate each pinned scope separately. Where a criterion is not evidenced or a component does not implement it, do not infer a pass from another component.

| Candidate | Pinned evidence | Scope to review |
|---|---|---|
| PQai | [Components and limits](https://github.com/Solizardking/pqai/blob/815985ffee2e2a7b0d6eb5e4a686e5e5977e95f1/README.md#L45-L58) | Registry stores PQ key commitments; authority mutations use classical signatures. Host signature wrappers are separate. The experimental official-v1-compatible implementation is not evidence of deployment. |
| Bunker Mode | [Vault and wallet boundaries](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/README.md#L3-L26) | Unaudited vault prototype, separate from wallet signing integration. The vault uses Ed25519 attesters and may check FN-DSA when configured. Not evidence of ML-DSA or SLH-DSA enforcement on-chain. |
| Bunker Mode EdgeNet demo | [Co-signing demo](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/README.md#L32-L36) · [Run notes](https://github.com/Solizardking/bunker-mode/blob/323067a54389c5009a6b0805c9bc0228d0184648/docs/EDGENET-COSIGN.md) | Separate two-party ML-DSA-44 TxV2 demo. Reported 4,145-byte partial and 7,814-byte co-signed payload; the cited result is simulation evidence only. Not a confirmed transaction or vault execution. |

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
