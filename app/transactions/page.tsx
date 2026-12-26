import SavedReplay from "../reports/SavedReplay";
import { reportPages } from "../../lib/sections";
import { pageMetadata } from "../../lib/site";
import ReportPage from "../ReportPage";
import study from "../../replay/blocks.json";
import snapshot from "../../data/scoreboard.json";
import Replay from "../reports/Replay";
import CodeMatrix from "../reports/CodeMatrix";
import SdkTests from "../reports/SdkTests";
import InvalidTests from "../reports/InvalidTests";
import ProviderTests from "../reports/ProviderTests";
import Inspector from "../Inspector";
import Simulator from "../Simulator";

const path = "/transactions/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };
const failCount = snapshot.repos.filter(
  (r) => r.checks.wire_limit.status === "FAIL",
).length;

export default function Page() {
  return (
    <ReportPage path={path}>
      <Inspector
        sample={study.groups["Jupiter v6"].examples.rescued.signature}
      />
      <SavedReplay />
      <Replay />
      <SdkTests />
      <ProviderTests />
      <InvalidTests />
      <CodeMatrix />
      <Simulator total={snapshot.repos.length} failCount={failCount} />
    </ReportPage>
  );
}
