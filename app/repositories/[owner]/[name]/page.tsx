import { ResultsBackLink } from "../../../ResultsNavigation";
import CopyEvidence from "./CopyEvidence";
import { pathToMax } from "../../../../lib/path";
import { dependencies } from "../../../../lib/graph";
import { blockerHref } from "../../../../lib/blockerLinks";
import SiteFooter from "../../../SiteFooter";
import SiteHeader from "../../../SiteHeader";
import type { CSSProperties } from "react";
import {
  audit as snapshot,
  findReport,
  reportParams,
} from "../../../../lib/reports";
import {
  guideLink,
  origin,
  reportPath,
  source,
  pageMetadata,
} from "../../../../lib/site";
import constellation from "../../../../data/constellation.json";
import PageViews from "../../../Analytics";
import JsonLd from "../../../JsonLd";
import {
  runtimeLabels,
  runtimeState,
  tierLabel,
  tierOf,
  tiers,
} from "../../../../lib/audit";
import { Evidence } from "../../../Evidence";
import "../../../dashboard.css";
import styles from "./report.module.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return reportParams();
}

const constellationByRepo = new Map<
  string,
  (typeof constellation.repos)[number]
>();
for (const r of constellation.repos) {
  const key = r.repo.toLowerCase();
  if (!constellationByRepo.has(key)) constellationByRepo.set(key, r);
}

