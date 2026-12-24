import { reportPages } from "../../lib/sections";
import { pageMetadata } from "../../lib/site";
import ReportPage from "../ReportPage";
import Roadmap from "../reports/Roadmap";

const path = "/roadmap/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <ReportPage path={path}>
      <Roadmap />
    </ReportPage>
  );
}
