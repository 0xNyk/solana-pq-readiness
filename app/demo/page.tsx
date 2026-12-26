import SiteFooter from "../SiteFooter";
import SiteHeader from "../SiteHeader";
import { origin, pageMetadata } from "../../lib/site";
import JsonLd from "../JsonLd";
import Workbench from "./Workbench";
import "./demo.css";
const title = "Post-Quantum Solana Wallet & TxV2 Workbench (SIMD-0759)";
const description =
  "Try ML-DSA-44 key generation, off-curve ATA derivation, SIWS-PQ and TxV2 wire inspection locally in your browser.";
export const metadata = pageMetadata("/demo/", title, description);
export default function Demo() {
  return (
    <>
      <SiteHeader page="demo" />
      <main className="wrap" id="content" tabIndex={-1}>
        <JsonLd
          data={{
            "@type": "WebApplication",
            name: title,
            description,
            url: origin + "/demo/",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web browser",
          }}
        />
        <div className="workbench-head">
          <div>
            <h1>Post-Quantum Solana Wallet &amp; TxV2 Workbench</h1>
            <p className="subtitle">
              Real FIPS 204 ML-DSA-44 keygen, off-curve PDA derivation, PQ SIWS,
              and SIMD-0759 TxV2 wire inspection in your browser.
            </p>
          </div>
          <div className="badge-row">
            <span className="badge">SIMD-0759 TxV2</span>
            <span className="badge">SIMD-0742 8 KB</span>
            <span className="badge">FIPS 204 ML-DSA-44</span>
          </div>
        </div>
        <p className="subtitle">
          Demo only. Keys stay in this tab. Transactions use a random blockhash
          and are never broadcast.
        </p>
        <Workbench />
        <p className="workbench-links">
          <a href="https://github.com/0xNyk/solana-pq-sdk-stack">
            Wallet SDK on GitHub
          </a>
        </p>
      </main>
      <SiteFooter kind="pq" page="/demo/" />
    </>
  );
}
