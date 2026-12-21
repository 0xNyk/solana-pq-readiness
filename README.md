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

## Data and reports

The [December 21 refresh](REFRESH.md) separates upstream changes from scanner corrections and compares pending SDK patches with the scanned commits.

- [data/scoreboard.json](data/scoreboard.json) supplies the index, PR feed and public `/data.json` download. The build writes evidence to `/evidence/<commit>.json`. Opening a row loads only that repository’s details. The dashboard reuses successful responses while the page remains open.
- [audit.py](audit.py) refreshes the scoreboard and [AUDIT_SUMMARY.md](AUDIT_SUMMARY.md). Run `python3 audit.py` with Git and an authenticated GitHub CLI. It clones the configured branches into temporary directories and retains the previous snapshot if a repository fails. The PR list and its verification date are maintained separately in the JSON file.
- [replay/](replay/) contains the separate Python replay study and its results. [public/mainnet-exposure.json](public/mainnet-exposure.json) supplies the program table. The other dated reports live in [app/reports/](app/reports/). A scoreboard refresh leaves these studies unchanged.

Use the following commands to refresh the curated pull requests, recheck public deployment records and benchmark receipts, and validate the saved replay offline. The PR refresh requires an authenticated GitHub CLI. The program check stops if deployment metadata has changed.

```sh
python3 scripts/refresh_prs.py data/scoreboard.json
python3 scripts/verify_snapshot.py --record
uv run --with requests --with numpy replay/replay.py --check
```

To collect a new sample, run the replay command without `--check`. The collector uses read-only public RPC calls. Run `pnpm test` after refreshing the data to verify the generated reports and rebuild the site.

## Browser workbench

The demo creates temporary keys in the tab and uses the current host for its sign-in message. It signs and verifies locally with a random transaction blockhash and never broadcasts. Keep funds out of demo addresses.

The TypeScript modules in [lib/sdk/](lib/sdk/) come from the original demo source map, with local imports and the missing [wallet type declarations](https://github.com/0xNyk/solana-pq-sdk-stack/blob/aa0e180b6f0dfa5d4057e4b7b74f4ce47fab1940/packages/wallet-standard-pq/src/types.ts) from the upstream SDK. The demo loads its signing libraries when you first generate a wallet.

## Search and analytics

Each repository has a shareable HTML report at `/repositories/<owner>/<name>/` using the lowercase GitHub path. The build generates the sitemap, robots file, structured data and social cards from the same snapshot. To host a fork, set `NEXT_PUBLIC_SITE_URL` to its public origin before building. The default is `https://pq.vardek.xyz`. This variable is visible to browsers. Never put credentials in it.

The official site uses [Vercel Web Analytics](https://vercel.com/docs/analytics) for page views on the index and repository reports. It sends the canonical page URL without query parameters or fragments. The app records no custom events, search terms or simulator inputs. The wallet demo, local builds served on localhost, other hosts and visitors with Do Not Track or Global Privacy Control enabled do not load the analytics script. No analytics keys or project IDs are needed.
