import Icon from "./Icon";
import ReportNavigation from "./ReportNavigation";
import { reportPages, type ReportPath } from "../lib/sections";
import PageViews from "./Analytics";
import MovedSections from "./MovedSections";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import "./dashboard.css";

const tasks: Record<ReportPath, [string, string, string, string]> = {
  "/roadmap/": [
    "Plan an upgrade",
    "#what-to-do",
    "Track activation",
    "/interop/#validators",
  ],
  "/transactions/": [
    "Inspect a transaction",
    "#inspector",
    "Compare releases",
    "/interop/#release-matrix",
  ],
  "/ecosystem/": [
    "Find blockers",
    "#upstream-blockers",
    "Trace dependencies",
    "/interop/#resolved-dependencies",
  ],
  "/research/": [
    "Explore benchmarks",
    "#benchmark-index",
    "View saved tests",
    "/interop/#downstream",
  ],
  "/pulse/": [
    "Review retests",
    "#pulse-retests",
    "Subscribe",
    "#pulse-sources",
  ],
  "/sync/": [
    "Explore the graph",
    "#infrastructure",
    "Trace a release",
    "/interop/#resolved-dependencies",
  ],
  "/interop/": [
    "Replay a payment",
    "#payment-readers",
    "Check downstream",
    "#downstream",
  ],
  "/developers/": [
    "Check locally",
    "#local-check",
    "Set up agent",
    "#agent-setup",
  ],
};
export default function ReportPage({
  path,
  summary,
  children,
}: {
  path: ReportPath;
  summary: {
    title: string;
    section: string;
    groups: [label: string, count: number][];
  };
  children: React.ReactNode;
}) {
  const { title, description, sections } = reportPages[path];
  const [action, destination, secondary, href] = tasks[path];
  const total = summary.groups.reduce((sum, [, count]) => sum + count, 0);
  return (
    <>
      <PageViews path={path} />
      <MovedSections />
      <SiteHeader page={path} />
      <main id="content" className="long-report" tabIndex={-1}>
        <div className="report-intro">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
            <div className="task-links">
              <a href={destination}>
                {action}
                <Icon path="M12 4v16m-6-6 6 6 6-6" />
              </a>
              <a href={href}>
                {secondary}
                <Icon
                  path={
                    href.startsWith("#")
                      ? "M12 4v16m-6-6 6 6 6-6"
                      : "M4 12h16m-6-6 6 6-6 6"
                  }
                />
              </a>
              {path === "/developers/" ? (
                <a href="#ci-check">Generate CI</a>
              ) : (
                <a href="/#start">Check my repo</a>
              )}
            </div>
          </div>
          <a className="report-summary" href={"#" + summary.section}>
            <span className="summary-title">
              <strong>{summary.title}</strong>
              <span>
                {total.toLocaleString("en-US")}{" "}
                <Icon path="M5 12h14m-6-6 6 6-6 6" />
              </span>
            </span>
            {summary.groups.map(([label, count]) => (
              <span key={label} className="summary-row">
                {label}
                <span className="summary-bar" aria-hidden="true">
                  <i
                    style={{
                      width: total ? (100 * count) / total + "%" : "0%",
                    }}
                  />
                </span>
                <b>{count.toLocaleString("en-US")}</b>
                <span className="summary-share">
                  {total
                    ? (count / total).toLocaleString("en-US", {
                        style: "percent",
                        maximumFractionDigits: 1,
                      })
                    : "—"}
                </span>
              </span>
            ))}
          </a>
        </div>
        <ReportNavigation sections={sections} />
        {children}
      </main>
      <SiteFooter kind="pq" page={path} />
    </>
  );
}
