"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { indexSections, reportPages } from "../lib/sections";
import Icon from "./Icon";
import styles from "./QuickSearch.module.css";

type Result = {
  title: string;
  detail: string;
  href: string;
  kind: "Section" | "Page" | "Report" | "Project" | "Validator" | "Protocol";
};

type Infrastructure = {
  nodes?: Array<{ repo: string; layer: string; pq: number | null }>;
  validators?: {
    repositories?: Array<{ repo: string; client_ids: Array<{ name: string }> }>;
  };
  gates?: { metadata?: Record<string, { title?: string; status?: string }> };
};

const pages: Result[] = [
  [
    "3D blocker graph",
    "Trace SDK releases to downstream projects",
    "/sync/?view=3d#dependency-graph",
  ],
  [
    "Agent setup",
    "AGENTS.md and first prompt for your repository",
    "/#add-to-your-repo",
  ],
  [
    "Generate CI",
    "GitHub Actions for indexed and unlisted repositories",
    "/developers/#ci-check",
  ],
  ["SolPQ Pulse", "Updates, news, network status and subscriptions", "/pulse/"],
  [
    "SolPQ Interop",
    "Payment readers, SDK versions, resolved dependencies and retests",
    "/interop/",
  ],
  ["SolPQ Sync", "Infrastructure, releases and protocol gates", "/sync/"],
  [
    "Developer guide",
    "Check a branch or generate a CI workflow",
    "/developers/",
  ],
  ["Transactions", "V2 messages, sizes and SDK evidence", "/transactions/"],
  ["Ecosystem", "Clients, custody and upstream blockers", "/ecosystem/"],
  ["Roadmap", "Post-quantum milestones and gates", "/roadmap/"],
  ["Research", "Receipts, benchmarks and migration work", "/research/"],
  ["Readiness index", "Repository scores and source evidence", "/"],
].map(([title, detail, href]) => ({ title, detail, href, kind: "Page" }));

const normalise = (value: string) =>
  value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");

const sectionResults: Result[] = Object.entries(reportPages).flatMap(
  ([path, report]) =>
    Object.entries(report.sections).map(([id, title]) => ({
      title,
      detail: report.name,
      href: path + "#" + id,
      kind: "Section" as const,
    })),
);
sectionResults.push(
  {
    title: "Constellation",
    detail: "Readiness index",
    href: "/constellation/",
    kind: "Page",
  },
  {
    title: "Wallet demo",
    detail: "Local workbench",
    href: "/demo/",
    kind: "Page",
  },
  ...Object.entries(indexSections).flatMap(([path, sections]) =>
    Object.entries(sections).map(([label, hash]) => ({
      title:
        path === "/constellation/"
          ? "Constellation " + label.toLowerCase()
          : label,
      detail:
        path === "/demo/"
          ? "Wallet demo"
          : path === "/"
            ? "Post-quantum readiness"
            : "Constellation",
      href: path + hash,
      kind: "Section" as const,
    })),
  ),
);

