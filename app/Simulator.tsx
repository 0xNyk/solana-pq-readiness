"use client";

import { useMemo, useState } from "react";

const LEGACY_CAP = 1_232;
const FIREDANCER_MTU = 4_096;
const TX_V2_CAP = 8_192;

type KeyEncoding = "hash" | "inline";
type PresetName = "transfer" | "jupiter" | "multisig" | "hybrid";

type SimulatorValues = {
  pqSigners: number;
  edSigners: number;
  accounts: number;
  luts: number;
  instructions: number;
  dataBytes: number;
  computeUnits: number;
  priorityFee: number;
  keyEncoding: KeyEncoding;
};

type SimulatorProps = {
  total: number;
  failCount: number;
  examples: string[];
};

const PRESETS: Record<PresetName, SimulatorValues> = {
  transfer: {
    pqSigners: 1,
    edSigners: 0,
    accounts: 2,
    luts: 0,
    instructions: 1,
    dataBytes: 12,
    computeUnits: 200_000,
    priorityFee: 5_000,
    keyEncoding: "hash",
  },
  jupiter: {
    pqSigners: 1,
    edSigners: 0,
    accounts: 14,
    luts: 2,
    instructions: 4,
    dataBytes: 260,
    computeUnits: 400_000,
    priorityFee: 25_000,
    keyEncoding: "hash",
  },
  multisig: {
    pqSigners: 2,
    edSigners: 0,
    accounts: 6,
    luts: 1,
    instructions: 2,
    dataBytes: 180,
    computeUnits: 300_000,
    priorityFee: 10_000,
    keyEncoding: "hash",
  },
  hybrid: {
    pqSigners: 1,
    edSigners: 1,
    accounts: 8,
    luts: 1,
    instructions: 3,
    dataBytes: 160,
    computeUnits: 250_000,
    priorityFee: 15_000,
    keyEncoding: "hash",
  },
};

const formatBytes = (value: number) => `${value.toLocaleString("en-US")} B`;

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

