import { batch, overall } from "./reports/Replay";
import { released } from "./reports/SdkTests";

export default function Findings() {
  const { payer, wallets } = overall.schemes.ml_dsa_44;
  const over = wallets.over["8192"];
  const v2 = released.filter((s) => s.v2).length;
  return (
    <section className="findings" aria-label="Test results">
      <a href="/transactions/#replay">
        <h2>
          {over.pct.toFixed(1)}% of sampled mainnet transactions would exceed
          8,192 B if every wallet used ML-DSA-44
        </h2>
        <p>
          At the modeled 12 KiB limit, {wallets.over["12288"].pct.toFixed(2)}%
          would still be too large. Edgenet uses 8,192 B. One repeated batch
          raises the figure, mostly with co-signers that never hold SOL. Without
          it the share is {batch.without["8192"].pct.toFixed(1)}%. With only the
          fee payer switched, {payer.over["8192"].count || "none"} go over.
          Modeled from {overall.transactions.toLocaleString("en-US")}{" "}
          transactions in random blocks.
        </p>
        <span>See the transaction data →</span>
      </a>
      <a href="/transactions/#sdk-tests">
        <h2>
          {v2} of the {released.length} released Solana SDKs we tested can read
          a V2 transaction
        </h2>
        <p>
          We ran finalized Edgenet transactions through published packages for
          seven languages.
        </p>
        <span>See the SDK tests →</span>
      </a>
    </section>
  );
}
