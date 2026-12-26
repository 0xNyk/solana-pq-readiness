"use client";
import { useEffect, useRef } from "react";
import ui from "./infra.module.css";

// Keep the selected row in view without scrolling the surrounding report.
export default function VisibleList({
  value,
  children,
}: {
  value: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const row = box?.querySelector('[aria-pressed="true"]');
    if (!box || !row) return;
    const item = row.getBoundingClientRect(),
      area = box.getBoundingClientRect();
    if (item.top < area.top || item.bottom > area.bottom)
      box.scrollTop += item.top - area.top - (area.height - item.height) / 2;
  }, [value]);
  return (
    <div ref={ref} className={ui.list}>
      {children}
    </div>
  );
}
