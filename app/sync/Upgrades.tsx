"use client";
import { useSyncLocation } from "./useSyncLocation";
import { useCallback, useState } from "react";
import validators from "../../data/validator-releases.json";
import gates from "../../data/gates.json";
import map from "../../data/protocol-map.json";
import s from "./sync.module.css";
import VisibleList from "./VisibleList";
import ui from "./infra.module.css";
import { projectHref } from "./Registry";
import { guideLink } from "../../lib/site";

const proposals: Record<string, string> = gates.proposals;
const metadata: Record<string, { title?: string; status?: string }> =
  gates.metadata;
const ids = Array.from(
  new Set([
    ...map.proposals.map((p) => p.id.slice(5)),
    ...Object.keys(proposals),
    ...gates.features.map((f) => f.simd),
  ]),
);
const title = (id: string) =>
  metadata[id]?.title ??
  map.proposals.find((p) => p.id === "SIMD-" + id)?.title ??
  gates.features.find((f) => f.simd === id)?.name.replaceAll("_", " ");
const clients = [...validators.repositories].sort((a, b) =>
  (b.release.latest?.published_at ?? "").localeCompare(
    a.release.latest?.published_at ?? "",
  ),
);
const date = (v: string) => v.slice(0, 10);
function update(hash: string, values: Record<string, string>, replace = false) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  url.hash = hash;
  if (url.href === location.href) return;
  if (replace) history.replaceState(history.state, "", url);
  else history.pushState(history.state, "", url);
}

function clientHref(
  client: string,
  simd?: string,
  search?: string,
  gate?: string,
  context = "",
) {
  const params = new URLSearchParams(context);
  params.set("client", client);
  if (simd) params.set("simd", simd);
  if (search) params.set("simdSearch", search);
  if (gate) params.set("gate", gate);
  return "/sync/?" + params + "#validator-upgrades";
}
export function Validators({ indexed }: { indexed: string[] }) {
  const [repo, setRepo] = useState("anza-xyz/agave");
  const ready = useSyncLocation(
    useCallback((params: URLSearchParams) => {
      const client = params.get("client");
      setRepo(
        client && clients.some((c) => c.repo === client)
          ? client
          : "anza-xyz/agave",
      );
    }, []),
  );
  const selected = clients.find((c) => c.repo === repo) ?? clients[0];
  const { latest, previous, releases_url } = selected.release;
  const names = (row: typeof selected) =>
    row.client_ids.map((c) => c.name).join(" / ");
  return (
    <section id="validator-upgrades">
      <div className={s.line}>
        <h2>Validator upgrades</h2>
        <a href="/ecosystem/#validator-clients">Client IDs and stake →</a>
      </div>
      <p>
        GitHub releases by publication date, checked{" "}
        {date(validators.generated_at)} UTC. A repository can serve several
        clients. Tags alone tell us neither the installed version nor the
        recommended upgrade.
      </p>
      {validators.refresh_warnings.length > 0 && (
        <p role="status">
          Some release checks failed. See the retained dates in the
          infrastructure JSON.
        </p>
      )}
      <div className={ui.grid}>
        <VisibleList value={repo}>
          {clients.map((c) => (
            <button
              disabled={!ready}
              key={c.repo}
              aria-pressed={selected.repo === c.repo}
              onClick={() => {
                setRepo(c.repo);
                update("validator-upgrades", { client: c.repo });
              }}
            >
              {names(c)}
              <small>
                {c.release.latest?.tag ?? c.release.state}{" "}
                {c.release.latest?.prerelease ? "· prerelease" : ""}
              </small>
            </button>
          ))}
        </VisibleList>
        <div inert={!ready} className={ui.panel}>
          <small>{names(selected)}</small>
          <h3>
            <a href={selected.source}>{selected.repo}</a>
          </h3>
          {[latest, previous].map(
            (r, i) =>
              r && (
                <div className={ui.row} key={r.url}>
                  <small>
                    {i ? "Previous publication" : "Latest publication"} ·{" "}
                    {date(r.published_at)} {r.prerelease && " · Prerelease"}
                  </small>
                  <a href={r.notes_url}>{r.tag} · Release notes ↗</a>
                </div>
              ),
          )}
          {!latest && <p>No release recorded.</p>}
          <div className={ui.actions}>
            {latest && previous && (
              <a
                href={
                  selected.source +
                  "/compare/" +
                  encodeURIComponent(previous.tag) +
                  "..." +
                  encodeURIComponent(latest.tag)
                }
              >
                Compare tags
              </a>
            )}
            <a href={releases_url}>Release history</a>
            <a href={clientHref(selected.repo)}>Permalink</a>
            {latest && (
              <a
                href={
                  "/pulse/?category=validators&q=" +
                  encodeURIComponent(selected.repo)
                }
              >
                Release timeline
              </a>
            )}
            {indexed.includes(selected.repo) && (
              <a href={projectHref(selected.repo)}>Trace dependencies</a>
            )}
            <a href={guideLink(selected.repo, "ci-check")}>Generate CI</a>
          </div>
          <p>
            Check the release notes for your cluster and release line before
            upgrading. Compare <a href="#protocol-map">feature gates</a> and
            rerun <a href="/developers/#runtime-tests">V2 tests</a> on the
            intended build.
          </p>
        </div>
      </div>
      {validators.missing_release_sources.map((c) => (
        <p key={c.id}>
          {c.name} · {c.reason}
        </p>
      ))}
    </section>
  );
}

