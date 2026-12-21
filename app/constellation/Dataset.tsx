import snapshot from "../../data/constellation.json";
import { constellationChecks } from "../../lib/audit";
import { origin, source } from "../../lib/site";
import JsonLd from "../JsonLd";

export const description = `Compare ${snapshot.total_repos} Solana repositories on five transaction-handling checks for the New Constellation proposal. Inspect fee settings, retry logic, routing and bundle evidence.`;
export default function Dataset() {
  const url = origin + "/constellation/";
  return (
    <JsonLd
      data={{
        "@type": "Dataset",
        "@id": url + "#dataset",
        name: "Solana Constellation Readiness",
        description,
        url,
        dateModified: snapshot.generated_at,
        isBasedOn: snapshot.paper,
        measurementTechnique: source + "/blob/main/constellation.py",
        variableMeasured: constellationChecks.map((c) => c.label),
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: origin + "/constellation.json",
        },
      }}
    />
  );
}
