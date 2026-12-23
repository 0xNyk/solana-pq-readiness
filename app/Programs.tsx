"use client";
import TableScroll from "./TableScroll";

import { useState } from "react";
import { programs } from "../public/mainnet-exposure.json";
const labels: Record<string, string> = {
  ALL: "All",
  EOA_ON_CURVE: "On-Curve EOA",
  PDA_OR_MULTISIG: "PDA / Multisig",
  IMMUTABLE: "Immutable",
  RUNTIME: "Validator Built-in",
};
const tags: Record<string, string> = {
  EOA_ON_CURVE: "tag-red",
  PDA_OR_MULTISIG: "tag-gold",
  IMMUTABLE: "tag-mint",
  RUNTIME: "tag-muted",
};
/** Since the v3-only rule, a program on older bytecode must be rebuilt before its next upgrade. */
function Bytecode({
  version,
  frozen,
}: {
  version: number | null;
  frozen: boolean;
}) {
  if (version === null) return "Native";
  return (
    <>
      <span
        className={
          version >= 3 ? "tag-mint" : frozen ? "tag-muted" : "tag-gold"
        }
      >
        V{version}
      </span>
      {version < 3 && (
        <>
          <br />
          <small className="exp-cell-note">
            {frozen ? "Frozen, still runs" : "Rebuild to upgrade"}
          </small>
        </>
      )}
    </>
  );
}
function Address({ value }: { value: string | null }) {
  return value ? (
    <a
      href={"https://explorer.solana.com/address/" + value}
      target="_blank"
      rel="noreferrer"
      title={value}
    >
      <code>
        {value.slice(0, 6)}…{value.slice(-6)}
      </code>
    </a>
  ) : (
    "None"
  );
}
export default function Programs({ children }: { children: React.ReactNode }) {
  const [scope, setScope] = useState("ALL");
  return (
    <>
      <div className="exposure-subhead-row">
        {children}
        <div
          className="exposure-filters"
          id="exposure-filters"
          role="group"
          aria-label="Filter mainnet programs by authority type"
        >
          {Object.entries(labels).map(([key, label]) => (
            <button
              type="button"
              key={key}
              className={"exp-filter-btn" + (scope === key ? " is-active" : "")}
              aria-pressed={scope === key}
              data-exp-filter={key}
              onClick={() => setScope(key)}
            >
              {label} (
              {
                programs.filter(
                  (p) => key === "ALL" || p.classification === key,
                ).length
              }
              )
            </button>
          ))}
        </div>
      </div>
      <p className="program-count" role="status">
        {
          programs.filter((p) => scope === "ALL" || p.classification === scope)
            .length
        }{" "}
        of {programs.length} programs · {labels[scope]}
      </p>
      <TableScroll>
        <table
          className="replay-table exposure-table"
          id="exposure-programs-table"
        >
          <thead>
            <tr>
              <th>Program</th>
              <th>Category</th>
              <th>Upgrade Control</th>
              <th>sBPF</th>
              <th>Classical Crypto Found</th>
              <th>Reads Instructions</th>
              <th>Program ID</th>
              <th>Upgrade Authority</th>
              <th className="num">Last Deployed Slot</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((p) => (
              <tr
                key={p.program_id}
                data-exp-class={p.classification}
                hidden={scope !== "ALL" && scope !== p.classification}
              >
                <td>
                  <strong>{p.name}</strong>
                </td>
                <td>{p.category}</td>
                <td>
                  <span className={tags[p.classification]}>
                    {labels[p.classification].toUpperCase()}
                  </span>
                </td>
                <td>
                  <Bytecode
                    version={p.sbpf_version}
                    frozen={p.classification === "IMMUTABLE"}
                  />
                </td>
                <td>
                  {p.classical_crypto.join(", ") ||
                    (p.sbpf_version === null ? "Not checked" : "None found")}
                </td>
                <td>
                  {p.reads_instructions
                    ? "Yes"
                    : p.sbpf_version === null
                      ? "Not checked"
                      : "Not found"}
                </td>
                <td className="tx-links">
                  <Address value={p.program_id} />
                </td>
                <td className="tx-links">
                  <Address value={p.upgrade_authority} />
                </td>
                <td className="num">
                  <code>
                    {p.last_deployed_slot?.toLocaleString("en-US") ??
                      (p.classification === "RUNTIME" ? "None" : "Unknown")}
                  </code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
