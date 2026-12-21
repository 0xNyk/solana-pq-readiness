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
    <main className="wrap">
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
      <nav className="topnav">
        <a href="/" className="nav-back">
          &larr; Back to Solana PQ Readiness Index
        </a>
        <a
          href="https://github.com/0xNyk/solana-pq-sdk-stack"
          target="_blank"
          rel="noopener noreferrer"
          className="nav-gh"
        >
          GitHub: 0xNyk/solana-pq-sdk-stack
        </a>
      </nav>
      <header>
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
      </header>
      <p className="subtitle">
        Demo only. Keys stay in this tab. Transactions use a random blockhash
        and are never broadcast.
      </p>
      <Workbench />
    </main>
  );
}
