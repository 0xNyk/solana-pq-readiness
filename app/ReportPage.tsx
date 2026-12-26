import Icon from "./Icon";
import ReportNavigation from "./ReportNavigation";
import { reportPages, type ReportPath } from "../lib/sections";
import PageViews from "./Analytics";
import MovedSections from "./MovedSections";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import "./dashboard.css";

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
                <span aria-hidden="true">
                  <i
                    style={{
                      width: total ? (100 * count) / total + "%" : "0%",
                    }}
                  />
                </span>
                <b>{count.toLocaleString("en-US")}</b>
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
