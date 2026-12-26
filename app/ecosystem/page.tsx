import { upstreamBlockers } from "../../lib/blockers";
import { reportPages } from "../../lib/sections";
import { pageMetadata } from "../../lib/site";
import ReportPage from "../ReportPage";
import Community from "../reports/Community";
import { CrossChain, WalletCustody } from "../reports/EcosystemMatrix";
import Exposure from "../reports/Exposure";
import Suite from "../reports/Suite";
import UpstreamBlockers from "../reports/UpstreamBlockers";
import ValidatorClients from "../reports/ValidatorClients";

const path = "/ecosystem/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Blocked repositories",
        section: "upstream-blockers",
        groups: [
          ["Direct test failures", upstreamBlockers.totalDirectFailed],
          ["Downstream", upstreamBlockers.totalDownstreamBlocked],
        ],
      }}
    >
      <UpstreamBlockers />
      <ValidatorClients />
      <WalletCustody />
      <CrossChain />
      <Exposure />
      <Suite />
      <Community />
    </ReportPage>
  );
}