export default function Simulator({
  total,
  failCount,
  examples,
}: SimulatorProps) {
  const [values, setValues] = useState<SimulatorValues>(PRESETS.transfer);
  const [selectedPreset, setSelectedPreset] = useState<PresetName | null>(
    "transfer",
  );
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  const calculation = useMemo(() => {
    const header = 80;
    const pqSignatures = values.pqSigners * 2_420;
    const pqKeys =
      values.keyEncoding === "inline" ? values.pqSigners * 1_312 : 0;
    const edSignatures = values.edSigners * 64;
    const accounts = values.accounts * 32;
    const lookups = values.luts * 38;
    const instructions = values.instructions * 4 + values.dataBytes;
    const wireBytes =
      header +
      pqSignatures +
      pqKeys +
      edSignatures +
      accounts +
      lookups +
      instructions;

    const status =
      wireBytes > TX_V2_CAP
        ? {
            label: "Exceeds 8,192 B TxV2 Cap",
            className: "is-red",
            color: "var(--red)",
          }
        : wireBytes > FIREDANCER_MTU
          ? {
              label: "Exceeds Firedancer 4 KB MTU",
              className: "is-orange",
              color: "var(--orange)",
            }
          : wireBytes > LEGACY_CAP
            ? {
                label: "Exceeds 1,232 B Legacy Cap",
                className: "is-gold",
                color: "var(--gold)",
              }
            : {
                label: "Fits Legacy + TxV2",
                className: "is-mint",
                color: "var(--mint)",
              };

    return {
      header,
      pqSignatures,
      pqKeys,
      edSignatures,
      accounts,
      lookups,
      instructions,
      wireBytes,
      status,
    };
  }, [values]);

  const snippet = [
    `// Wire: ${formatBytes(calculation.wireBytes)} / 8,192 B TxV2 (${values.pqSigners} ML-DSA-44, ${values.edSigners} Ed25519)`,
    "// TxV2 header config mask (replaces ComputeBudgetProgram ix)",
    'import { createTransactionMessage, pipe, setTransactionMessageFeePayer } from "@solana/kit";',
    "",
    "const txV2Message = pipe(",
    "  createTransactionMessage({ version: 2 }),",
    "  (m) => setTransactionMessageFeePayer(feePayerAddress, m),",
    "  (m) => ({",
    "    ...m,",
    "    configMask: {",
    `      computeUnitLimit: ${values.computeUnits},`,
    `      priorityFeeMicroLamports: ${values.priorityFee}n,`,
    "      maxWireBytes: 8192,",
    "    },",
    "  })",
    ");",
  ].join("\n");

  function update<K extends keyof SimulatorValues>(
    key: K,
    value: SimulatorValues[K],
  ) {
    setSelectedPreset(null);
    setValues((current) => ({ ...current, [key]: value }));
  }

  function applyPreset(preset: PresetName) {
    setValues(PRESETS[preset]);
    setSelectedPreset(preset);
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyStatus("copied");
    } catch {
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
      }
    }
    window.setTimeout(() => setCopyStatus("idle"), 1_600);
  }

  const isBeyondLegacy = calculation.wireBytes > LEGACY_CAP;
  const isBeyondFiredancer = calculation.wireBytes > FIREDANCER_MTU;
  const isBeyondTxV2 = calculation.wireBytes > TX_V2_CAP;
  const sampleList = examples.join(", ");
  const impact = !isBeyondLegacy ? (
    <>
      {" "}
      <strong>0 of {total} audited repos</strong> reject this wire size. All{" "}
      {failCount} repos with hardcoded 1,232 B checks still pass when payloads
      stay under 1,232 B.
    </>
  ) : !isBeyondFiredancer ? (
    <>
      <strong>
        Breaks {failCount} of {total} audited repos
      </strong>{" "}
      that hardcode the 1,232 B packet cap
      {sampleList ? `, including ${sampleList}` : ""}. Fits Firedancer&apos;s
      4,096 B MTU and Edgenet TxV2.
    </>
  ) : !isBeyondTxV2 ? (
    <>
      <strong>
        Breaks {failCount} of {total} audited repos
      </strong>{" "}
      with hardcoded 1,232 B caps and exceeds Firedancer&apos;s current 4,096 B
      MTU. Requires Edgenet TxV2 8 KB transport.
    </>
  ) : (
    <>
      <strong>Exceeds Edgenet&apos;s 8,192 B TxV2 ceiling</strong> by{" "}
      {formatBytes(calculation.wireBytes - TX_V2_CAP)}. Reduce ML-DSA-44
      signers, use 32 B address hashes, move accounts into LUTs, or split the
      flow.
    </>
  );

  const fields: Array<{
    key:
      | "pqSigners"
      | "edSigners"
      | "accounts"
      | "luts"
      | "instructions"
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
      unit: "(2,420 B sig each)",
      min: 0,
      max: 3,
      step: 1,
    },
    {
      key: "edSigners",
      id: "sim-ed-signers",
      outputId: "val-ed-signers",
      label: "Ed25519 Signers",
      unit: "(64 B sig each)",
      min: 0,
      max: 4,
      step: 1,
    },
    {
      key: "accounts",
      id: "sim-accounts",
      outputId: "val-accounts",
      label: "Static Accounts",
      unit: "(32 B each)",
      min: 1,
      max: 32,
      step: 1,
    },
    {
      key: "luts",
      id: "sim-luts",
      outputId: "val-luts",
      label: "Address Lookup Tables",
      unit: "(~38 B / LUT)",
      min: 0,
      max: 4,
      step: 1,
    },
    {
      key: "instructions",
      id: "sim-ix",
      outputId: "val-ix",
      label: "Instructions",
      unit: "(4 B header each)",
      min: 1,
      max: 10,
      step: 1,
    },
    {
      key: "dataBytes",
      id: "sim-data",
      outputId: "val-data",
      label: "Instruction Data",
      unit: "(bytes)",
      min: 0,
      max: 1_024,
      step: 4,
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
            Edgenet 5.0.0-alpha.2 · SIMD-0759 Wire Math
          </div>
          <h2 id="sim-heading">PQ TxV2 Size &amp; Breakage Simulator</h2>
          <p className="sim-sub">
            Model ML-DSA-44 post-quantum signatures, account keys, and LUTs
            against the 1,232 B legacy cap, Firedancer&apos;s 4,096 B MTU, and
            Edgenet&apos;s 8,192 B TxV2 ceiling.
          </p>
        </div>
        <div
          className="sim-presets"
          role="group"
          aria-label="Transaction presets"
        >
          {(["transfer", "jupiter", "multisig", "hybrid"] as const).map(
            (name) => (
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
                    jupiter: "Jupiter Swap",
                    multisig: "2-of-3 PQ Multisig",
                    hybrid: "Hybrid Ed25519 + PQ",
                  }[name]
                }
              </button>
            ),
          )}
        </div>
      </div>

      <div className="sim-grid">
        <div className="sim-controls">
          <div className="sim-mode-row">
            <span className="sim-mode-label">ML-DSA-44 key encoding</span>
            <div
              className="sim-seg"
              role="group"
              aria-label="ML-DSA-44 public key encoding"
            >
              <button
                type="button"
                data-pk-mode="hash"
                aria-pressed={values.keyEncoding === "hash"}
                className={`sim-seg-btn${values.keyEncoding === "hash" ? " is-active" : ""}`}
                onClick={() => update("keyEncoding", "hash")}
              >
                32 B Address
              </button>
              <button
                type="button"
                data-pk-mode="inline"
                aria-pressed={values.keyEncoding === "inline"}
                className={`sim-seg-btn${values.keyEncoding === "inline" ? " is-active" : ""}`}
                onClick={() => update("keyEncoding", "inline")}
              >
                1,312 B Inline Key
              </button>
            </div>
          </div>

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
                    min={field.min}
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
              label="Priority Fee (micro-lamports)"
              min={0}
              max={1000000}
              value={values.priorityFee}
              onChange={(n) => update("priorityFee", n)}
            />
          </div>
        </div>

        <div className="sim-output">
          <div className="sim-readout">
            <div>
              <div className="sim-readout-label">Estimated Wire Size</div>
              <div className="sim-bytes-row">
                <strong id="sim-total-bytes" aria-live="polite">
                  {formatBytes(calculation.wireBytes)}
                </strong>
                <span className="sim-cap-note">/ 8,192 B TxV2 cap</span>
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
                  width: `${Math.min(100, (calculation.wireBytes / TX_V2_CAP) * 100).toFixed(2)}%`,
                  background: calculation.status.color,
                }}
              />
              <span className="sim-marker" style={{ left: "15.04%" }} />
              <span className="sim-marker" style={{ left: "50%" }} />
              <span className="sim-marker is-end" style={{ left: "100%" }} />
            </div>
            <div className="sim-thresholds">
              <div
                id="th-legacy"
                className={`sim-th ${isBeyondLegacy ? "is-exceeded" : "is-ok"}`}
              >
                <b>1,232 B</b>
                <span>Legacy Cap</span>
              </div>
              <div
                id="th-fd"
                className={`sim-th ${isBeyondFiredancer ? "is-exceeded" : isBeyondLegacy ? "is-warn" : "is-ok"}`}
              >
                <b>4,096 B</b>
                <span>Firedancer MTU</span>
              </div>
              <div
                id="th-txv2"
                className={`sim-th ${isBeyondTxV2 ? "is-exceeded" : "is-ok"}`}
              >
                <b>8,192 B</b>
                <span>Edgenet TxV2</span>
              </div>
            </div>
          </div>
          <div id="sim-impact" className="sim-impact">
            {impact}
          </div>
          <div id="sim-breakdown" className="sim-breakdown">
            {[
              ["Header + blockhash", calculation.header],
              [
                values.keyEncoding === "inline"
                  ? "ML-DSA-44 sigs + keys"
                  : "ML-DSA-44 sigs",
                calculation.pqSignatures + calculation.pqKeys,
              ],
              ["Ed25519 sigs", calculation.edSignatures],
              ["Static accounts", calculation.accounts],
              ["LUT lookups", calculation.lookups],
              ["Ix headers + data", calculation.instructions],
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
            <pre>
              <code id="sim-snippet">{snippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
