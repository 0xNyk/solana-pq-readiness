import { checks, constellationChecks } from "../../lib/audit";
import Command from "../CopyCommand";
import styles from "./guide.module.css";

type Key =
  (typeof checks)[number]["key"] | (typeof constellationChecks)[number]["key"];

const guidance: Record<Key, [string, string, string]> = {
  off_curve: [
    "Off-curve accounts",
    "Trace owner validation and associated token account derivation. Identify which account must sign and where a program-derived address is a valid owner.",
    "Test one supported off-curve owner and one invalid authority. Keep the existing signer checks.",
  ],
  wire_limit: [
    "Transaction size limits",
    "Trace the byte limit through decoding, serialization and transport. Check whether it belongs to a legacy packet or also applies to V2.",
    "Keep the legacy boundary test. Replay V2 fixtures at 8,192 and 12,288 bytes and record the first failing step. A local round trip cannot confirm validator acceptance.",
  ],
  crypto_assumptions: [
    "Signature handling",
    "Check where the message version selects the signer, parser and signature length. Look for an Ed25519 size assumption reused on a different path.",
    "Verify valid and invalid signatures with the supported library. Keep legacy fixtures and check that malformed lengths are rejected.",
  ],
  txv2_config: [
    "Compute and priority fees",
    "Trace the selected transaction version to the final compute limit and priority fee. Check for legacy budget instructions on the V2 path.",
    "Decode the serialized message and compare the limit, price units and fee with the requested values for each supported version.",
  ],
  sdk_readiness: [
    "SDK dependencies",
    "Find the package imported by the transaction reader. Compare its resolved lockfile version with the declared version and the build used in CI.",
    "Replay the same saved wires through both dependency versions. Record decode and byte round-trip results separately.",
  ],
  fee_efficiency: [
    "Fee efficiency",
    "Follow the compute limit and unit price through the same transaction builder. Check defaults and caller overrides.",
    "Serialize a transaction with explicit values and one with defaults. Verify both fields and the resulting priority fee.",
  ],
  dynamic_compute: [
    "Dynamic compute budgets",
    "Trace simulation or estimation to the final compute limit. Check whether the estimate actually changes the limit before signing.",
    "Vary the simulated usage and inspect the resulting limits. Cover a failed simulation and the fallback budget.",
  ],
  expiry_retry: [
    "Expiry and retries",
    "Follow the blockhash lifetime, send attempts and confirmation checks together. Identify the condition that stops retries.",
    "Simulate expiration, a delayed confirmation and a transient failure. Verify that a confirmed transaction is never sent again.",
  ],
  routing: [
    "Multi-proposer routing",
    "Identify the actual destinations of each send. Distinguish RPC retries, leader fanout and explicit multi-proposer delivery.",
    "Capture destinations with a mock transport and verify deduplication and fallback behavior. Record any delivery claims that still require network evidence.",
  ],
  bundle_ordering: [
    "Bundle confirmation",
    "Follow simulation and bundle status through confirmation of each transaction. Check how the client handles incomplete results.",
    "Simulate a bundle with a missing or failed transaction. Verify that the client reports the incomplete result and preserves transaction order.",
  ],
};

export default function CheckGuidance() {
  return (
    <section id="check-guidance">
      <h2>Review a source check</h2>
      <p>
        Find the key from your CI result. Compare the cited code with the base
        revision, then test the behavior before changing it. An unobserved
        signal may be outside the project’s scope.
      </p>
      <div className={styles.guidance}>
        {(
          [
            ["Post-quantum", checks, "/"],
            ["Constellation", constellationChecks, "/constellation/"],
          ] as const
        ).map(([title, items, path]) => (
          <div key={path}>
            <h3>{title}</h3>
            {items.map(({ key }) => {
              const [name, inspect, verify] = guidance[key];
              return (
                <details key={key} id={"check-" + key}>
                  <summary>
                    <span>
                      {name}
                      <code>{key}</code>
                    </span>
                  </summary>
                  <div>
                    <h4>What to inspect</h4>
                    <p>{inspect}</p>
                    <h4>How to test it</h4>
                    <p>{verify}</p>
                    <a href={path + "?signal=" + key + "#repositories"}>
                      Compare repositories without a pass →
                    </a>
                    <h4>Read-only agent prompt</h4>
                    <Command
                      label={"Review " + key}
                      text={`Review the SolPQ ${title} check ${key} in this checkout. ${inspect} Compare the current code with the base from the scan. If the base is unknown, ask for it. Cite file and line evidence and propose a test plan. ${verify} Separate observed results from proposed tests. Do not edit files or publish anything.`}
                    />
                  </div>
                </details>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
