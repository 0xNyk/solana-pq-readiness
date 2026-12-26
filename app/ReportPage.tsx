import ReportNavigation from "./ReportNavigation";
import { reportPages, type ReportPath } from "../lib/sections";
import PageViews from "./Analytics";
import MovedSections from "./MovedSections";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import "./dashboard.css";

export default function ReportPage({
  path,
  children,
}: {
  path: ReportPath;
  children: React.ReactNode;
}) {
  const { title, description, sections } = reportPages[path];
  return (
    <>
      <PageViews path={path} />
      <MovedSections />
      <SiteHeader page={path} />
      <main id="content" className="long-report" tabIndex={-1}>
        <div className="report-intro">
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <ReportNavigation sections={sections} />
        {children}
      </main>
      <SiteFooter kind="pq" page={path} />
    </>
  );
}
