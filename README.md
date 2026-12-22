# Solana Post-Quantum Readiness Index

[Open the index](https://pq.vardek.xyz/) · [Browser workbench](https://pq.vardek.xyz/demo/) · [Full audit results](AUDIT_SUMMARY.md)

The index scores Solana repositories against the Edgenet `5.0.0-alpha.2` baseline. Search by project, category or language, open a row for commit-pinned evidence, or export the filtered results as CSV.

Each repository earns up to 20 points for each of five checks.

- Off-curve PDA and associated token account support
- Transaction size limits
- Signature format assumptions
- TxV2 compute budget and priority fee configuration
- SDK compatibility

A pass earns 20 points, a partial earns 10, and a failure earns 0. Grades are Ready (80-100), Partial (50-79), At risk (25-49) and Broken (0-24). These are static source checks. A high score alone cannot establish runtime compatibility or security.

## Constellation readiness

The [Constellation index](https://pq.vardek.xyz/constellation/) scores the same repositories separately against client patterns relevant to the [New Constellation proposal](https://acrux.computer/paper/new-constellation-v1.0.pdf#page=26). It leaves the post-quantum score unchanged. Each check contributes up to 20 points.

| Check | 10 points | 20 points |
| --- | --- | --- |
| Fee efficiency | Sets a priority fee or compute limit | Sets both |
| Dynamic compute | Estimates or reads compute usage | Also sets a limit after the estimate |
| Expiry and retries | References blockhash lifetime or sends with retry controls | Shows both |
| Routing | Sends to multiple leaders | Calls a multi-proposer submission method |
| Bundle handling | Simulates a bundle or observes its status | Also checks transaction confirmation afterward |

The scanner looks for matching source patterns in the same brace-delimited block or at the top level of one file. It can miss delegated behavior or match operations on different transactions. A zero means the scanner found no matching evidence. Programs that rely on a wallet for submission may score zero. This rubric measures source coverage, without testing actual delivery, ordering or network support.

Run `python3 constellation.py` to scan every configured branch in the PQ snapshot. To reuse clean Git checkouts stored as `<root>/<owner>/<repo>`, run `python3 constellation.py --checkouts <root>`. A failed run preserves the previous snapshot. The [JSON export](https://pq.vardek.xyz/constellation.json) records the scan time, scanner hash, commit revisions and evidence. Each repository report shows the two snapshots independently.

## Local development

Use Node.js 22, pnpm 9 and Python 3.11 or later. The site builds from the checked-in snapshot without RPC credentials or GitHub access.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Next.js generates a static export in `out/` with `pnpm build`. Vercel runs the same command and uses its Next.js preset to locate the build manifests and serve the export.

```sh
pnpm typecheck
pnpm exec playwright install chromium --only-shell
pnpm test
```

The test command runs the offline audit checks, builds the site and runs Chromium against the export. To preview that build, run `python3 -m http.server 3000 --bind 127.0.0.1 --directory out`.

### Edgenet validator compatibility

Run `pnpm -s edgenet --expect baseline` before an upgrade and save the JSON report. After the rollout, run the stricter check.

```sh
pnpm -s edgenet --expect upgraded
```

The check compares five finalized [Edgenet](https://edgenet.solana.com/) transactions with the RPC format proposed in [Agave block-production #131](https://github.com/anza-xyz/agave-block-production/pull/131) at `6f54b24`. It covers a single ML-DSA-44 signer, mixed signers, an 8,192-byte transaction, a second transaction in a block and a legacy transfer. It checks wire signatures, fees, address history and the base64, JSON and parsed JSON responses. The upgrade also requires ordered block IDs, transaction IDs and structured v2 signatures.

With no flags, `pnpm -s edgenet` accepts either consistent format. Read `observed` in the report. Mixed formats, missing receipts and RPC errors fail the check. If the genesis hash changes or history expires, verify the cluster and refresh the fixtures before drawing conclusions.

To replay the same responses through Kit, append `--kit /path/to/kit/packages/kit/dist/index.node.cjs`. Use a trusted local build of [Kit with TxV2 support](https://github.com/anza-xyz/kit/pull/2298). To include Kit in the offline replay, run `EDGENET_TEST_KIT=/path/to/kit/packages/kit/dist/index.node.cjs pnpm test`. Both commands load that file as code.

The probe only reads public data. It requires no wallet and cannot establish whether a new transaction would land. `pnpm test` replays the captured wires in `tests/fixtures/edgenet/wires.json` offline with modeled RPC responses.

## Data and reports

The [refresh log](REFRESH.md) lists the latest scores, changes to scanned commits and any repositories whose branch tips we could not verify.

- [data/scoreboard.json](data/scoreboard.json) supplies the index, PR feed and public `/data.json` download. The build writes evidence to `/evidence/<commit>.json`. Opening a row loads only that repository’s details. The dashboard reuses successful responses while the page remains open.
- [audit.py](audit.py) refreshes the scoreboard and [AUDIT_SUMMARY.md](AUDIT_SUMMARY.md). Run `python3 audit.py` with Git and an authenticated GitHub CLI. It clones the configured branches into temporary directories and retains the previous snapshot if a repository fails. The PR list and its verification date are maintained separately in the JSON file.
- [replay/](replay/) contains the separate Python replay study and its results. [public/mainnet-exposure.json](public/mainnet-exposure.json) supplies the program table. The other dated reports live in [app/reports/](app/reports/). A scoreboard refresh leaves these studies unchanged.
- The Dec 22, 2026 receipts record five primary-source runs: Jito bundle breakage, Falcon-512 differential fuzzing, Firedancer QUIC and Rotor fanout, Quantumglow STARK aggregation, and the SIMD-0772 ML-DSA-44 QUIC datagram verifier (`0xNyk/simd-0772-verifier` at `008d6ffe`). Measured results and modeled results are labeled separately. They do not change repository scores. Jito-Solana, Firedancer, Squads v4, and both Agave rows link to the matching receipt. The SIMD-0772 verifier is also listed under Community and Research Prototypes as an unscored conformance suite.

### Contribution history

The [PQ dashboard](https://pq.vardek.xyz/#open-prs) and [Constellation dashboard](https://pq.vardek.xyz/constellation/#open-prs) track a curated set of public GitHub PRs from multiple authors. Each snapshot stores active PRs in `open_prs` and resolved PRs in `closed_prs`. A refresh checks both lists so a reopened PR returns to the active list. **Open PRs and drafts add zero points to the published scores.** Each scanner reads its configured branch, including `pq_tx_sdk_integration` for the Agave Edgenet baseline.

Search by repository, PR title, `@author`, `#number` or `owner/repo#number`. Choose **+20 repo points or more** and **Reviewed** to find large changes with a maintainer review. Choose **All** to include resolved PRs. **No change** means the scanner measured zero points. **Unmeasured** means there is no comparison. The filters leave the summary totals unchanged.

- **Merge rate** is the share of resolved PRs that merged. The median time to merge measures elapsed time from opening to merge. Both metrics describe the tracked sample.
- **Merged impact** compares each verified merge with its first parent under the same rubric. The merge must belong to the scanned commit’s history. Each merge SHA counts once per repository. These historical changes never get added to the published score a second time.
- **Pending potential** compares GitHub’s proposed merge with the scanned commit. Both the base and the PR head must match the preview’s parents. The projection takes the largest positive change per repository, including drafts, adds those changes to the sum of scanned scores and divides by the repository count. This avoids counting overlapping proposals twice. Unverified changes are excluded. A measured zero means the scanner found no change in points.

GitHub’s owner, member and collaborator labels approximate maintainer involvement. These labels can miss maintainers or include other team members. **All people** includes other public contributors. Both views exclude the author and GitHub bot accounts. A submitted review counts even if it requested changes or was later dismissed.

The refresh reads all pages of public reviews, inline comments and discussion comments. The repository breakdown shows the share of tracked PRs with a maintainer response and the median time to first reply among those that received one. Active PRs show UTC calendar days since the latest response or, if unanswered, since opening. Resolved PRs show time to closure and exclude later activity. Pushes and comment edits leave response times unchanged.

Use the following commands to refresh the curated pull requests, recheck public deployment records and benchmark receipts, and validate the saved replay offline. The PR refresh requires an authenticated GitHub CLI. The program check stops if deployment metadata has changed.

```sh
python3 scripts/refresh_prs.py data/scoreboard.json
python3 scripts/refresh_prs.py data/constellation.json
python3 scripts/measure_prs.py data/scoreboard.json data/constellation.json
python3 scripts/verify_snapshot.py --record
uv run --with requests --with numpy replay/replay.py --check
```

Run the measurement command after a PR or repository refresh. It reads source files from temporary Git repositories without running upstream code. The public JSON includes the commit IDs and both scores for each measurement. A changed baseline or PR revision clears the previous measurement.

To collect a new sample, run the replay command without `--check`. The collector uses read-only public RPC calls. Run `pnpm test` after refreshing the data to verify the generated reports and rebuild the site.

## Browser workbench

The demo creates temporary keys in the tab and uses the current host for its sign-in message. It signs and verifies locally with a random transaction blockhash and never broadcasts. Keep funds out of demo addresses.

The TypeScript modules in [lib/sdk/](lib/sdk/) come from the original demo source map, with local imports and the missing [wallet type declarations](https://github.com/0xNyk/solana-pq-sdk-stack/blob/aa0e180b6f0dfa5d4057e4b7b74f4ce47fab1940/packages/wallet-standard-pq/src/types.ts) from the upstream SDK. The demo loads its signing libraries when you first generate a wallet.

## Search and analytics

Each repository has a shareable HTML report at `/repositories/<owner>/<name>/` using the lowercase GitHub path. The build generates the sitemap, robots file, structured data and social cards from the same snapshot. To host a fork, set `NEXT_PUBLIC_SITE_URL` to its public origin before building. The default is `https://pq.vardek.xyz`. This variable is visible to browsers. Never put credentials in it.

The official site uses [Vercel Web Analytics](https://vercel.com/docs/analytics) for page views on both indexes and the repository reports. It sends the canonical page URL without query parameters or fragments. The app records no custom events, search terms or simulator inputs. The wallet demo, local builds served on localhost, other hosts and visitors with Do Not Track or Global Privacy Control enabled do not load the analytics script. No analytics keys or project IDs are needed.
