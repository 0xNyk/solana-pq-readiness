"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { repositorySlug } from "../lib/repository";
import { guideLink, reportPath } from "../lib/site";
import Icon from "./Icon";
import s from "./Start.module.css";

const Context = createContext<{
  value: string;
  setValue: (v: string) => void;
  repo: string;
  known?: string;
} | null>(null);
export function useProject() {
  const selection = useContext(Context);
  if (!selection) throw Error("Missing project provider");
  return selection;
}
export function ProjectProvider({
  repos,
  children,
}: {
  repos: string[];
  children: ReactNode;
}) {
  const [value, setValue] = useState("");
  const slug = repositorySlug(value);
  const known = slug
    ? repos.find((r) => r.toLowerCase() === slug.toLowerCase())
    : undefined;
  return (
    <Context.Provider value={{ value, setValue, repo: known ?? slug, known }}>
      {children}
    </Context.Provider>
  );
}
export function Start() {
  const { value, setValue, repo, known } = useProject();
  const invalid = !!value.trim() && !repo;
  const link = (section: "ci-check" | "local-check" | "agent-setup") =>
    known
      ? guideLink(known, section)
      : repo
        ? "/developers/?custom=1#" +
          section +
          "?repo=" +
          encodeURIComponent(repo)
        : "/developers/?custom=1#" + section;
  const actions = [
    [
      known ? "Open report" : repo ? "Check locally" : "Browse repositories",
      known ? reportPath(known) : repo ? link("local-check") : "#repositories",
      "M4 12h16m-6-6 6 6-6 6",
    ],
    [
      "Set up agent",
      repo ? link("agent-setup") : "#add-to-your-repo",
      "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    ],
    [
      "Generate CI",
      link("ci-check"),
      "M5 4v11a4 4 0 0 0 4 4h3M5 7h8m-3-3 3 3-3 3m4 8 2 2 5-6",
    ],
  ];
  return (
    <div
      id="start"
      role="group"
      aria-label="Repository quick start"
      className={s.start}
    >
      <div className={s.field}>
        <Icon
          size={19}
          path="M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0"
        />
        <input
          aria-label="Start with a repository"
          aria-invalid={invalid}
          aria-describedby="start-status"
          type="text"
          placeholder="owner/repo or GitHub URL"
          list="agent-repos"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !invalid && !e.nativeEvent.isComposing) {
              e.preventDefault();
              location.assign(actions[0][1]);
            }
          }}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear project"
            onClick={(e) => {
              setValue("");
              e.currentTarget.parentElement?.querySelector("input")?.focus();
            }}
          >
            ×
          </button>
        )}
      </div>
      <div id="start-status" role="status" className={s.status}>
        {invalid
          ? "Choose a suggestion or enter owner/repo."
          : known
            ? "Indexed · " + known
            : repo
              ? "Unlisted · Run a local check with generic rules."
              : ""}
      </div>
      <div className={s.actions}>
        {actions.map(([label, href, path]) => (
          <a
            key={label}
            href={invalid ? undefined : href}
            aria-disabled={invalid || undefined}
          >
            <Icon path={path} />
            {label}
          </a>
        ))}
      </div>
      {known && (
        <a className={s.local} href={link("local-check")}>
          Check {known} locally →
        </a>
      )}
    </div>
  );
}
