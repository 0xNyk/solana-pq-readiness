import { past, planned } from "../../lib/roadmap";
import { reportPages } from "../../lib/sections";
import { pageMetadata } from "../../lib/site";
import ReportPage from "../ReportPage";
import Roadmap from "../reports/Roadmap";

const milestones = [...past, ...planned];
const path = "/roadmap/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Roadmap milestones",
        section: "roadmap-timeline",
        groups: ["Shipped", "Tested", "Running", "Planned"].map((label) => [
          label,
          milestones.filter((item) => item.status === label).length,
        ]),
      }}
    >
      <Roadmap />
    </ReportPage>
  );
}