const scopes = new Map([
  ["", "All proposals and references"],
  ["mapped", "Mapped gate"],
  ["activated", "Activated"],
  ["no account", "No account observed"],
  ["system account", "System account only"],
  ["unknown", "Unknown"],
  ["pending", "Pending"],
]);

// Index the public snapshot once, outside the search input's render path.
const featuresById = new Map<string, typeof gates.features>();
for (const gate of gates.features) {
  const list = featuresById.get(gate.simd) ?? [];
  list.push(gate);
  featuresById.set(gate.simd, list);
}
const index = ids.map((id) => {
  const features = featuresById.get(id) ?? [];
  const label = title(id);
  const text = ["SIMD-" + id, label].join(" ").toLowerCase();
  const gates = features.map((gate) => ({
    gate,
    name: gate.name.toLowerCase(),
    words: gate.name.toLowerCase().replaceAll("_", " "),
  }));
  return { id, label, gates, text };
});
function matches(query: string, scope: string) {
  const raw = query.trim();
  const term = raw
    .toLowerCase()
    .replace(
      /^simd[- ]?(\d{1,4})$/,
      (_, n: string) => "simd-" + n.padStart(4, "0"),
    );
  return index.flatMap(({ id, label, gates, text }) => {
    const proposalMatch = text.includes(term);
    const features = gates
      .filter(
        ({ gate, name, words }) =>
          (!scope || scope === "mapped" || gate.mainnet.state === scope) &&
          (proposalMatch ||
            name.includes(term) ||
            words.includes(term) ||
            gate.address.includes(raw)),
      )
      .map(({ gate }) => gate);
    return features.length || (proposalMatch && !scope)
      ? [{ id, label, features, total: gates.length }]
      : [];
  });
}

