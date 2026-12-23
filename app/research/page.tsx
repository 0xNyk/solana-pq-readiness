import { reportPages } from "../../lib/sections";
import { pageMetadata } from "../../lib/site";
import ReportPage from "../ReportPage";
import BenchmarkIndex from "../reports/BenchmarkIndex";
import Benchmarks from "../reports/Benchmarks";
import BeyondSignatures from "../reports/BeyondSignatures";
import BlockCapacity from "../reports/BlockCapacity";
import Fees from "../reports/Fees";
import MigrationTime from "../reports/MigrationTime";
import Receipts from "../reports/Receipts";
import Research from "../reports/Research";
import ValidatorSpeed from "../reports/ValidatorSpeed";

const path = "/research/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <ReportPage path={path}>
      <BenchmarkIndex />
      <ValidatorSpeed />
      <BlockCapacity />
      <Fees />
      <MigrationTime />
      <Receipts />
      <BeyondSignatures />
      <Research />
      <Benchmarks />
    </ReportPage>
  );
}
