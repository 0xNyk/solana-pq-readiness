import ReportPage from "../ReportPage";
import { pageMetadata } from "../../lib/site";
import { reportPages } from "../../lib/sections";
import { syncFeed } from "../../lib/sync";
import { dependencies } from "../../lib/graph";
import Explorer from "./Explorer";
import { overview, registry, releaseActivity } from "../../lib/infrastructure";
import RegistryGraph from "./Registry";
import { Validators, Protocol } from "./Upgrades";
import Payment from "./Payment";
import styles from "./sync.module.css";

const path = "/sync/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };
export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Infrastructure projects",
        section: "infrastructure",
        groups: [
          ["Indexed", overview.indexed],
          ["Unscored", overview.projects - overview.indexed],
        ],
      }}
    >
      <div className={styles.sync}>
        <RegistryGraph graph={registry} />
        <Validators indexed={registry.nodes.map((n) => n.repo)} />
        <Protocol />
        <Explorer
          releases={releaseActivity}
          feed={syncFeed}
          edges={dependencies}
        />
        <Payment />
      </div>
    </ReportPage>
  );
}
