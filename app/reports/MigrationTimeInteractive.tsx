"use client";
import { useState } from "react";
import TableScroll from "../TableScroll";
import { Choice, duration } from "./feeParts";

const fmt = (n: number) => n.toLocaleString("en-US");

export type MigrationPath = {
  id: string;
  label: string;
  scheme: string;
  per_slot: number;
  limited_by: string;
  bytes: number;
  compute_units: number | null;
  seconds: Record<string, number[]>;
};

export default function MigrationTimeInteractive({
  shares,
  wallets,
  paths,
}: {
  shares: number[];
  wallets: number[];
  paths: MigrationPath[];
}) {
  const [share, setShare] = useState(25);
  return (
    <>
      <Choice
        label="Share of each block"
        style={{ margin: "18px 0 14px" }}
        options={shares.map((s) => ({
          id: s,
          name: s === 100 ? "Whole block" : `${s}% of each block`,
        }))}
        value={share}
        pick={setShare}
      />
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Shortest migration time by wallet count"
        >
          <thead>
            <tr>
              <th>One transaction per wallet</th>
              <th>New key</th>
              {wallets.map((n) => (
                <th className="num" key={n}>
                  {n / 1e6}M wallets
                </th>
              ))}
              <th className="num">Per full block</th>
              <th>Limited by</th>
            </tr>
          </thead>
          <tbody>
            {paths.map((p) => (
              <tr key={p.id + p.scheme}>
                <td>
                  <strong>{p.label}</strong>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>{p.scheme}</td>
                {p.seconds[String(share)].map((s, i) => (
                  <td className="num" key={i}>
                    {duration(s)}
                  </td>
                ))}
                <td className="num">{fmt(p.per_slot)}</td>
                <td>
                  {p.limited_by === "bytes"
                    ? `Bytes, ${fmt(p.bytes)} B each`
                    : `Compute, ${fmt(p.compute_units!)} CU each`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
