"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "../../../Icon";
import styles from "./report.module.css";

export default function CopyEvidence({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === "manual") field.current?.select();
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <>
      <button
        type="button"
        className={styles.copy}
        onClick={async () => {
          if (state === "manual") {
            setState("idle");
            return;
          }
          try {
            await navigator.clipboard.writeText(text);
            setState("copied");
          } catch {
            setState("manual");
          }
        }}
      >
        <Icon
          path={
            state === "copied" ? "M4 12l5 5L20 6" : "M8 8h12v13H8zM4 16V3h12"
          }
        />
        {state === "manual"
          ? "Close summary"
          : state === "copied"
            ? "Evidence copied"
            : "Copy evidence"}
      </button>
      <span role="status" className={styles.feedback}>
        {state === "copied"
          ? "Evidence copied"
          : state === "manual"
            ? "Clipboard unavailable. Copy the selected text."
            : ""}
      </span>
      {state === "manual" && (
        <label className={styles.manual}>
          Select and copy the evidence
          <textarea
            ref={field}
            readOnly
            rows={7}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </>
  );
}
