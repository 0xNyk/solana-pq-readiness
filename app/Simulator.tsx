"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const LEGACY_CAP = 1_232;
const V1_CAP = 4_096;
const TX_V2_CAP = 8_192;
const TARGET = 12_288;
const limits = [LEGACY_CAP, V1_CAP, TX_V2_CAP, TARGET];
const LOADED_ACCOUNTS_DATA_LIMIT = 64 * 1024 * 1024;

type PresetName = "transfer" | "jupiter" | "multisig" | "hybrid" | "target";

type SimulatorValues = {
  pqSigners: number;
  edSigners: number;
  accounts: number;
  instructions: number;
  accountRefs: number;
  dataBytes: number;
  computeUnits: number;
  priorityFee: number;
};

type SimulatorProps = {
  total: number;
  failCount: number;
};

// The swap and multisig shapes are single sampled transactions from replay/results.json:
// 3avwQwwq... (Jupiter v6) and 5NKZ5Dws... (Squads v4).
const PRESETS: Record<PresetName, SimulatorValues> = {
  target: {
    pqSigners: 3,
    edSigners: 0,
    accounts: 4,
    instructions: 1,
    accountRefs: 2,
    dataBytes: 902,
    computeUnits: 200_000,
    priorityFee: 0,
  },
  transfer: {
    pqSigners: 1,
    edSigners: 0,
    accounts: 3,
    instructions: 1,
    accountRefs: 2,
    dataBytes: 12,
    computeUnits: 10_000,
    priorityFee: 0,
  },
  jupiter: {
    pqSigners: 1,
    edSigners: 0,
    accounts: 27,
    instructions: 8,
    accountRefs: 55,
    dataBytes: 197,
    computeUnits: 200_000,
    priorityFee: 14_000,
  },
  multisig: {
    pqSigners: 2,
    edSigners: 0,
    accounts: 7,
    instructions: 2,
    accountRefs: 5,
    dataBytes: 21,
    computeUnits: 20_000,
    priorityFee: 2_549,
  },
  hybrid: {
    pqSigners: 1,
    edSigners: 1,
    accounts: 7,
    instructions: 2,
    accountRefs: 5,
    dataBytes: 21,
    computeUnits: 20_000,
    priorityFee: 2_549,
  },
};

const formatBytes = (value: number) => `${value.toLocaleString("en-US")} B`;

function margin(limit: number, bytes: number) {
  return bytes === limit
    ? "exact fit"
    : formatBytes(Math.abs(limit - bytes)) +
        (bytes > limit ? " over" : " free");
}

