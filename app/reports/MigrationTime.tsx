import model from "../../data/migration.json";
import { source } from "../../lib/site";
import { duration } from "./feeParts";
import MigrationTimeInteractive from "./MigrationTimeInteractive";

export { duration };

const fmt = (n: number) => n.toLocaleString("en-US");
const at = (id: string, scheme: string, share: number, wallets: number) =>
  model.paths.find((p) => p.id === id && p.scheme === scheme)!.seconds[
    String(share) as "100"
  ][wallets];
const verify = model.verify_compute_units;

export default function MigrationTime() {
  return (
    <section
      id="migration-time"
      className="replay-section bench-section"
      aria-labelledby="migration-time-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Agave {model.agave} block limits · {model.checked_at.slice(0, 10)}
          </div>
          <h2 id="migration-time-heading">
            Could every wallet migrate in a day or two?
          </h2>
          <p className="sim-sub">
            If a quarter of every block went to migration, registering a key
            commitment for 100 million wallets would take{" "}
            {duration(at("register", "Either", 25, 2))}. If each wallet also
            proves its new key on chain, ML-DSA-44 takes{" "}
            {duration(at("prove", "ML-DSA-44", 25, 2))} and FN-DSA-512{" "}
            {duration(at("prove", "FN-DSA-512", 25, 2))}. That is the fastest
            the block limits allow at that share, with one transaction per
            wallet and no retries.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/scripts/migration.py"}
          target="_blank"
          rel="noreferrer"
        >
          Calculation
        </a>
      </div>
      <MigrationTimeInteractive
        shares={model.shares}
        wallets={model.wallets}
        paths={model.paths}
      />
      <p className="replay-footnote">
        A 200 ms block holds{" "}
        <a href={model.sources.limits}>
          {fmt(model.limits.compute_units)} CU and{" "}
          {fmt(model.limits.entry_bytes)} B of entries
        </a>
        . The table assumes 200 ms slots. They averaged {model.observed.slot_ms}{" "}
        ms over the {model.observed.hours} hours we checked. Registration costs
        come from the{" "}
        <a href={model.sources.registry}>PQ Key Registry benchmark</a>, an
        unaudited demo program. The verification costs are{" "}
        {fmt(verify["ML-DSA-44"])} CU from an{" "}
        <a href="#falcon512-bench">Edgenet transaction</a> and{" "}
        {fmt(verify["FN-DSA-512"])} CU from a local run with no published raw
        file. The registry only checks a post-quantum signature when a wallet
        replaces or closes its entry, at{" "}
        {fmt(model.registry_update_compute_units)} CU for a replacement, so the
        proof rows are a what-if. No limit for native V2 signature checks has
        been set, so the transfer rows count bytes only. The model leaves out
        the small charge for loading account data.
      </p>
      <p className="replay-footnote">
        At the {fmt(model.observed.transactions_per_second)} transactions per
        second mainnet averaged, one transaction for each of 100 million wallets
        would take {duration(model.at_observed_rate_seconds[2])} with nothing
        else running. Registry deposits would lock {fmt(model.deposit_sol[2])}{" "}
        SOL. If one account sponsored every registration, its{" "}
        {fmt(model.limits.account_compute_units)} CU write limit would allow{" "}
        {fmt(model.sponsored_per_slot)} per block instead of{" "}
        {fmt(model.paths[0].per_slot)}. The model leaves out user response,
        hardware wallets, token accounts and program authorities.
      </p>
    </section>
  );
}
