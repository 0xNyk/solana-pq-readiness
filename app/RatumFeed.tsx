"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const RATUM_SITE_URL = "https://ratum.xyz";
const RATUM_FEED_URL = "https://ratum.xyz/index.json";
const JOE_X_URL = "https://x.com/JoeStrangeQ";
const CACHE_KEY = "solpq:ratum-index-v3";
const CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

export interface RatumSummary {
  totalPrograms: number;
  immutableCount: number;
  immutablePct: number;
  mutableCount: number;
  mutablePct: number;
  otterSecVerified: number;
  otterSecPct: number;
  sbpfV3Count: number;
  sbpfV3Pct: number;
  cleanRiskCount: number;
  pqcCounts: {
    p0: number;
    p1: number;
    p2: number;
    p3: number;
    p5: number;
  };
  totalElfMiB: number;
  totalRentSol: number;
}

export interface RatumFeedData {
  schema: string;
  generatedAt: string;
  cluster: string;
  pqcRubric: string;
  autoSyncInterval: string;
  summary: RatumSummary;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseRatumPayload(raw: unknown): RatumFeedData | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const summary = obj.summary as Record<string, unknown> | undefined;
  const pqc = summary?.pqcCounts as Record<string, unknown> | undefined;
  if (
    !isNonEmptyString(obj.schema) ||
    !isNonEmptyString(obj.generatedAt) ||
    !isNonEmptyString(obj.cluster) ||
    !isNonEmptyString(obj.pqcRubric) ||
    !isNonEmptyString(obj.autoSyncInterval) ||
    !summary ||
    !pqc
  ) {
    return null;
  }

  const nums = [
    summary.totalPrograms,
    summary.immutableCount,
    summary.immutablePct,
    summary.mutableCount,
    summary.mutablePct,
    summary.otterSecVerified,
    summary.otterSecPct,
    summary.sbpfV3Count,
    summary.sbpfV3Pct,
    summary.cleanRiskCount,
    summary.totalElfMiB,
    summary.totalRentSol,
    pqc.p0,
    pqc.p1,
    pqc.p2,
    pqc.p3,
    pqc.p5,
  ];
  if (!nums.every(isFiniteNumber)) return null;

  return {
    schema: obj.schema,
    generatedAt: obj.generatedAt,
    cluster: obj.cluster,
    pqcRubric: obj.pqcRubric,
    autoSyncInterval: obj.autoSyncInterval,
    summary: {
      totalPrograms: summary.totalPrograms as number,
      immutableCount: summary.immutableCount as number,
      immutablePct: summary.immutablePct as number,
      mutableCount: summary.mutableCount as number,
      mutablePct: summary.mutablePct as number,
      otterSecVerified: summary.otterSecVerified as number,
      otterSecPct: summary.otterSecPct as number,
      sbpfV3Count: summary.sbpfV3Count as number,
      sbpfV3Pct: summary.sbpfV3Pct as number,
      cleanRiskCount: summary.cleanRiskCount as number,
      pqcCounts: {
        p0: pqc.p0 as number,
        p1: pqc.p1 as number,
        p2: pqc.p2 as number,
        p3: pqc.p3 as number,
        p5: pqc.p5 as number,
      },
      totalElfMiB: summary.totalElfMiB as number,
      totalRentSol: summary.totalRentSol as number,
    },
  };
}

function formatUtcTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getUTCDate()).padStart(2, "0");
  const hh = String(parsed.getUTCHours()).padStart(2, "0");
  const min = String(parsed.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`;
}

/** The feed states its own schedule. Four missed updates means it is not live. */
function isStale({ generatedAt, autoSyncInterval }: RatumFeedData): boolean {
  const hours = Number(/^(\d+)h$/.exec(autoSyncInterval)?.[1] ?? 6);
  return !(
    Date.now() - new Date(generatedAt).getTime() <=
    4 * hours * 3_600_000
  );
}

function readCachedFeed(): RatumFeedData | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: unknown; data?: unknown };
    if (
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > CACHE_TTL_MS
    ) {
      return null;
    }
    return parseRatumPayload(parsed.data);
  } catch {
    return null;
  }
}

function writeCachedFeed(data: RatumFeedData): void {
  try {
    window.sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data }),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

type FeedState =
  | { status: "loading" }
  | { status: "ready"; data: RatumFeedData }
  | { status: "unavailable" };

export default function RatumFeed() {
  const [state, setState] = useState<FeedState>({ status: "loading" });

  const pending = useRef<AbortController | null>(null);
  const loadFeed = useCallback(async (bypassCache = false) => {
    pending.current?.abort();
    pending.current = null;
    if (!bypassCache) {
      const cached = readCachedFeed();
      if (cached) {
        setState({ status: "ready", data: cached });
        return;
      }
    }

    setState({ status: "loading" });
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(RATUM_FEED_URL, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: unknown = await res.json();
      const parsed = parseRatumPayload(json);
      if (!parsed) throw new Error("Invalid Ratum index schema");
      if (pending.current !== controller) return;
      writeCachedFeed(parsed);
      setState({ status: "ready", data: parsed });
    } catch {
      if (pending.current === controller) setState({ status: "unavailable" });
    } finally {
      if (pending.current === controller) pending.current = null;
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    void loadFeed(false);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [loadFeed]);

  const data = state.status === "ready" ? state.data : null;
  const s = data?.summary;
  const stale = data !== null && isStale(data);
  const total = s && s.totalPrograms > 0 ? s.totalPrograms : 1;

  const tiers = s
    ? [
        {
          id: "P0",
          label: "Classical-Locked",
          count: s.pqcCounts.p0,
          color: "var(--red)",
        },
        {
          id: "P1",
          label: "Curve-Exposed",
          count: s.pqcCounts.p1,
          color: "var(--orange)",
        },
        {
          id: "P2",
          label: "Upgrade-Key Risk",
          count: s.pqcCounts.p2,
          color: "var(--gold)",
        },
        {
          id: "P3",
          label: "Zero-Migration",
          count: s.pqcCounts.p3,
          color: "var(--mint)",
        },
        {
          id: "P5",
          label: "PQC-Native",
          count: s.pqcCounts.p5,
          color: "var(--soft)",
        },
      ]
    : [];

  return (
    <section
      id="mainnet-elf-layer"
      tabIndex={-1}
      className="replay-section ratum-section"
      aria-labelledby="ratum-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            {data && !stale
              ? `Ratum · Updated every ${data.autoSyncInterval}`
              : "Ratum"}
          </div>
          <h2 id="ratum-heading">Mainnet Deployed-ELF Readiness</h2>
          <p className="sim-sub">
            The index checks source code.{" "}
            <a
              href={RATUM_SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ratum-inline-link"
            >
              Ratum
            </a>{" "}
            (by{" "}
            <a
              href={JOE_X_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ratum-inline-link"
            >
              @JoeStrangeQ
            </a>
            ) scans deployed Solana programs for upgrade authority keys, sBPF v3
            and OtterSec verification. It scores readiness on a separate scale
            from 0 to 5.
          </p>
        </div>

        <div className="ratum-actions">
          <span
            className={
              "ratum-status-pill" +
              (state.status === "ready" && !stale
                ? " is-live"
                : state.status === "unavailable" || stale
                  ? " is-warn"
                  : "")
            }
          >
            {state.status === "ready" && data
              ? `${stale ? "Last updated" : "Live"} · ${formatUtcTimestamp(data.generatedAt)}`
              : state.status === "loading"
                ? "Syncing live feed..."
                : "Live feed unavailable"}
          </span>
          <a
            className="replay-repo-btn"
            href={RATUM_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open ratum.xyz
          </a>
          <a
            className="ratum-json-btn"
            href={RATUM_FEED_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            index.json
          </a>
        </div>
      </div>

      {state.status === "loading" && (
        <div className="replay-kpis" aria-busy="true">
          {[
            "Mainnet Programs",
            "Upgrade Keys",
            "sBPF v3 / OtterSec",
            "5/5 PQC-Native",
          ].map((label) => (
            <div className="replay-kpi ratum-skeleton" key={label}>
              <span className="replay-kpi-label">{label}</span>
              <b className="replay-kpi-val">...</b>
              <small>Loading live ratum.xyz/index.json</small>
            </div>
          ))}
        </div>
      )}

      {state.status === "unavailable" && (
        <div className="ratum-fallback" role="status">
          <p>
            Could not fetch live deployed-ELF receipts from{" "}
            <a href={RATUM_FEED_URL} target="_blank" rel="noopener noreferrer">
              ratum.xyz/index.json
            </a>{" "}
            right now. You can inspect the Mainnet ELF index directly on{" "}
            <a href={RATUM_SITE_URL} target="_blank" rel="noopener noreferrer">
              ratum.xyz
            </a>
            .
          </p>
          <button
            type="button"
            className="ratum-retry-btn"
            onClick={() => void loadFeed(true)}
          >
            Retry live feed
          </button>
        </div>
      )}

      {state.status === "ready" && data && s && (
        <>
          <div className="replay-kpis">
            <div className="replay-kpi">
              <span className="replay-kpi-label">Mainnet Programs</span>
              <b className="replay-kpi-val">
                {s.totalPrograms.toLocaleString("en-US")}
              </b>
              <small>
                {s.totalElfMiB.toFixed(2)} MiB ELF · {s.totalRentSol.toFixed(2)}{" "}
                SOL rent
              </small>
            </div>

            <div className="replay-kpi">
              <span className="replay-kpi-label">Mutable Upgrade Keys</span>
              <b className="replay-kpi-val is-red">
                {s.mutableCount} / {s.totalPrograms}
              </b>
              <small>
                {s.mutablePct}% mutable · {s.immutableCount} immutable (
                {s.immutablePct}%)
              </small>
            </div>

            <div className="replay-kpi">
              <span className="replay-kpi-label">sBPF v3 / OtterSec</span>
              <b className="replay-kpi-val is-mint">
                {s.sbpfV3Count} / {s.otterSecVerified}
              </b>
              <small>
                {s.sbpfV3Pct}% sBPF v3 · {s.otterSecPct}% OtterSec verified
              </small>
            </div>

            <div className="replay-kpi">
              <span className="replay-kpi-label">5/5 PQC-Native</span>
              <b
                className={
                  "replay-kpi-val " +
                  (s.pqcCounts.p5 === 0 ? "is-red" : "is-mint")
                }
              >
                {s.pqcCounts.p5}
              </b>
              <small>
                0-5 Mainnet rubric · {s.pqcCounts.p3} at 3/5 Zero-Migration
              </small>
            </div>
          </div>

          <div className="ratum-pqc-panel">
            <div className="ratum-pqc-head">
              <span className="replay-kpi-label">
                Mainnet 0-5 PQC Distribution ({data.cluster})
              </span>
              <span className="ratum-pqc-meta">
                {s.cleanRiskCount}{" "}
                {s.cleanRiskCount === 1
                  ? "clean-risk program"
                  : "clean-risk programs"}{" "}
                · schema {data.schema}
              </span>
            </div>

            <div
              className="ratum-pqc-bar"
              role="img"
              aria-label={`PQC tier distribution: P0 ${s.pqcCounts.p0}, P1 ${s.pqcCounts.p1}, P2 ${s.pqcCounts.p2}, P3 ${s.pqcCounts.p3}, P5 ${s.pqcCounts.p5}`}
            >
              {tiers
                .filter((t) => t.count > 0)
                .map((t) => (
                  <span
                    key={t.id}
                    className="ratum-pqc-seg"
                    style={{
                      width: `${(t.count / total) * 100}%`,
                      background: t.color,
                    }}
                    title={`${t.id} ${t.label}: ${t.count}`}
                  />
                ))}
            </div>

            <div className="ratum-tier-grid">
              {tiers.map((t) => (
                <div className="ratum-tier-item" key={t.id}>
                  <span
                    className="ratum-tier-dot"
                    style={{ background: t.color }}
                    aria-hidden="true"
                  />
                  <span className="ratum-tier-code">{t.id}</span>
                  <span className="ratum-tier-name">{t.label}</span>
                  <b className="ratum-tier-count">{t.count}</b>
                </div>
              ))}
            </div>

            <p className="ratum-rubric">
              {data.pqcRubric}. Ratum reads Mainnet RPC. We load{" "}
              <a
                href={RATUM_FEED_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                ratum.xyz/index.json
              </a>{" "}
              when you open this page.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
