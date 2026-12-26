import manifest from "../../data/benchmarks.json";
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

const figures = manifest.benchmarks.flatMap((item) => item.figures);
const path = "/research/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };

export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Benchmark figures",
        section: "benchmark-index",
        groups: [
          ["Measured", figures.filter((f) => f.kind === "measured").length],
          ["Modeled", figures.filter((f) => f.kind === "modeled").length],
          ["Calculated", figures.filter((f) => f.kind === "exact").length],
        ],
      }}
    >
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