function ConfigInput({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  return (
    <div className="sim-num-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="sim-num"
        type="number"
        min={min}
        max={max}
        step="1"
        value={draft ?? value}
        onChange={(event) => {
          const field = event.currentTarget;
          setDraft(field.value);
          if (field.value !== "" && field.validity.valid)
            onChange(field.valueAsNumber);
        }}
        onBlur={(event) => {
          const n = event.currentTarget.valueAsNumber;
          if (Number.isFinite(n) && n !== value)
            onChange(Math.max(min, Math.min(max, Math.round(n))));
          setDraft(undefined);
        }}
      />
    </div>
  );
}

export default function Simulator({ total, failCount }: SimulatorProps) {
  const [values, setValues] = useState<SimulatorValues>(PRESETS.transfer);
  const [selectedPreset, setSelectedPreset] = useState<PresetName | null>(
    "transfer",
  );
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const copyTimer = useRef<number | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const calculation = useMemo(() => {
    // SIMD-0385 message layout with SIMD-0759 typed signatures.
    const header = 42;
    const config = 8 + (values.priorityFee > 0 ? 8 : 0);
    const pqSignatures = values.pqSigners * 3_734;
    const edSignatures = values.edSigners * 65;
    const accounts = values.accounts * 32;
    const instructions =
      values.instructions * 4 + values.accountRefs + values.dataBytes;
    const wireBytes =
      header + config + pqSignatures + edSignatures + accounts + instructions;

    const status =
      wireBytes > TARGET
        ? {
            label: "Exceeds 12 KiB target",
            className: "is-red",
            color: "var(--red)",
          }
        : wireBytes > TX_V2_CAP
          ? {
              label: "Exceeds 8,192 B · fits 12 KiB",
              className: "is-orange",
              color: "var(--orange)",
            }
          : wireBytes > V1_CAP
            ? {
                label: "Needs the 8,192 B limit",
                className: "is-orange",
                color: "var(--orange)",
              }
            : wireBytes > LEGACY_CAP
              ? {
                  label: "Exceeds 1,232 B legacy limit",
                  className: "is-gold",
                  color: "var(--gold)",
                }
              : {
                  label: "Fits every limit",
                  className: "is-mint",
                  color: "var(--mint)",
                };

    return {
      header,
      config,
      pqSignatures,
      edSignatures,
      accounts,
      instructions,
      wireBytes,
      status,
    };
  }, [values]);

  const snippet = [
    `// Estimated wire size: ${formatBytes(calculation.wireBytes)}`,
    `// 8 KiB Edgenet: ${margin(TX_V2_CAP, calculation.wireBytes)}. 12 KiB model: ${margin(TARGET, calculation.wireBytes)}.`,
    "// Requires a Kit build from the experimental/tx-v2 branch",
    'import { type Address, createTransactionMessage, pipe, setTransactionMessageConfig, setTransactionMessageFeePayer } from "@solana/kit";',
    "",
    "declare const feePayerAddress: Address;",
    "const message = pipe(",
    "  createTransactionMessage({ version: 2 }),",
    "  (m) => setTransactionMessageFeePayer(feePayerAddress, m),",
    "  (m) =>",
    "    setTransactionMessageConfig(",
    "      {",
    `        computeUnitLimit: ${values.computeUnits},`,
    `        loadedAccountsDataSizeLimit: ${LOADED_ACCOUNTS_DATA_LIMIT},`,
    ...(values.priorityFee > 0
      ? [`        priorityFeeLamports: ${values.priorityFee}n,`]
      : []),
    "      },",
    "      m,",
    "    ),",
    ");",
  ].join("\n");

  function update<K extends keyof SimulatorValues>(
    key: K,
    value: SimulatorValues[K],
  ) {
    setSelectedPreset(null);
    setValues((current) => {
      const next = { ...current, [key]: value };
      // Every transaction has a fee payer, and each signer is also an account.
      if (next.pqSigners + next.edSigners === 0) {
        if (key === "pqSigners") next.edSigners = 1;
        else next.pqSigners = 1;
      }
      next.accounts = Math.max(
        next.accounts,
        next.pqSigners + next.edSigners + 1,
      );
      return next;
    });
  }

  function applyPreset(preset: PresetName) {
    setValues(PRESETS[preset]);
    setSelectedPreset(preset);
  }

  async function copySnippet() {
    if (copyTimer.current !== null) {
      window.clearTimeout(copyTimer.current);
      copyTimer.current = null;
    }
    try {
      await navigator.clipboard.writeText(snippet);
      if (!mounted.current) return;
      setCopyStatus("copied");
    } catch {
      if (!mounted.current) return;
      const previous = document.activeElement;
      const textarea = document.createElement("textarea");
      textarea.value = snippet;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        setCopyStatus(document.execCommand("copy") ? "copied" : "failed");
      } catch {
        setCopyStatus("failed");
      } finally {
        textarea.remove();
        if (previous instanceof HTMLElement)
          previous.focus({ preventScroll: true });
      }
    }
    if (!mounted.current) return;
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      copyTimer.current = null;
      setCopyStatus("idle");
    }, 1_600);
  }

  const isBeyondLegacy = calculation.wireBytes > LEGACY_CAP;
  const isBeyondV1 = calculation.wireBytes > V1_CAP;
  const isBeyondTxV2 = calculation.wireBytes > TX_V2_CAP;
  const impact =
    calculation.wireBytes > TARGET ? (
      <>
        Reduce the payload by at least{" "}
        <strong>{formatBytes(calculation.wireBytes - TARGET)}</strong> to fit
        the 12 KiB model. V2 has no address lookup tables.
      </>
    ) : isBeyondTxV2 ? (
      <>
        <strong>
          {formatBytes(calculation.wireBytes - TX_V2_CAP)} over the 8,192 B
          limit.
        </strong>{" "}
        The 12 KiB model fits this size. Check the{" "}
        <a href="#wire-boundaries">signed SDK probes</a> before choosing a
        build.
      </>
    ) : isBeyondLegacy ? (
      <>
        {isBeyondV1
          ? "This size needs the 8,192 B limit from SIMD-0742. "
          : "This size fits the original 4,096 B V1 limit. "}
        <strong>
          {failCount} of {total} scanned repositories
        </strong>{" "}
        contain a hardcoded 1,232 B limit in their source. The scan does not
        show whether that code would handle this transaction.
      </>
    ) : (
      "This size fits every limit shown. A V2 transaction still needs an SDK that can encode it."
    );

  const fields: Array<{
    key:
      | "pqSigners"
      | "edSigners"
      | "accounts"
      | "instructions"
      | "accountRefs"
      | "dataBytes";
    id: string;
    outputId: string;
    label: string;
    unit: string;
    min: number;
    max: number;
    step: number;
  }> = [
    {
      key: "pqSigners",
      id: "sim-pq-signers",
      outputId: "val-pq-signers",
      label: "ML-DSA-44 Signers",
      unit: "(3,734 B each with key)",
      min: 0,
      max: 3,
      step: 1,
    },
    {
      key: "edSigners",
      id: "sim-ed-signers",
      outputId: "val-ed-signers",
      label: "Ed25519 Signers",
      unit: "(65 B each)",
      min: 0,
      max: 4,
      step: 1,
    },
    {
      key: "accounts",
      id: "sim-accounts",
      outputId: "val-accounts",
      label: "Accounts",
      unit: "(32 B each, signers and programs included)",
      min: 2,
      max: 64,
      step: 1,
    },
    {
      key: "instructions",
      id: "sim-ix",
      outputId: "val-ix",
      label: "Instructions",
      unit: "(4 B header each)",
      min: 1,
      max: 64,
      step: 1,
    },
    {
      key: "accountRefs",
      id: "sim-refs",
      outputId: "val-refs",
      label: "Instruction Account References",
      unit: "(1 B each)",
      min: 0,
      max: 255,
      step: 1,
    },
    {
      key: "dataBytes",
      id: "sim-data",
      outputId: "val-data",
      label: "Instruction Data",
      unit: "(bytes)",
      min: 0,
      max: TARGET,
      step: 1,
    },
  ];

  return (
    <section
      id="simulator"
      className="sim-section"
      aria-labelledby="sim-heading"
    >
      <div className="sim-head">
        <div>
          <div className="sim-eyebrow">
            SIMD-0385 layout · SIMD-0759 typed signatures (not active on
            mainnet)
          </div>
          <h2 id="sim-heading">PQ TxV2 Size Simulator</h2>
          <p className="sim-sub">
            Estimate a transaction against the 1,232 B legacy limit, the 4,096 B
            V1 limit that{" "}
            <a href="https://github.com/firedancer-io/firedancer/blob/ab1ffb9239721f96bd443930058d740bb870fef2/src/ballet/txn/fd_txn.h#L139">
              Firedancer main still uses
            </a>{" "}
            and the 8,192 B Edgenet limit in{" "}
            <a href="https://github.com/solana-foundation/solana-improvement-documents/pull/742">
              SIMD-0742
            </a>
            . We model the <a href="/roadmap/">12 KB roadmap target</a> as 12
            KiB (12,288 B), the size that{" "}
            <a href="https://github.com/solana-foundation/solana-improvement-documents/pull/791">
              SIMD-0791
            </a>{" "}
            proposes. A size estimate cannot establish network acceptance.
          </p>
        </div>
        <div
          className="sim-presets"
          role="group"
          aria-label="Transaction presets"
        >
          {(
            ["transfer", "jupiter", "multisig", "hybrid", "target"] as const
          ).map((name) => (
            <button
              key={name}
              data-preset={name}
              aria-pressed={selectedPreset === name}
              type="button"
              className={`sim-preset${selectedPreset === name ? " is-active" : ""}`}
              onClick={() => applyPreset(name)}
            >
              {
                {
                  transfer: "Simple Transfer",
                  jupiter: "Jupiter Swap (sampled)",
                  multisig: "Squads, 2 PQ signers (sampled)",
                  hybrid: "Squads, PQ + Ed25519 (sampled)",
                  target: "12 KiB · 3 PQ signers",
                }[name]
              }
            </button>
          ))}
        </div>
      </div>

      <div className="sim-grid">
        <div className="sim-controls">
          <a className="sim-mobile-size" href="#sim-result">
            <strong>{formatBytes(calculation.wireBytes)}</strong>
            <span>
              {calculation.wireBytes > TX_V2_CAP ? "12 KiB model" : "8 KiB"} ·{" "}
              {margin(
                calculation.wireBytes > TX_V2_CAP ? TARGET : TX_V2_CAP,
                calculation.wireBytes,
              )}{" "}
              ↓
            </span>
          </a>
          <div className="sim-sliders">
            {fields.map((field) => {
              const labelValue =
                field.key === "dataBytes"
                  ? formatBytes(values[field.key])
                  : values[field.key];
              return (
                <div className="sim-field" key={field.key}>
                  <div className="sim-field-top">
                    <label htmlFor={field.id}>
                      {field.label}{" "}
                      <span className="sim-unit">{field.unit}</span>
                    </label>
                    <output id={field.outputId} htmlFor={field.id}>
                      {labelValue}
                    </output>
                  </div>
                  <input
                    id={field.id}
                    className="sim-range"
                    type="range"
                    min={
                      field.key === "accounts"
                        ? values.pqSigners + values.edSigners + 1
                        : field.min
                    }
                    max={field.max}
                    step={field.step}
                    value={values[field.key]}
                    onChange={(event) =>
                      update(field.key, event.currentTarget.valueAsNumber)
                    }
                  />
                </div>
              );
            })}
          </div>

          <div className="sim-config-inputs">
            <ConfigInput
              id="sim-cu"
              label="Compute Unit Limit"
              min={10000}
              max={1400000}
              value={values.computeUnits}
              onChange={(n) => update("computeUnits", n)}
            />
            <ConfigInput
              id="sim-fee"
              label="Priority Fee (total lamports)"
              min={0}
              max={1000000}
              value={values.priorityFee}
              onChange={(n) => update("priorityFee", n)}
            />
          </div>
        </div>

        <div className="sim-output" id="sim-result" tabIndex={-1}>
          <div className="sim-readout">
            <div>
              <div className="sim-readout-label">Estimated Wire Size</div>
              <div className="sim-bytes-row">
                <strong id="sim-total-bytes" aria-live="polite">
                  {formatBytes(calculation.wireBytes)}
                </strong>
                <span className="sim-cap-note">/ 12 KiB model</span>
              </div>
            </div>
            <span
              id="sim-status-pill"
              className={`sim-status-pill ${calculation.status.className}`}
            >
              {calculation.status.label}
            </span>
          </div>
          <div className="sim-gauge-wrap">
            <div className="sim-gauge-track" aria-hidden="true">
              <div
                id="sim-gauge-fill"
                className="sim-gauge-fill"
                style={{
                  width: `${Math.min(100, (calculation.wireBytes / TARGET) * 100).toFixed(2)}%`,
                  background: calculation.status.color,
                }}
              />
              {limits.map((cap) => (
                <span
                  key={cap}
                  className={
                    cap === TARGET ? "sim-marker is-end" : "sim-marker"
                  }
                  style={{ left: (100 * cap) / TARGET + "%" }}
                />
              ))}
            </div>
            <div className="sim-thresholds">
              {limits.map((cap, i) => (
                <div
                  key={cap}
                  id={["th-legacy", "th-v1", "th-txv2", "th-target"][i]}
                  className={`sim-th ${calculation.wireBytes > cap ? "is-exceeded" : "is-ok"}`}
                >
                  <b>{formatBytes(cap)}</b>
                  <span>
                    {
                      ["Legacy / v0", "V1 baseline", "Edgenet", "12 KiB model"][
                        i
                      ]
                    }
                  </span>
                  <span>{margin(cap, calculation.wireBytes)}</span>
                </div>
              ))}
            </div>
          </div>
          <div id="sim-impact" className="sim-impact">
            {impact}
          </div>
          <div id="sim-breakdown" className="sim-breakdown">
            {[
              ["Header + blockhash", calculation.header],
              ["Config values", calculation.config],
              ["ML-DSA-44 sigs + keys", calculation.pqSignatures],
              ["Ed25519 sigs", calculation.edSignatures],
              ["Accounts", calculation.accounts],
              ["Instructions", calculation.instructions],
            ].map(([label, amount]) => (
              <div className="sim-chip" key={String(label)}>
                <span>{label}</span>
                <b>{formatBytes(Number(amount))}</b>
              </div>
            ))}
          </div>
          <div className="sim-code-card">
            <div className="sim-code-head">
              <span>Illustrative TxV2 config (@solana/kit)</span>
              <button
                type="button"
                id="sim-copy-btn"
                aria-live="polite"
                className={`sim-copy-btn${copyStatus === "copied" ? " is-copied" : ""}`}
                onClick={copySnippet}
              >
                {copyStatus === "copied"
                  ? "Copied"
                  : copyStatus === "failed"
                    ? "Copy failed"
                    : "Copy"}
              </button>
            </div>
            <pre tabIndex={0} aria-label="Kit example" role="group">
              <code id="sim-snippet">{snippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
