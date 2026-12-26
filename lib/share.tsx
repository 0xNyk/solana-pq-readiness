import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import Mark from "../app/Mark";
import { origin } from "./site";
import { audit } from "./reports";

const font = (path: string) =>
  readFileSync(join(process.cwd(), "node_modules/@fontsource", path));
const fonts = [
  {
    name: "Geist",
    weight: 400 as const,
    data: font("geist/files/geist-latin-400-normal.woff"),
  },
  {
    name: "Geist",
    weight: 600 as const,
    data: font("geist/files/geist-latin-600-normal.woff"),
  },
  {
    name: "Geist Mono",
    weight: 400 as const,
    data: font("geist-mono/files/geist-mono-latin-400-normal.woff"),
  },
];

const focal = { x: 984, y: 256 };
const nodes = Array.from({ length: 19 * 17 }, (_, i) => ({
  x: focal.x + ((i % 19) - 12) * 30,
  y: focal.y + (Math.floor(i / 19) - 8) * 30,
}));
const rays = Array.from({ length: 20 }, (_, i) => {
  const angle = (i * Math.PI) / 10;
  const length = i % 5 === 0 ? 235 : i % 2 ? 195 : 135;
  return {
    x: focal.x + Math.cos(angle) * length,
    y: focal.y + Math.sin(angle) * length,
    axis: i % 5 === 0,
  };
});

const background = "#000000";
const artBox = { x: 600, y: 0, width: 600, height: 510 };

// Drawn once per worker: this SVG took most of each card's render time.
let art: Promise<string> | undefined;

async function renderArt() {
  const image = new ImageResponse(
    <div
      style={{
        display: "flex",
        background,
        width: "100%",
        height: "100%",
      }}
    >
      <svg
        width={artBox.width}
        height={artBox.height}
        viewBox={`${artBox.x} ${artBox.y} ${artBox.width} ${artBox.height}`}
      >
        {nodes.map(({ x, y }) => (
          <circle
            key={x + "," + y}
            cx={x}
            cy={y}
            r="1.2"
            fill="#737373"
            opacity={Math.max(
              0.12,
              0.9 - Math.hypot(x - focal.x, y - focal.y) / 400,
            )}
          />
        ))}
        {rays.map(({ x, y, axis }) => (
          <line
            key={x + "," + y}
            x1={focal.x}
            y1={focal.y}
            x2={x}
            y2={y}
            stroke={axis ? "#737373" : "#383838"}
            strokeWidth="1"
          />
        ))}
        <circle cx={focal.x} cy={focal.y} r="5" fill="#f7f7f7" />
      </svg>
    </div>,
    { width: artBox.width, height: artBox.height, fonts: [fonts[0]] },
  );
  const png = Buffer.from(await image.arrayBuffer());
  return "data:image/png;base64," + png.toString("base64");
}

export async function shareCard(
  title: string,
  label: string,
  metrics: [string, string][],
) {
  art ??= renderArt().catch((error) => {
    art = undefined;
    throw error;
  });
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        background,
        color: "#f7f7f7",
        width: "100%",
        height: "100%",
        padding: 20,
        fontFamily: "Geist",
      }}
    >
      <img
        src={await art}
        alt=""
        width={artBox.width}
        height={artBox.height}
        style={{ position: "absolute", top: artBox.y, left: artBox.x }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flex: 1,
          border: "1px solid #242424",
          borderRadius: 8,
          padding: "34px 47px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.6px",
          }}
        >
          <Mark size={44} />
          <span style={{ marginLeft: 14 }}>{new URL(origin).host}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 700 }}>
          <span
            style={{
              fontFamily: "Geist Mono",
              color: "#a3a3a3",
              fontSize: 20,
              marginBottom: 18,
            }}
          >
            {label}
          </span>
          <span
            style={{
              fontWeight: 600,
              fontSize: title.length > 40 ? 52 : 62,
              lineHeight: 1.06,
              letterSpacing: "-2.2px",
            }}
          >
            {title}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            borderTop: "1px solid #383838",
            paddingTop: 24,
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
              <span style={{ fontFamily: "Geist Mono", fontSize: 36 }}>
                {value}
              </span>
              <span style={{ fontSize: 22, marginTop: 4, color: "#a3a3a3" }}>
                {caption}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, fonts },
  );
}

export const auditLabel =
  "Static audit · " + audit.audit_date + " · Edgenet " + audit.edgenet_version;
