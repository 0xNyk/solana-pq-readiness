"use client";
import { useState, useRef } from "react";
import { csv, checks, type Summary } from "../lib/audit";
import { Badge } from "./Evidence";
import RepositoryRow from "./RepositoryRow";
import Icon from "./Icon";

function download(rows: Summary[]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "solana-pq-readiness.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export default function Dashboard({
  rows,
  version,
  intro,
  children,
}: {
  rows: Summary[];
  version: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("risk");
  const query = search.trim().toLowerCase();
  const visible = rows
    .filter(
      (r) =>
        (!category || category === r.category) &&
        (!query ||
          [r.name, r.repo, r.category, r.language].some((s) =>
            s.toLowerCase().includes(query),
          )),
    )
    .sort((a, b) => {
      const byName = a.name.localeCompare(b.name, "en");
      if (sort === "name") return byName;
      return (
        (sort === "high" ? b.score - a.score : a.score - b.score) || byName
      );
    });
  return (
    <>
      {" "}
      <header>
        <nav>
          <a className="brand" href="./" aria-label="Solana PQ Readiness Index">
            <svg
              width="29"
              height="26"
              viewBox="0 0 30 26"
              fill="#66efbf"
              aria-hidden="true"
            >
              <path d="M5 1h25l-5 5H0zM0 10h25l5 5H5zM5 19h25l-5 5H0z" />
            </svg>
            <strong>Solana PQ</strong>
          </a>
          <span className="version-tag" id="edgenet-tag">
            Edgenet {version}
          </span>
          <a className="nav-ghost nav-sim" href="#open-prs">
            Open PRs
          </a>
          <a className="nav-ghost" href="#simulator">
            TxV2 Simulator
          </a>
          <a className="nav-ghost nav-replay" href="#replay">
            Replay
          </a>
          <a className="nav-ghost" href="#mainnet-exposure">
            Exposure
          </a>
          <a className="nav-ghost nav-demo" href="/demo/">
            PQ Wallet Demo
          </a>
          <button
            type="button"
            className="nav-ghost"
            id="methodology-btn"
            onClick={() => dialog.current?.showModal()}
          >
            Methodology
          </button>
          <a
            className="nav-ghost nav-pr"
            href="https://github.com/0xNyk/solana-pq-readiness"
            target="_blank"
            rel="noopener noreferrer"
          >
            Submit Fix
          </a>
          <button
            type="button"
            id="export"
            onClick={() => download(visible)}
            aria-label="Export CSV"
          >
            <Icon path="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
            <span>Export CSV</span>
          </button>
        </nav>
      </header>
      <main>
        {intro}{" "}
        <div id="repositories" className="flex toolbar">
          <h2>
            Repositories{" "}
            <span className="count" id="repo-count">
              {visible.length}
            </span>
          </h2>
          <label className="search-box">
            <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="search-input"
              type="search"
              placeholder="Search repositories"
              aria-label="Search repositories"
              autoComplete="off"
            />
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {Array.from(new Set(rows.map((r) => r.category))).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort"
          >
            <option value="risk">Most at risk</option>
            <option value="high">Highest score</option>
            <option value="name">Name A-Z</option>
          </select>
        </div>
        <div className="legend flex" id="legend">
          <span id="legend-summary" role="status">
            Showing {visible.length} of {rows.length} audited repositories
          </span>
          {["Pass", "Partial", "Fail"].map((s) => (
            <div className="flex" key={s}>
              <Badge status={s.toUpperCase()} />
              {s}
            </div>
          ))}
        </div>
        <a id="skip-repos" href="#open-prs">
          Skip repository results
        </a>
        <div className="table" role="region" aria-label="Audited repositories">
          <div className="grid head" aria-hidden="true">
            <span>Protocol / Repository</span>
            <span>Off-curve ATA</span>
            <span>8 KB wire cap</span>
            <span>PQ crypto</span>
            <span>TxV2 config</span>
            <span>SDK / Kit</span>
            <span>Readiness score</span>
            <span></span>
          </div>
          <div id="rows" role={visible.length ? "list" : undefined}>
            {visible.length ? (
              visible.map((row) => <RepositoryRow key={row.repo} row={row} />)
            ) : (
              <div className="details">
                No matching repositories. Try a different name or category.
              </div>
            )}
          </div>
        </div>
        {children}
      </main>{" "}
      <dialog
        id="info"
        aria-labelledby="method-title"
        ref={dialog}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="flex dialog-head">
          <h2 id="method-title">Audit methodology</h2>
          <button
            type="button"
            id="close-info"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <p>
          Each repository is cloned at the tip of its configured branch and
          scored using static analysis on five checks against Solana Edgenet{" "}
          {version} (ML-DSA-44 and Transaction V2).
        </p>
        <ol id="methodology-list">
          {checks.map((c) => (
            <li key={c.key}>{c.label}</li>
          ))}
        </ol>
        <p>
          Each pass earns 20 points, a partial earns 10, and a failure earns 0.
          The total score is out of 100. Evidence links point to the audited
          commit. Checks for missing dependencies may have no source line to
          cite.
        </p>
        <small>
          Want to dispute a finding or submit a fix? Open a PR on{" "}
          <a
            href="https://github.com/0xNyk/solana-pq-readiness"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/solana-pq-readiness
          </a>
          .
        </small>
      </dialog>
    </>
  );
}
