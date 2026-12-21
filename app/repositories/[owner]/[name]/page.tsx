import {
  audit as snapshot,
  findReport,
  reportParams,
} from "../../../../lib/reports";
import { origin, reportPath, source, pageMetadata } from "../../../../lib/site";
import PageViews from "../../../Analytics";
import JsonLd from "../../../JsonLd";
import { Evidence } from "../../../Evidence";
import "../../../dashboard.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return reportParams();
}

type Props = PageProps<"/repositories/[owner]/[name]">;
async function report({ params }: Props) {
  const repo = findReport(await params);
  const path = reportPath(repo.repo);
  const title = repo.name + " | Solana PQ Readiness Audit";
  const description = `${repo.repo} scored ${repo.score}/100 (${repo.grade}) in the ${snapshot.audit_date} audit. Review the five ML-DSA-44 and TxV2 checks at commit ${repo.short_sha}.`;
  return { repo, path, title, description };
}
export async function generateMetadata(props: Props) {
  const { path, title, description } = await report(props);
  return pageMetadata(path, title, description);
}
export default async function Report(props: Props) {
  const { repo, path, title, description } = await report(props);
  return (
    <main className="audit-report">
      <PageViews path={path} />
      <JsonLd
        data={{
          "@type": "Report",
          headline: title,
          description,
          url: origin + path,
          datePublished: snapshot.generated_at,
          isPartOf: { "@id": origin + "/#dataset" },
          about: {
            "@type": "SoftwareSourceCode",
            name: repo.name,
            codeRepository: repo.url,
            version: repo.head_sha,
          },
        }}
      />
      <a href="/#repositories">← All repositories</a>
      <div className="meta">
        Solana post-quantum readiness · {snapshot.audit_date}
      </div>
      <h1>{repo.name}</h1>
      <p>
        {repo.repo} · Edgenet {snapshot.edgenet_version}
      </p>
      <h2>
        {repo.score}/100 · {repo.grade}
      </h2>
      <p>
        Each check contributes 20 points for a pass, 10 for partial support and
        0 for a failure. The score reflects static analysis of this commit.
      </p>
      <Evidence repo={repo} />
      <footer className="flex">
        <a href={source + "/blob/main/audit.py"}>Audit methodology</a>
        <a href={"/evidence/" + repo.head_sha + ".json"}>Download JSON</a>
      </footer>
    </main>
  );
}
