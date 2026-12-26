"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./developers/guide.module.css";

export default function Command({
  text,
  block = false,
  label,
}: {
  text: string;
  block?: boolean;
  label?: string;
}) {
  const [state, setState] = useState("Copy");
  const code = useRef<HTMLElement>(null);
  useEffect(() => {
    if (state === "Copy") return;
    const timeout = setTimeout(() => setState("Copy"), 2500);
    return () => clearTimeout(timeout);
  }, [state]);
  return (
    <div className={styles.command} data-block={block || undefined}>
      {block && <span className={styles.commandLabel}>{label}</span>}
      <code
        ref={code}
        className={block ? styles.block : undefined}
        tabIndex={block ? 0 : undefined}
        role={block ? "group" : undefined}
        aria-label={block ? label : undefined}
      >
        {text}
      </code>
      <button
        type="button"
        aria-live="polite"
        aria-label={`${state}: ${label ?? text}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("Copied");
          } catch {
            const selection = window.getSelection();
            if (selection && code.current) {
              selection.selectAllChildren(code.current);
              setState("Copy manually");
            } else setState("Select text");
          }
        }}
      >
        {state}
      </button>
    </div>
  );
}
