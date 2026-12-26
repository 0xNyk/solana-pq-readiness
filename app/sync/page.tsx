import ReportPage from "../ReportPage";
import { pageMetadata } from "../../lib/site";
import { reportPages } from "../../lib/sections";
import { syncFeed } from "../../lib/sync";
import { dependencies } from "../../lib/graph";
import Explorer from "./Explorer";
import Payment from "./Payment";
import styles from "./sync.module.css";

const path = "/sync/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };
export default function Page() {
  return (
    <ReportPage path={path}>
      <div className={styles.sync}>
        <Explorer feed={syncFeed} edges={dependencies} />
        <Payment />
      </div>
    </ReportPage>
  );
}
