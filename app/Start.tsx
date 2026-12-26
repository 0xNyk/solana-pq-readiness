"use client";
import {
  createContext,
  useContext,
  useId,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { tierOf, tiers, type Summary } from "../lib/audit";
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
export function useOptionalProject() {
  return useContext(Context);
}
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
export function Start({ rows }: { rows: Summary[] }) {
  const { value, setValue, repo, known } = useProject();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const invalid = !!value.trim() && !repo;
  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query || known) return [];
    const rank = (r: Summary) => {
      const slug = r.repo.toLowerCase(),
        name = r.name.toLowerCase();
      const tail = slug.split("/")[1];
      if (tail === query || name === query) return 0;
      if (name.startsWith(query) || tail.startsWith(query)) return 1;
      return slug.startsWith(query) ? 2 : 3;
    };
    return rows
      .filter((row) =>
        (row.repo + " " + row.name).toLowerCase().includes(query),
      )
      .sort((a, b) => rank(a) - rank(b) || a.repo.localeCompare(b.repo))
      .slice(0, 6);
  }, [known, rows, value]);
  const visible = open && suggestions.length > 0;
  useEffect(() => {
    if (!visible) return;
    const option = document.getElementById(listId + "-" + active);
    const list = option?.parentElement;
    if (!list || !option) return;
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (
      option.offsetTop + option.offsetHeight >
      list.scrollTop + list.clientHeight
    )
      list.scrollTop =
        option.offsetTop + option.offsetHeight - list.clientHeight;
  }, [active, visible, listId, value]);
  const choose = (row: Summary) => {
    setValue(row.repo);
    setOpen(false);
    setActive(0);
    input.current?.focus();
  };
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
      <div
        className={s.lookup}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <div className={s.field}>
          <Icon
            size={19}
            path="M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0"
          />
          <input
            ref={input}
            aria-label="Start with a repository"
            aria-invalid={invalid && !suggestions.length}
            aria-describedby="start-status"
            aria-autocomplete="list"
            aria-controls={visible ? listId : undefined}
            aria-expanded={visible}
            aria-activedescendant={
              visible && active >= 0 ? listId + "-" + active : undefined
            }
            role="combobox"
            type="text"
            placeholder="Search projects or paste a GitHub URL"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            value={value}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setValue(e.target.value);
              setOpen(true);
              setActive(repositorySlug(e.target.value) ? -1 : 0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape" && visible) {
                e.preventDefault();
                setOpen(false);
                return;
              }
              if (e.key === "ArrowDown" && suggestions.length) {
                e.preventDefault();
                setOpen(true);
                setActive(visible ? (active + 1) % suggestions.length : 0);
                return;
              }
              if (e.key === "ArrowUp" && suggestions.length) {
                e.preventDefault();
                setOpen(true);
                setActive(
                  !visible || active <= 0 ? suggestions.length - 1 : active - 1,
                );
                return;
              }
              if (
                e.key === "Enter" &&
                visible &&
                active >= 0 &&
                suggestions[active]
              ) {
                e.preventDefault();
                choose(suggestions[active]);
                return;
              }
              if (e.key === "Enter" && !invalid) {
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
        {visible && (
          <div
            className={s.suggestions}
            id={listId}
            role="listbox"
            aria-label="Indexed projects"
          >
            <div className={s.suggestionHint} aria-hidden="true">
              Indexed projects
            </div>
            {suggestions.map((row, index) => (
              <button
                key={row.repo}
                id={listId + "-" + index}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                className={s.suggestion}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(row)}
              >
                <span
                  className={s.grade}
                  data-grade={tierOf(row)}
                  aria-hidden="true"
                >
                  {row.name[0]}
                </span>
                <span className={s.suggestionText}>
                  <strong>{row.name}</strong>
                  <small>{row.repo}</small>
                </span>
                <span className={s.score} title={tiers[tierOf(row)].label}>
                  {row.score}/{row.max_score ?? 100}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div id="start-status" role="status" className={s.status}>
        {visible
          ? suggestions.length + " suggestions. Use the arrow keys to select."
          : invalid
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
