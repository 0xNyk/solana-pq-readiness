"use client";
import { useEffect, useState } from "react";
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
function update(key: string, value: string, hash: string) {
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  url.hash = hash;
  history.replaceState(history.state, "", url);
}
export function Validators({ indexed }: { indexed: string[] }) {
  const [repo, setRepo] = useState("anza-xyz/agave");
  useEffect(() => {
    const client = new URLSearchParams(location.search).get("client");
    if (client && clients.some((c) => c.repo === client)) setRepo(client);
  }, []);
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
              key={c.repo}
              aria-pressed={selected.repo === c.repo}
              onClick={() => {
                setRepo(c.repo);
                update("client", c.repo, "validator-upgrades");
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
        <div className={ui.panel}>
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

export function Protocol() {
  const [active, setActive] = useState("0759");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("");
  useEffect(() => {
    const v = new URLSearchParams(location.search)
      .get("simd")
      ?.replace(/^SIMD-/i, "")
      .padStart(4, "0");
    if (v && ids.includes(v)) setActive(v);
  }, []);
  const results = ids.filter((id) => {
    const features = gates.features.filter((f) => f.simd === id);
    return (
      (!scope ||
        features.some(
          (f) => scope === "mapped" || f.mainnet.state === scope,
        )) &&
      ["SIMD-" + id, title(id), ...features.flatMap((f) => [f.address, f.name])]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  const id = results.includes(active) ? active : results[0];
  const gatesForId = gates.features.filter((f) => f.simd === id);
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
            type="search"
            value={query}
            placeholder="0759, Alpenglow or public key"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Mainnet gate
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="">All proposals and references</option>
            <option value="mapped">Mapped gate</option>
            <option value="activated">Activated</option>
            <option value="no account">No account observed</option>
            <option value="system account">System account only</option>
            <option value="unknown">Unknown</option>
            <option value="pending">Pending</option>
          </select>
        </label>
      </div>
      {id ? (
        <div className={ui.grid}>
          <VisibleList value={id} key={query + scope}>
            {results.map((n) => (
              <button
                key={n}
                aria-pressed={id === n}
                onClick={() => {
                  setActive(n);
                  update("simd", n, "protocol-map");
                }}
              >
                SIMD-{n}
                <small>{title(n)}</small>
              </button>
            ))}
          </VisibleList>
          <div className={ui.panel}>
            <small>
              SIMD-{id} · {metadata[id]?.status ?? "Document status unknown"}
            </small>
            <h3>{title(id)}</h3>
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
              <a href={"/sync/?simd=" + id + "#protocol-map"}>Permalink</a>
            </div>
            {detail && (
              <>
                <h4>Client work · {date(map.generatedAt)}</h4>
                {detail.implementations.map((i) => (
                  <div key={i.client}>
                    <a
                      href={
                        "/sync/?client=" +
                        encodeURIComponent(
                          i.client === "Agave"
                            ? "anza-xyz/agave"
                            : "firedancer-io/firedancer",
                        ) +
                        "#validator-upgrades"
                      }
                    >
                      {i.client}
                    </a>{" "}
                    ·{" "}
                    {i.evidence ? (
                      <a href={i.evidence.url}>{i.status} ↗</a>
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
        <button
          onClick={() => {
            setQuery("");
            setScope("");
          }}
        >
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