export default function QuickSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [shortcutLabel, setShortcutLabel] = useState("⌘ K");
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [active, setActive] = useState(0);

  const needle = normalise(query);
  const rank = (item: Result) =>
    Number(!normalise(item.title).startsWith(needle)) +
    Number(!normalise(item.title).includes(needle));
  const results = [...pages, ...(needle ? sectionResults : []), ...remote]
    .filter((item) => {
      return !needle || normalise(item.title + item.detail).includes(needle);
    })
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 12);

  const open = async () => {
    document.getElementById("sections")?.hidePopover?.();
    if (!dialog.current?.open) dialog.current?.showModal();
    setQuery("");
    setActive(0);
    requestAnimationFrame(() => field.current?.focus());
    if (remote.length || loading) return;
    setLoading(true);
    setUnavailable(false);
    try {
      const response = await fetch("/infrastructure.json");
      if (!response.ok) throw new Error("Unavailable");
      const data = (await response.json()) as Infrastructure;
      const projectResults = (data.nodes ?? []).map((node) => ({
        title: node.repo,
        detail: `${node.layer}${node.pq === null ? " · unscored source" : ` · PQ ${node.pq}/100`}`,
        href: `/sync/?project=${encodeURIComponent(node.repo)}#infrastructure`,
        kind: "Project" as const,
      }));
      const validatorResults = (data.validators?.repositories ?? []).map(
        (entry) => ({
          title: entry.client_ids.map((client) => client.name).join(" / "),
          detail: entry.repo,
          href: `/sync/?client=${encodeURIComponent(entry.repo)}#validator-upgrades`,
          kind: "Validator" as const,
        }),
      );
      const protocolResults = Object.entries(data.gates?.metadata ?? {}).map(
        ([id, meta]) => ({
          title: `SIMD-${id} · ${meta.title ?? "Protocol reference"}`,
          detail: meta.status ?? "Status not recorded",
          href: `/sync/?simd=${id}#protocol-map`,
          kind: "Protocol" as const,
        }),
      );
      const reports = (data.nodes ?? [])
        .filter((n) => n.pq !== null)
        .map((n) => ({
          title: n.repo,
          detail: "PQ report · " + n.pq + "/100",
          kind: "Report" as const,
          href: "/repositories/" + n.repo.toLowerCase() + "/",
        }));
      setRemote([
        ...validatorResults,
        ...protocolResults,
        ...projectResults,
        ...reports,
      ]);
    } catch {
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dialog.current?.open)
      document
        .getElementById("quick-option-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const close = () => {
    dialog.current?.close();
  };

  const follow = (item: Result | undefined) => {
    if (!item) return;
    close();
    const target = new URL(item.href, location.href);
    const localSection =
      item.kind === "Section" && target.pathname === location.pathname;
    window.location.assign(localSection ? target.hash : item.href);
  };

  const openFromKeyboard = useEffectEvent(open);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        void openFromKeyboard();
      }
    };
    window.addEventListener("keydown", shortcut);
    const platform =
      (navigator as Navigator & { userAgentData?: { platform: string } })
        .userAgentData?.platform ?? navigator.platform;
    if (!/Mac|iPhone|iPad|iOS/i.test(platform)) setShortcutLabel("Ctrl K");
    setReady(true);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <>
      <button
        ref={trigger}
        disabled={!ready}
        aria-keyshortcuts="Control+k Meta+k"
        type="button"
        className={styles.trigger}
        aria-label="Search SolPQ"
        onClick={open}
      >
        <Icon path="m21 21-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" />
        <span>Search</span>
        <kbd>{shortcutLabel}</kbd>
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="search-title"
        onClose={() => trigger.current?.focus()}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        <div className={styles.topline}>
          <label id="search-title" htmlFor="solpq-quick-search">
            Search SolPQ
          </label>
          <button
            type="button"
            className={styles.close}
            onClick={close}
            aria-label="Close search"
          >
            Esc
          </button>
        </div>
        <div className={styles.inputWrap}>
          <Icon
            path="m21 21-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z"
            size={18}
          />
          <input
            id="solpq-quick-search"
            ref={field}
            role="combobox"
            aria-controls="quick-list"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-activedescendant={
              results[active] ? "quick-option-" + active : undefined
            }
            value={query}
            autoComplete="off"
            placeholder="Page, section, project or SIMD"
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !results.length) return;
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((current) =>
                  Math.min(current + 1, results.length - 1),
                );
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((current) => Math.max(current - 1, 0));
              }
              if (event.key === "Enter") {
                event.preventDefault();
                follow(results[active]);
              }
            }}
          />
        </div>
        <p className={styles.hint} aria-live="polite">
          {loading
            ? "Loading infrastructure index…"
            : unavailable
              ? "Infrastructure unavailable. Search pages and sections."
              : `${results.length} results · ↑ ↓ to move · Enter to open`}
        </p>
        <div
          className={styles.results}
          id="quick-list"
          role="listbox"
          aria-label="Search results"
        >
          {results.map((item, index) => (
            <button
              key={item.kind + item.href + item.title}
              type="button"
              id={"quick-option-" + index}
              tabIndex={-1}
              role="option"
              aria-selected={active === index}
              className={active === index ? styles.active : undefined}
              onMouseMove={() => setActive(index)}
              onClick={() => follow(item)}
            >
              <span className={styles.kind}>{item.kind}</span>
              <span>
                <b>{item.title}</b>
                <small>{item.detail}</small>
              </span>
              <Icon path="m5 12h14m-6-6 6 6-6 6" />
            </button>
          ))}
          {!loading && !results.length && (
            <p className={styles.empty}>
              No matches. Try a page name, project or SIMD number.
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
