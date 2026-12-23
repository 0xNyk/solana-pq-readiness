import { reportPages, type ReportPath } from "../lib/sections";
import PageViews from "./Analytics";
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
      <SiteHeader page={path} />
      <main id="content" tabIndex={-1}>
        <div className="report-intro">
          <h1>{title}</h1>
          <p>{description}</p>
          <nav aria-label="On this page">
            {Object.entries(sections).map(([id, label]) => (
              <a key={id} href={"#" + id}>
                {label}
              </a>
            ))}
          </nav>
        </div>
        {children}
      </main>
      <SiteFooter kind="pq" />
    </>
  );
}