export function Protocol() {
  const [active, setActive] = useState("0759");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("");
  const [context, setContext] = useState("");
  const ready = useSyncLocation(
    useCallback((params: URLSearchParams) => {
      const v = params
        .get("simd")
        ?.replace(/^SIMD-/i, "")
        .padStart(4, "0");
      const requested = params.get("gate") ?? "";
      const gate = scopes.has(requested) ? requested : "";
      const search = params.get("simdSearch") ?? "";
      const rows = matches(search, gate);
      const simd =
        rows.find((row) => row.id === (v || "0759"))?.id ?? rows[0]?.id ?? "";
      setActive(simd || "0759");
      setScope(gate);
      setQuery(search);
      if (params.has("simd") || requested || search) {
        update(location.hash, { simd, gate }, true);
      }
      for (const key of ["simd", "simdSearch", "gate", "client"])
        params.delete(key);
      setContext(params.toString());
    }, []),
  );
  const results = matches(query, scope);
  const selected = results.find((row) => row.id === active) ?? results[0];
  const id = selected?.id;
  const gatesForId = selected?.features ?? [];
  function filter(search: string, gate: string, replace = false) {
    const rows = matches(search, gate);
    const simd = rows.find((row) => row.id === active)?.id ?? rows[0]?.id ?? "";
    setQuery(search);
    setScope(gate);
    if (simd) setActive(simd);
    update("protocol-map", { simd, simdSearch: search, gate }, replace);
  }
  const detail = map.proposals.find((p) => p.id === "SIMD-" + id);
  return (
    <section id="protocol-map">
      <div className={s.line}>
        <h2>Protocol map</h2>
        <a href="/roadmap/">PQ roadmap →</a>
      </div>
      <p>
        {Object.keys(proposals).length} SIMD documents and{" "}
        {gates.features.length} labeled Agave gates. Mainnet observations use
        finalized accounts from {date(gates.checkedAt)} UTC. Proposal status and
        implementation work can differ from activation.
      </p>
      <div className={s.filters}>
        <label>
          Find a SIMD or gate
          <input
            disabled={!ready}
            type="search"
            value={query}
            placeholder="0759, Alpenglow or public key"
            onChange={(e) => filter(e.target.value, scope, true)}
          />
        </label>
        <label>
          Mainnet gate
          <select
            disabled={!ready}
            value={scope}
            onChange={(e) => filter(query, e.target.value)}
          >
            {[...scopes].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={ui.summary}>
        <span role="status">
          {results.length} of {ids.length} references
        </span>
        {id && (scope || query) && (
          <button disabled={!ready} onClick={() => filter("", "")}>
            Clear filters
          </button>
        )}
      </div>
      {id ? (
        <div className={ui.grid}>
          <VisibleList value={id} key={query + scope}>
            {results.map(({ id: n, label }) => (
              <button
                disabled={!ready}
                key={n}
                aria-pressed={id === n}
                onClick={() => {
                  setActive(n);
                  update("protocol-map", { simd: n });
                }}
              >
                SIMD-{n}
                <small>{label}</small>
              </button>
            ))}
          </VisibleList>
          <div inert={!ready} className={ui.panel}>
            <small>
              SIMD-{id} · {metadata[id]?.status ?? "Document status unknown"}
            </small>
            <h3>{selected.label}</h3>
            <div className={ui.actions}>
              {proposals[id] && (
                <a href={gates.documents + proposals[id]}>
                  Read proposal · {metadata[id]?.status}
                </a>
              )}
              {detail && (
                <a href={detail.proposal.url}>
                  Document PR ·{" "}
                  {detail.proposal.mergedAt ? "merged" : detail.proposal.state}
                </a>
              )}
              {id === "0723" && (
                <a href="/roadmap/#offline-signing">
                  Custody and offline signing
                </a>
              )}
              <a href={"/sync/?simd=" + id + "#protocol-map"}>Permalink</a>
            </div>
            {detail && (
              <>
                <h4>Client work · {date(map.generatedAt)}</h4>
                <a href={"/pulse/?category=protocol&q=SIMD-" + id}>
                  Proposal timeline →
                </a>
                {detail.implementations.map((i) => (
                  <div key={i.client}>
                    <a
                      href={clientHref(
                        i.client === "Agave"
                          ? "anza-xyz/agave"
                          : "firedancer-io/firedancer",
                        id,
                        query,
                        scope,
                        context,
                      )}
                    >
                      {i.client}
                    </a>{" "}
                    ·{" "}
                    {i.evidence ? (
                      <a href={i.evidence.url}>
                        {"number" in i.evidence
                          ? "PR #" + i.evidence.number + " · "
                          : ""}
                        {i.status} ↗
                      </a>
                    ) : (
                      "No implementation linked"
                    )}
                  </div>
                ))}
                {detail.featureGate.observations.map((o) => (
                  <p key={o.cluster}>
                    <a href={o.evidenceUrl}>
                      {o.cluster} · {o.value} on {o.observedAt}
                    </a>
                  </p>
                ))}
              </>
            )}
            {!gatesForId.length && (
              <p>
                No mainnet gate mapped for this reference. Activation is
                unknown.
              </p>
            )}
            {gatesForId.length < selected.total && (
              <p>
                Showing {gatesForId.length} of {selected.total} gates for SIMD-
                {id}.
              </p>
            )}
            {gatesForId.map((g) => (
              <div className={ui.row} key={g.address}>
                <b>
                  Mainnet · {g.mainnet.state}{" "}
                  {g.mainnet.activationSlot !== undefined &&
                    "at slot " + g.mainnet.activationSlot}
                </b>
                <small>Observed at slot {g.mainnet.observedSlot}</small>
                <a href={"https://explorer.solana.com/address/" + g.address}>
                  {g.address}
                </a>
                <div>
                  <a href={gates.agave + "#L" + g.line}>Agave</a> · {g.name}
                </div>
                <div>
                  <a href={gates.firedancer}>Firedancer</a> ·{" "}
                  {g.firedancer
                    ? g.firedancer.implemented
                      ? "Marked implemented"
                      : "Not marked implemented"
                    : "No matching key"}
                </div>
                {g.firedancer?.note && <small>{g.firedancer.note}</small>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <button disabled={!ready} onClick={() => filter("", "")}>
          No matching proposals · Clear filters
        </button>
      )}
      <p>
        Matching uses exact gate addresses. An implementation flag covers the
        named feature only. A system account has no feature data. A missing
        account leaves activation unknown.{" "}
        <a href="https://solana.com/docs/rpc/http/getmultipleaccounts">
          How to read accounts
        </a>
      </p>
    </section>
  );
}