type Props = PageProps<"/repositories/[owner]/[name]">;
async function report({ params }: Props) {
  const repo = findReport(await params);
  const path = reportPath(repo.repo);
  const client = constellationByRepo.get(repo.repo.toLowerCase());
  const title =
    repo.name +
    (client
      ? " | Solana PQ and Constellation Readiness"
      : " | Solana Post-Quantum Readiness");
  const description = `${repo.repo} scored ${repo.score}/${repo.max_score ?? 100} for post-quantum readiness (${runtimeLabels[runtimeState(repo)]})${client ? ` and ${client.score}/100 for Constellation` : ""}. See the evidence for each check at the scanned commit${client ? "s" : ""}.`;
  return { repo, client, path, title, description };
}
export async function generateMetadata(props: Props) {
  const { path, title, description } = await report(props);
  return pageMetadata(path, title, description);
}
export default async function Report(props: Props) {
  const { repo, client, path, title, description } = await report(props);
  const blocker = dependencies.find((e) => e.repo === repo.repo);
  const maximum = repo.max_score ?? 100;
  const track = repo.source_only ? "Programs & tools" : "Transaction handling";
  const verdict = repo.source_only
    ? "Source checks only"
    : runtimeLabels[runtimeState(repo)];
  const next = pathToMax(repo).steps[0];
  const tested = repo.runtime_evidence ?? repo.library_test;
  const evidence = [
    `SolPQ · ${repo.repo} · ${repo.score}/${maximum} · ${track}`,
    `Scanned ${snapshot.audit_date} · ${repo.head_sha}`,
    verdict,
    ...(tested
      ? [
          `${repo.runtime_evidence ? "Runtime test" : "Library only"} · ${tested.package}@${tested.version} · ${tested.passed}/${tested.fixtures} V2 fixtures passed on ${tested.tested_at.slice(0, 10)}`,
        ]
      : []),
    next ? "Next check · " + next.title : "Keep the checks running in CI.",
    origin + path + "#pq-evidence",
    origin + "/evidence/" + repo.head_sha + ".json",
  ].join("\n");
  const percent = Math.round((repo.score / maximum) * 100);
  const tier = tiers[tierOf(repo)];
  const readiness = repo.no_reader
    ? tierLabel(repo).toLowerCase()
    : repo.grade.toLowerCase() + " readiness";
  return (
    <>
      <SiteHeader page="report" hasConstellation={!!client} />
      <main id="content" tabIndex={-1} className="audit-report">
        <PageViews path={path} />
        <JsonLd
          data={{
            "@type": "Report",
            headline: title,
            description,
            url: origin + path,
            datePublished: snapshot.generated_at,
            isPartOf: [
              { "@id": origin + "/#dataset" },
              ...(client
                ? [{ "@id": origin + "/constellation/#dataset" }]
                : []),
            ],
            about: {
              "@type": "SoftwareSourceCode",
              name: repo.name,
              codeRepository: repo.url,
              version: Array.from(
                new Set([repo.head_sha, client?.head_sha ?? repo.head_sha]),
              ),
            },
          }}
        />
        <nav className={styles.bar} aria-label="Repository navigation">
          <div className="report-breadcrumb">
            <ResultsBackLink repo={repo.repo}>
              <span aria-hidden="true">←&nbsp;</span>
              <span className={styles.all}>All&nbsp;</span>repositories
            </ResultsBackLink>
            <span className="report-sep" aria-hidden="true">
              /
            </span>
            <a
              className="report-track-link"
              data-track={repo.source_only ? "source" : "runtime"}
              href={
                repo.source_only
                  ? "/?track=source#repositories"
                  : "/?track=runtime#repositories"
              }
            >
              {repo.source_only
                ? "Track 2: Programs & tools"
                : "Track 1: Transaction-handling"}
            </a>
          </div>
          <div className="report-jumps">
            <a href="#pq-evidence">PQ evidence ↓</a>
            <a href="#next-steps">Next steps ↓</a>
            {client && (
              <a href="#constellation">
                Constellation
                <span className={styles.extra}>
                  &nbsp;· {client.score}/100
                </span>{" "}
                ↓
              </a>
            )}
          </div>
        </nav>
        <section className={styles.hero} aria-labelledby="report-title">
          <div className={styles.heading}>
            <div className={styles.eyebrow}>
              <span>Post-quantum readiness</span>
              <span>Scanned {snapshot.audit_date}</span>
            </div>
            <h1 id="report-title">{repo.name}</h1>
            <p className={styles.identity}>
              <code>{repo.repo}</code>
              <span aria-hidden="true">·</span>
              <span>Edgenet {snapshot.edgenet_version}</span>
            </p>
            <div className={styles.heroActions}>
              <a href={guideLink(repo.repo, "local-check")}>
                Check a local branch
              </a>
              <a href={guideLink(repo.repo, "agent-setup")}>Set up agent</a>
              <a href={guideLink(repo.repo, "ci-check")}>
                Generate PQ workflow
              </a>
            </div>
          </div>
          <div
            className={styles.scorePanel}
            style={
              {
                "--full-rows": Math.floor(percent / 10),
                "--remainder": percent % 10,
                "--grade": `var(--${tier.color})`,
              } as CSSProperties
            }
          >
            <div
              className={styles.gauge}
              role="img"
              aria-label={`${repo.score} of ${maximum} points, ${readiness}`}
            >
              <div>
                <strong>{repo.score}</strong>
                <span>of {maximum}</span>
              </div>
            </div>
            <div className={styles.scoreCopy}>
              <span className={styles.status}>{readiness}</span>
              <p>{verdict}</p>
              <a href="#next-steps">
                {next ? "See next steps" : "Keep checks passing"} ↓
              </a>
            </div>
          </div>
        </section>
        <div className={styles.tools}>
          <a
            href={`/sync/?project=${encodeURIComponent(repo.repo)}#infrastructure`}
          >
            Trace in Sync <span aria-hidden="true">↗</span>
          </a>
          <a
            href={
              "/pulse/?subject=" +
              encodeURIComponent(repo.repo) +
              "#pulse-updates"
            }
          >
            Watch updates
          </a>
          {blocker && <a href={blockerHref(blocker)}>View V2 blocker</a>}

          <CopyEvidence text={evidence} />
        </div>
        <div className={styles.method}>
          <details className={styles.context}>
            <summary>
              <h2>What this score means</h2>
            </summary>
            <p>
              {repo.source_only ? (
                <>
                  Scored on the{" "}
                  <strong>programs &amp; tools (source-only)</strong> track:
                  five applicable static checks worth 20, 10 or 0 points each
                  (100 max). Full credit on signatures requires post-quantum
                  primitives without hardcoded 64-byte sizes, so zero-breakage
                  non-crypto repositories reach 90/100 and PQ-native
                  repositories reach 100/100. Any breakage failure caps the
                  score at 60/100. This track is left out of the
                  transaction-handling average.
                </>
              ) : (
                <>
                  Each source check contributes 10, 5 or 0 points (50 max). Full
                  credit on signatures requires post-quantum primitives without
                  hardcoded 64-byte sizes.{" "}
                  {repo.no_reader
                    ? "This transaction-lifecycle repository has no standalone raw transaction decoder to test for the remaining 50 runtime and PQ points, so it caps at 50/100 and is left out of the tested reader average."
                    : "The other 50 points require a complete V2 8 KiB test pass (+20), 12 KiB wire support without an 8 KiB cap (+10), and verified end-to-end PQ signing and verification (+20)."}
                </>
              )}
            </p>
          </details>
          <a href="/#scoring">See how the 100-point score is formed</a>
        </div>
        <div id="pq-evidence">
          <Evidence repo={repo} nextStepsId="next-steps" />
        </div>
        {client && (
          <section id="constellation">
            <div className="meta">
              New Constellation proposal · {constellation.audit_date}
            </div>
            <h2
              style={{
                color:
                  client.grade === "UNOBSERVED"
                    ? "var(--muted)"
                    : `var(--${tiers[tierOf(client)].color})`,
              }}
            >
              Constellation readiness · {client.score}/100
            </h2>
            <p>
              This independent score measures transaction handling in source
              code. An unobserved signal earns zero points.{" "}
              {client.no_client &&
                "Our scan and review found no code here that sends or prices transactions, apart from any developer tools and demos, so it is not counted in the average. "}
              <a href="/constellation/#scoring">Read the five rules</a> or{" "}
              <a href="/constellation/#repositories">compare repositories</a>.{" "}
              <a href={guideLink(client.repo, "local-check", true)}>
                Check a Constellation branch
              </a>{" "}
              ·{" "}
              <a href={guideLink(client.repo, "agent-setup", true)}>
                Set up Constellation agent
              </a>{" "}
              ·{" "}
              <a href={guideLink(client.repo, "ci-check", true)}>
                Generate Constellation workflow
              </a>
              .
            </p>
            <Evidence repo={client} kind="constellation" />
          </section>
        )}
        <div className="report-actions">
          <a href={source + "/blob/main/audit.py"}>Audit methodology</a>
          <a href={"/evidence/" + repo.head_sha + ".json"}>PQ JSON</a>
          {client && (
            <a href={"/constellation/evidence/" + client.head_sha + ".json"}>
              Constellation JSON
            </a>
          )}
        </div>
      </main>
      <SiteFooter kind="pq" />
    </>
  );
}
