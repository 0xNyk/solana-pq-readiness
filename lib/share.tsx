import { ImageResponse } from "next/og";
import { origin } from "./site";
import { audit } from "./reports";

const mint = "#66efbf";
export function shareCard(
  title: string,
  label: string,
  metrics: [string, string][],
) {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: "linear-gradient(125deg,#07090b 57%,#12362c)",
        color: "#f6f6f6",
        width: "100%",
        height: "100%",
        padding: "60px 72px",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 28,
          color: mint,
        }}
      >
        <svg width="48" height="42" viewBox="0 0 30 26" fill={mint}>
          <path d="M5 1h25l-5 5H0zM0 10h25l5 5H5zM5 19h25l-5 5H0z" />
        </svg>
        <span style={{ marginLeft: 16 }}>Solana PQ Readiness Index</span>
        <span style={{ marginLeft: "auto", color: "#c1d0cc" }}>
          {new URL(origin).host}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ color: "#c1d0cc", fontSize: 30, marginBottom: 12 }}>
          {label}
        </span>
        <span
          style={{
            fontWeight: 700,
            fontSize: 76,
            lineHeight: 1.04,
            letterSpacing: "-3px",
          }}
        >
          {title}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          borderTop: "2px solid #34463e",
          paddingTop: 28,
        }}
      >
        {metrics.map(([value, caption]) => (
          <div
            key={caption}
            style={{
              display: "flex",
              flexDirection: "column",
              width: "33.33%",
            }}
          >
            <span style={{ fontSize: 44, fontWeight: 700, color: mint }}>
              {value}
            </span>
            <span style={{ fontSize: 24, marginTop: 4, color: "#c1d0cc" }}>
              {caption}
            </span>
          </div>
        ))}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}

export const auditLabel =
  "Static audit · " + audit.audit_date + " · Edgenet " + audit.edgenet_version;
