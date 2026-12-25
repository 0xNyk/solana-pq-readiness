# Solana transaction limits and performance

Snapshot review, 23 December 2026. [Replay data](replay/blocks.json) · [SDK results](compat/boundaries.json) · [Run the checks](README.md#test-the-12-kib-target)

## What the index measures

The PQ score measures five source patterns and a published parser test. Even a score of 100 cannot certify a deployment. Source and runtime evidence can refer to different revisions. The [wire rule](verification/Scores.lean) gives partial credit when size handling and a potential legacy cap coexist, or when a written-out limit stops at 4,096 bytes. Review the cited paths to determine whether the cap applies to transactions, another packet type or a legacy format. A source pass can mean there was no matching cap. It cannot certify 8 KiB support.

In the 50/20/10/20 scale, 20 runtime points depend on four recorded V2 fixtures up to 8,192 B, 10 points depend on passing the 12 KiB wire probes without an 8 KiB cap (requires a V2 pass), and 20 points are reserved for verified end-to-end post-quantum signing and verification tests. The [size probes](https://solpq.xyz/transactions/#wire-boundaries) separately check whether each JavaScript build recognizes V2, passes any available size check and preserves the exact bytes. At 8,192 B, both experimental builds of Kit and web3.js passed one and two signers. All five stable builds missed both. None of the seven builds passed any of the three signer counts at 12,288 B. An SDK can correctly enforce its current limit and still fail a larger target. A missing probe means unknown.

[SIMD-0742](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md) describes the 8,192 B V1 increase. [SIMD-0759](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md) describes typed V2 signatures. The [Foundation roadmap](https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus) targets 12 KB in February 2027. [Discussion 787](https://github.com/solana-foundation/solana-improvement-documents/discussions/787) uses 12,288 B. [PR 784](https://github.com/solana-foundation/solana-improvement-documents/pull/784) closed without merging. Verify the cluster, active features and client revision for any deployment claim.

## What raising the cap buys

The [seven-day sample](https://solpq.xyz/transactions/#replay) includes 85,352 non-vote transactions from 240 finalized blocks, including failed transactions. In the every-signer model, each ML-DSA-44 slot consumes 3,734 B. The rebuilt message includes each address already. Adding another 32 B per signer would double-count it.

| ML-DSA-44 signers | Sample | Over 8 KiB | Over 12 KiB | Over 16 KiB |
| --- | ---: | ---: | ---: | ---: |
| 1 | 80,478 | 0 | 0 | 0 |
| 2 | 3,013 | 1,626 | 0 | 0 |
| 3 | 1,644 | 1,644 | 1,269 | 0 |
| 4 or more | 217 | 217 | 217 | 93 |
| All | 85,352 | 3,487 | 1,486 | 93 |

12 KiB recovers 2,001 of 3,487 overflows (57.4%). A decimal 12,000 B cap would recover 43 fewer. The next 4 KiB recovers another 1,393, but one repeated program shape accounts for 1,155 overflows in the separate every-wallet model. Repeat on new windows and report per-payer concentration before choosing a larger cap. Seven days give limited evidence about rare traffic.

Full 12 KiB transactions consume 50% more bytes each than full 8 KiB transactions. A fixed payload budget therefore fits about two thirds as many before overhead. The cap alone adds no bytes to smaller transactions. Measure actual block payloads, duplicate traffic and retransmissions before predicting throughput.

## What to test before raising the limit

1. **Agree on the bytes.** Run the same signed fixtures through released SDKs, wallet display paths, RPC, TPU, block production and replay on an isolated feature-enabled cluster. Test one byte below, at and above each cap. Include mixed Ed25519 and ML-DSA-44 messages and unchanged legacy transactions. Record the first refusal stage, fees, execution outcome and finalized state. Require consistent interpretation across clients before rollout.
2. **Measure useful work.** Compare 8, 12 and 16 KiB on identical machines and workload seeds. Run both a fixed transaction arrival rate and a fixed byte rate. Vary signer count and account contention independently. Include quiet periods and sustained saturation. Record unique successful non-vote transactions per second, p50/p95/p99 time from submission to finalization, expiry rate, fees per success, CPU per signature, retransmitted bytes and replay lag. Count a retry once. Publish hardware, software revisions and raw samples.
3. **Test Constellation separately.** [New Constellation §3.3](https://acrux.computer/paper/new-constellation-v1.0.pdf#page=26) describes deduplication followed by ordering on priority fee per CU, compute limit and transaction hash. Compare one submission with bounded multi-proposer fanout. Replay repeated messages, equal fees, stale blockhashes and dependent bundles. Require identical final ordering and state across implementations. Measure inclusion gains against extra bytes and fees. A source match cannot establish delivery.
4. **Exercise key migration and finality.** Inventory wallet, program upgrade, mint, recovery and validator authorities. Rehearse staged key migration, recovery and rollback on a private cluster. Verify old and new client interoperability with established libraries and known-answer vectors. Track ordinary confirmation and the separate proof path described by [SIMD-0772](https://github.com/solana-foundation/solana-improvement-documents/pull/772). Record proof delay and what clients report when proofs are absent. A V2 parser pass says nothing about consensus safety.

Predeclare acceptable latency, operating cost and validator hardware budgets. Compare implementations at the same finality threshold. Reject any configuration with inconsistent state or duplicate execution, then compare throughput among the configurations meeting the budgets. The current dataset cannot rank blockchains on safety or speed.
